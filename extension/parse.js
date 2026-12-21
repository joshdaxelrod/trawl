// Reads posts out of Telegram's public preview pages.

export const PARSER_VERSION = 3; // saved with each post, see saveMessages

export function parseCount(text) {
  const match = /^([\d.]+)([KM]?)$/.exec((text ?? "").replace(/[\s,]/g, ""));
  if (!match) return 0;
  return Math.trunc(Number(match[1]) * { "": 1, K: 1_000, M: 1_000_000 }[match[2]]) || 0;
}

// Pages are untrusted: only plain web addresses are kept.
function webAddress(value) {
  try {
    const url = new URL(value, "https://t.me/");
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

const backgroundImage = (el) => webAddress(/url\(['"]?(https:[^'")]+)/.exec(el?.getAttribute("style") ?? "")?.[1]);
const content = (el) => el?.textContent.trim() ?? "";

const STYLES = { B: "bold", STRONG: "bold", I: "italic", EM: "italic", U: "underline", S: "strike", DEL: "strike",
  CODE: "code", PRE: "code", BLOCKQUOTE: "quote", "TG-SPOILER": "spoiler" };

// Post text as a list of { text, href?, styles? }.
function readParts(root) {
  const parts = [];
  const add = (text, { href, styles }) => {
    const last = parts.at(-1);
    if (last && last.href === href && String(last.styles ?? "") === String(styles ?? "")) last.text += text;
    else parts.push({ text, ...(href && { href }), ...(styles?.length && { styles }) });
  };
  const walk = (node, style) => {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) add(child.data, style);
      else if (child.nodeName === "BR") add("\n", style);
      else if (child.nodeType !== Node.ELEMENT_NODE) continue;
      else if (child.matches("i.emoji")) add(child.textContent, style);
      else if (child.nodeName === "A") {
        const href = child.getAttribute("href") ?? "";
        walk(child, { ...style, href: (/^https?:/i.test(href) && webAddress(href)) || style.href });
      } else {
        const name = STYLES[child.nodeName];
        walk(child, name ? { ...style, styles: [...new Set([...(style.styles ?? []), name])].sort() } : style);
        if (name === "quote") add("\n", {});
      }
    }
  };
  if (root) walk(root, {});
  if (parts.length) {
    parts[0].text = parts[0].text.trimStart();
    parts.at(-1).text = parts.at(-1).text.trimEnd();
  }
  return parts.filter((p) => p.text);
}

// Height relative to width, so the page can reserve the space.
const ratioOf = (el) => Number(/padding-top:\s*([\d.]+)%/.exec(el?.getAttribute("style") ?? "")?.[1]) / 100 || null;

function readMedia(el) {
  const media = [];
  for (const node of el.querySelectorAll(
    ".tgme_widget_message_photo_wrap, .tgme_widget_message_video_player, .tgme_widget_message_roundvideo_player")) {
    if (node.matches(".tgme_widget_message_photo_wrap")) {
      const ratio = ratioOf(node.querySelector(".tgme_widget_message_photo")) ?? (Number(node.dataset.ratio) ? 1 / node.dataset.ratio : null);
      media.push({ type: "photo", image: backgroundImage(node), ratio });
    } else {
      const ratio = ratioOf(node.querySelector(".tgme_widget_message_video_wrap")) ?? (Number(node.dataset.ratio) ? 1 / node.dataset.ratio : null);
      media.push({
        type: "video",
        image: backgroundImage(node.querySelector(".tgme_widget_message_video_thumb, .tgme_widget_message_roundvideo_thumb")),
        video: webAddress(node.querySelector("video")?.getAttribute("src") || "x:"), // missing if too big for the web
        duration: content(node.querySelector("time")),
        ratio,
      });
    }
  }
  for (const node of el.querySelectorAll(".tgme_widget_message_document_title")) media.push({ type: "file", name: content(node) });
  for (const node of el.querySelectorAll("audio[src]")) media.push({ type: "audio", audio: webAddress(node.getAttribute("src")) });
  for (const node of el.querySelectorAll(".tgme_widget_message_poll_question")) media.push({ type: "poll", name: content(node) });
  return media;
}

function readPreview(el) {
  const link = el.querySelector("a.tgme_widget_message_link_preview");
  const url = link && webAddress(link.getAttribute("href"));
  if (!url) return null;
  return {
    url,
    site: content(link.querySelector(".link_preview_site_name")),
    title: content(link.querySelector(".link_preview_title")),
    description: readParts(link.querySelector(".link_preview_description")).map((p) => p.text).join(""),
    image: backgroundImage(link.querySelector(".link_preview_image, .link_preview_right_image, .link_preview_video_thumb")),
  };
}

function readReply(el) {
  const reply = el.querySelector(".tgme_widget_message_reply");
  if (!reply) return null;
  return {
    author: content(reply.querySelector(".tgme_widget_message_author_name")),
    text: content(reply.querySelector(".js-message_reply_text, .tgme_widget_message_metatext")).slice(0, 200),
  };
}

const readReactions = (el) => [...el.querySelectorAll(".tgme_reaction")].flatMap((node) => {
  const emoji = content(node.querySelector("b"));
  return emoji ? [{ emoji, count: content(node).replace(emoji, "").trim() }] : [];
});

function readPost(el, handle) {
  const id = /\/(\d+)$/.exec(el.dataset.post ?? "")?.[1];
  if (!id) return null;
  const forward = el.querySelector(".tgme_widget_message_forwarded_from");
  const forwardHref = forward?.querySelector("a[href]")?.getAttribute("href") ?? "";
  // A reply also contains the quoted post's text, which comes first.
  const parts = readParts(el.querySelector(".tgme_widget_message_text:not(.js-message_reply_text)"));
  const media = readMedia(el);
  const text = parts.map((p) => p.text).join("");
  return {
    channel: handle,
    messageId: Number(id),
    date: Date.parse(el.querySelector("time[datetime]")?.getAttribute("datetime")),
    text,
    parts,
    views: parseCount(el.querySelector(".tgme_widget_message_views")?.textContent),
    isForward: Boolean(forward),
    forwardedFrom: /^https?:\/\/t\.me\/([^/]+)\/\d+$/.exec(forwardHref)?.[1] ?? null,
    forwardedName: content(forward?.querySelector(".tgme_widget_message_forwarded_from_name")),
    media: media.length || text ? media : [{ type: "unsupported" }],
    preview: readPreview(el),
    reply: readReply(el),
    reactions: readReactions(el),
    version: PARSER_VERSION,
  };
}

// DOMParser documents are inert: no scripts run and no images load.
export function parsePage(html, handle) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const subscribers = [...doc.querySelectorAll(".tgme_channel_info_counter")]
    .find((el) => /subscriber/.test(el.textContent))?.querySelector(".counter_value");
  return {
    info: {
      title: content(doc.querySelector(".tgme_channel_info_header_title")),
      avatar: webAddress(doc.querySelector(".tgme_page_photo_image img")?.getAttribute("src") || "x:"),
      subscribers: content(subscribers),
    },
    posts: [...doc.querySelectorAll(".tgme_widget_message")].map((el) => readPost(el, handle)).filter(Boolean),
  };
}

// A channel's details, or null if they would not load. Nothing is saved.
export async function loadProfile(handle) {
  try {
    const response = await fetch(`https://t.me/s/${handle}`, { credentials: "omit", signal: AbortSignal.timeout(15_000) });
    if (!response.ok) return null;
    const doc = new DOMParser().parseFromString(await response.text(), "text/html");
    const title = content(doc.querySelector(".tgme_channel_info_header_title"));
    return title && {
      title,
      verified: Boolean(doc.querySelector(".tgme_channel_info_header_labels .verified-icon")),
      counts: [...doc.querySelectorAll(".tgme_channel_info_counter")].map((el) => content(el).replace(/\s+/g, " ")),
      about: readParts(doc.querySelector(".tgme_channel_info_description")),
    };
  } catch {
    return null;
  }
}

const requests = new Map();

// Media links stop working after a while; this gets the post again.
export function reloadPost({ channel, messageId }) {
  const url = `https://t.me/${channel}/${messageId}?embed=1&mode=tme`;
  if (!requests.has(url)) {
    requests.set(url, fetch(url, { credentials: "omit" })
      .then((response) => response.text())
      .then((html) => parsePage(html, channel).posts.find((p) => p.messageId === messageId) ?? null)
      .catch(() => null)
      .finally(() => requests.delete(url)));
  }
  return requests.get(url);
}
