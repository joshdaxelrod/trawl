// Draws a post the way Telegram does: a bubble with media, text and reactions.
import { saveMessages } from "./db.js";
import { $, avatar, colorClass, el, icon, infoOf, titleOf } from "./dom.js";
import { PARSER_VERSION, reloadPost } from "./parse.js";
import { partNodes, profileButton } from "./profile.js";
import * as settings from "./settings.js";

export const postUrl = (post) => `https://t.me/${post.channel}/${post.messageId}`;
// Opens archive.ph, which saves the post or shows the copy it already has.
export const archiveUrl = (post) => `https://archive.ph/?run=1&url=${encodeURIComponent(postUrl(post))}`;
export const formatUtc = (date) => `${new Date(date).toISOString().slice(0, 16).replace("T", " ")} UTC`;
const clock = (date) => new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
export const formatDay = (date) => new Date(date).toLocaleDateString("en", { day: "numeric", month: "long" });

function shortCount(n) {
  if (n < 1000) return String(n);
  const [value, unit] = n < 1_000_000 ? [n / 1000, "K"] : [n / 1_000_000, "M"];
  return `${value < 100 ? Number(value.toFixed(1)) : Math.round(value)}${unit}`;
}

// A guess at how many lines a post takes up, good enough to decide what to shorten.
const LONG_POST = 12;
const lineCount = (text) => text.split("\n").reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 70)), 0);

function textNode(post) {
  const parts = post.parts ?? [{ text: post.text }];
  const text = el("div", { className: "text" }, ...partNodes(parts));
  if (settings.get("view") === "full" || lineCount(post.text) <= LONG_POST) return [text];
  text.classList.add("clamped");
  const toggle = el("button", {
    className: "show-more",
    text: "Show more",
    onClick: () => {
      const clamped = text.classList.toggle("clamped");
      toggle.textContent = clamped ? "Show more" : "Show less";
      if (clamped) text.closest(".message").scrollIntoView({ block: "nearest" });
    },
  });
  return [text, toggle];
}

function loadImage(url, onError) {
  const img = el("img");
  img.alt = "";
  img.loading = "lazy";
  img.referrerPolicy = "no-referrer";
  img.classList.add("loading");
  img.addEventListener("load", () => img.classList.remove("loading"));
  img.addEventListener("error", onError);
  img.src = url;
  return img;
}

function openPhoto(url) {
  $("photo").src = url;
  $("photo-dialog").showModal();
}

function tile(item, post, onError) {
  const button = el("button", { className: `tile ${item.type}` });
  if (item.ratio) button.style.aspectRatio = String(1 / (settings.get("view") === "full" ? item.ratio : Math.min(Math.max(item.ratio, 0.4), 1.4)));
  if (item.image) button.append(loadImage(item.image, onError));
  if (item.type === "photo") {
    button.setAttribute("aria-label", "Enlarge photo");
    button.addEventListener("click", () => openPhoto(item.image));
    return button;
  }
  button.setAttribute("aria-label", item.video ? "Play video" : "Open video in Telegram");
  button.append(
    el("span", { className: "play" }, icon(item.video ? "play" : "external")),
    el("span", { className: "badge", text: item.duration }));
  if (!item.video) button.title = "Opens in Telegram, which only shares large videos there";
  button.addEventListener("click", () => {
    if (!item.video) {
      window.open(postUrl(post), "_blank", "noopener");
      return;
    }
    const video = el("video", { className: "tile" });
    video.controls = true;
    video.autoplay = true;
    video.style.aspectRatio = button.style.aspectRatio;
    video.addEventListener("error", onError);
    video.src = item.video;
    button.replaceWith(video);
  });
  return button;
}

// Waits until the element is about to scroll into view.
const waiting = new WeakMap();
const observer = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    observer.unobserve(target);
    waiting.get(target)();
  }
}, { rootMargin: "300px" });
function whenVisible(element, action) {
  element.classList.add("pending");
  waiting.set(element, () => {
    element.classList.remove("pending");
    action();
  });
  observer.observe(element);
}

// Posts saved by an earlier version lack links, pictures and line breaks, so
// they are loaded again when they come into view. A few at a time.
const MAX_REFRESHES = 3;
const gaveUp = new Set();
const refreshQueue = [];
let refreshing = 0;

async function nextRefresh() {
  if (refreshing >= MAX_REFRESHES || !refreshQueue.length) return;
  refreshing++;
  const { post, row, redraw } = refreshQueue.pop(); // the latest to come into view
  try {
    const fresh = row.isConnected ? await reloadPost(post) : null;
    if (fresh) {
      await saveMessages([fresh]);
      Object.assign(post, fresh, { views: Math.max(post.views, fresh.views) });
      row.replaceWith(redraw());
    } else if (row.isConnected) {
      gaveUp.add(postUrl(post)); // deleted, or Telegram is refusing: keep what was saved
      row.replaceWith(redraw());
    }
  } finally {
    refreshing--;
    nextRefresh();
  }
}

const isOutdated = (post) => post.version !== PARSER_VERSION && !gaveUp.has(postUrl(post));

function refreshIfOutdated(post, row, redraw) {
  if (!isOutdated(post)) return;
  whenVisible(row, () => {
    refreshQueue.push({ post, row, redraw });
    nextRefresh();
  });
}

function attachment(item, post) {
  if (item.type === "audio" && item.audio) {
    const audio = el("audio");
    audio.controls = true;
    audio.preload = "none";
    audio.src = item.audio;
    return audio;
  }
  const label = { file: `File: ${item.name}`, poll: `Poll: ${item.name}` }[item.type] ?? "Open in Telegram to see this post";
  return el("a", { className: "attachment", text: label, href: postUrl(post) });
}

const ALBUM_SIZE = 4;

// Photos and videos. If a link has expired, it is renewed once.
function mediaNode(post) {
  const box = el("div", { className: "media" });
  let renewed = false;

  async function renew(event) {
    if (renewed) { // the fresh link fails too
      event?.target.closest(".tile")?.replaceWith(
        el("a", { className: "attachment", text: "Cannot be shown here. Open in Telegram", href: postUrl(post) }));
      return;
    }
    renewed = true;
    box.replaceChildren(el("p", { className: "media-note", text: "Loading…" }));
    const fresh = await reloadPost(post);
    if (!fresh?.media.some((m) => m.image || m.video)) {
      box.replaceChildren(el("a", { className: "attachment", text: "No longer available here. Try in Telegram", href: postUrl(post) }));
      return;
    }
    await saveMessages([fresh]);
    post.media = fresh.media;
    draw();
  }

  function draw(all = settings.get("view") === "full") {
    const visual = post.media.filter((m) => m.type === "photo" || m.type === "video");
    const first = all ? visual : visual.slice(0, ALBUM_SIZE);
    box.classList.toggle("album", visual.length > 1);
    box.replaceChildren(...first.map((item) => tile(item, post, renew)));
    if (first.length < visual.length) {
      box.append(el("button", { className: "show-album", text: `Show all ${visual.length}`, onClick: () => draw(true) }));
    }
  }

  const kinds = post.media?.map((m) => m.type) ?? [post.mediaType];
  if (!kinds.some((k) => k === "photo" || k === "video")) return null;
  if (settings.get("showMedia")) {
    if (post.media) draw();
    else if (isOutdated(post)) box.classList.add("pending"); // about to be loaded again
    else box.append(el("a", { className: "attachment", text: "No longer available here. Try in Telegram", href: postUrl(post) }));
  } else {
    const what = kinds.length > 1 ? `${kinds.length} photos and videos` : kinds[0];
    box.append(el("button", { className: "attachment", text: `Show ${what}`, onClick: () => (post.media ? draw() : renew()) }));
  }
  return box;
}

function previewNode({ url, site, title, description, image }) {
  const node = el("a", { className: "preview", href: url },
    el("b", { className: "preview-site", text: site }),
    el("b", { text: title }),
    el("span", { className: "preview-text", text: description.replace(/\s*\n\s*/g, "\n") }));
  if (image && settings.get("showMedia")) {
    const img = loadImage(image, () => img.remove());
    node.append(img);
  }
  return node;
}

export const KINDS = { photo: "🖼 Photo", video: "📹 Video", file: "📎 File", audio: "🎤 Audio", poll: "📊 Poll" };
export const kindOf = (post) => KINDS[post.media?.[0]?.type ?? post.mediaType] ?? "";

// The compact view: one short row per post, which opens into the full bubble.
export function compactRow(post, options = {}) {
  const { channel } = post;
  const image = settings.get("showMedia") && post.media?.find((m) => m.image)?.image;
  const time = el("time", { text: options.inChannel ? clock(post.date) : `${formatDay(post.date)}, ${clock(post.date)}` });
  time.title = formatUtc(post.date);
  const row = el("button", { className: "compact" }, avatar(channel),
    el("span", { className: "compact-body" },
      el("span", { className: "compact-head" },
        el("b", { className: `name ${colorClass(channel)}`, text: titleOf(channel) }),
        el("span", { className: "meta" }, options.tag ?? "", el("span", {}, icon("eye"), shortCount(post.views)), time)),
      el("span", { className: "compact-text", text: [kindOf(post), post.text.replace(/\s+/g, " ").slice(0, 300)].filter(Boolean).join(" · ") || "Open to see this post in Telegram" })));
  if (image) {
    const thumb = loadImage(image, () => thumb.remove());
    row.append(thumb);
  }
  const message = el("article", { className: "message" }, row);
  row.addEventListener("click", () => {
    const full = bubble(post, options);
    message.replaceWith(full);
    full.tabIndex = -1;
    full.focus({ preventScroll: true });
  });
  refreshIfOutdated(post, message, () => compactRow(post, options));
  return message;
}

function sideButton(name, label, href) {
  const button = el("a", { className: "side-button", href }, icon(name));
  button.title = label;
  button.setAttribute("aria-label", label);
  return button;
}

// `tag` is the small note at the top right, such as "#1" or "+2.5h".
export function bubble(post, options = {}) {
  const { tag = "", inChannel = false } = options;
  const { channel } = post;
  const time = el("time", { text: inChannel ? clock(post.date) : `${formatDay(post.date)}, ${clock(post.date)}` });
  time.title = formatUtc(post.date);

  const body = el("div", { className: "bubble" },
    el("div", { className: "bubble-head" },
      profileButton(channel, colorClass(channel)),
      ...(infoOf(channel).title ? [el("span", { className: "handle", text: `@${channel}` })] : []),
      el("span", { className: "tag", text: tag })));
  if (post.isForward) {
    const name = post.forwardedName || (post.forwardedFrom ? `@${post.forwardedFrom}` : "a private or hidden source");
    body.append(el("div", { className: "forwarded" }, "Forwarded from ",
      post.forwardedFrom ? el("a", { text: name, href: `https://t.me/${post.forwardedFrom}` }) : el("b", { text: name })));
  }
  if (post.reply) {
    body.append(el("div", { className: "reply" },
      el("b", { text: post.reply.author || titleOf(channel) }), el("span", { text: post.reply.text || "Photo or video" })));
  }
  const media = mediaNode(post);
  if (media) body.append(media);
  for (const item of post.media ?? []) {
    if (item.type !== "photo" && item.type !== "video") body.append(attachment(item, post));
  }
  if (post.text) body.append(...textNode(post));
  if (post.preview) body.append(previewNode(post.preview));

  const views = el("span", {}, icon("eye"), shortCount(post.views));
  views.title = `${post.views.toLocaleString("en")} views`;
  body.append(el("div", { className: "bubble-foot" },
    el("div", { className: "reactions" }, ...(post.reactions ?? []).map((r) =>
      el("span", { className: "reaction" }, r.emoji, " ", el("b", { text: r.count })))),
    el("div", { className: "meta" }, views, time)));

  const row = el("article", { className: "message" });
  if (!inChannel) {
    const link = el("a", { className: "message-avatar", href: `#channel/${channel}` }, avatar(channel));
    link.setAttribute("aria-label", titleOf(channel));
    row.append(link);
  }
  const side = el("div", { className: "side" },
    sideButton("archive", "Archive on archive.ph (public)", archiveUrl(post)),
    sideButton("external", "Open in Telegram", postUrl(post)));
  row.append(body, side);
  refreshIfOutdated(post, row, () => bubble(post, options));
  return row;
}
