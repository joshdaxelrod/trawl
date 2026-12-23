// The Trending, Popular, Random, Spotlight and Search pages.
import { bubble, compactRow, formatDay, formatUtc, postUrl } from "./bubble.js";
import { downloadCsv } from "./csv.js";
import { ignoreTerm } from "./words.js";
import { $, avatar, colorClass, el, icon, infoOf, run, showNotice, titleOf } from "./dom.js";
import { offsetLabel } from "./search.js";
import { profileButton } from "./profile.js";
import * as settings from "./settings.js";
import { formatAgo, TRENDING_HOURS } from "./trends.js";

const PAGE_SIZE = 50;
const DESCRIPTIONS = {
  trending: "Names, topics and phrases that far more of your channels mention today than on a usual day.",
  popular: "The most-viewed posts. Copies of the same post are shown once.",
  channel: "",
  random: "A random sample, for browsing outside what is already popular.",
  spotlight: "Each channel's own most-viewed posts, so small channels are not buried by big ones.",
  search: "Finds posts in everything you have saved, from all your lists. The oldest come first, to show where something started.",
};

const results = new Map(); // finished results, until something changes
let search = null; // the last submitted search
let view = null; // { name, term }
let shown = { items: [], render: null, limit: PAGE_SIZE };

export const clearResults = () => results.clear();

// Where the reader is, so that going back returns to the same post.
export const getPlace = () => ({ scroll: $("scroll").scrollTop, limit: shown.limit, filter: $("filter").value });
function returnTo({ scroll, limit, filter }) {
  shown.limit = limit;
  $("filter").value = filter;
  draw();
  $("scroll").scrollTop = scroll;
}

function spikeLabel({ isNew, usual, firstSeen, channelCount }) {
  if (isNew) return `New this week, first seen ${formatAgo(firstSeen)}`;
  return `On ${count(channelCount, "channel")}, usually ${usual < 1 ? "fewer than 1" : Math.round(usual)} a day`;
}

// Full posts or short rows, whichever is chosen.
const postNode = (post, options) => (settings.get("view") === "short" ? compactRow : bubble)(post, options);

function shorten(text, length = 220) {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > length ? `${line.slice(0, length).replace(/\s\S*$/, "")}…` : line;
}

const MAX_RELATED = 6;
function relatedText(related) {
  const rest = related.length - MAX_RELATED;
  return `Also: ${related.slice(0, MAX_RELATED).join(" · ")}${rest > 0 ? ` and ${rest} more` : ""}`;
}

function termCard(term, rank) {
  return el("article", { className: "message" },
    el("div", { className: "bubble-group" },
      el("div", { className: "bubble" },
        el("div", { className: "bubble-head" },
          el("span", { className: "term", text: term.term }),
          el("span", { className: "tag", text: rank })),
        el("p", { className: "spike", text: `▲ ${spikeLabel(term)}` }),
        ...(term.related.length ? [el("p", { className: "related", text: relatedText(term.related) })] : []),
        ...term.examples.map((post) => el("div", { className: "reply" },
          el("b", { className: colorClass(post.channel), text: titleOf(post.channel) }),
          el("span", { text: shorten(post.text) }))),
        el("div", { className: "bubble-foot" },
          el("div", { className: "meta", text: `${count(term.channelCount, "channel")} · ${count(term.recentCount, "post")}` }))),
      el("div", { className: "inline-buttons" },
        el("a", { className: "inline-button", text: `View all ${count(term.recentCount, "post")}`, href: `#trending/${encodeURIComponent(term.term)}` }),
        el("button", { className: "inline-button", text: `Ignore the ${term.term.includes(" ") ? "phrase" : "word"} “${term.term}”`, onClick: () => ignoreTerm(term.term, redraw) }))));
}

// One channel's posts, oldest first, with the day between them.
function withDays(rows) {
  let day = "";
  return rows.flatMap(({ item, node }) => {
    const label = formatDay(item.date);
    if (label === day) return [node];
    day = label;
    return [el("div", { className: "day" }, el("span", { text: label })), node];
  });
}

// Narrow windows have no room for this in the header, so it is also above the posts.
function setSubtitle(text) {
  $("subtitle").textContent = $("subtitle-below").textContent = text;
}

function draw() {
  const query = $("filter").value.trim().toLowerCase();
  const searchable = (item) => `${item.term ? [item.term, ...item.related].join(" ") : `${item.channel} ${titleOf(item.channel)}`} ${item.text ?? ""}`.toLowerCase();
  const matching = shown.items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !query || searchable(item).includes(query));
  const visible = shown.newestLast ? matching.slice(-shown.limit) : matching.slice(0, shown.limit);
  const rows = visible.map(({ item, index }) => ({ item, node: shown.render(item, index) }));
  $("feed").replaceChildren(...(shown.newestLast ? withDays(rows) : rows.map((r) => r.node)));
  const more = matching.length > shown.limit;
  $("more").hidden = !more || shown.newestLast;
  $("older").hidden = !more || !shown.newestLast;
  setSubtitle(shown.subtitle + (query ? ` · ${count(matching.length, "match", "es")}` : ""));
  if (shown.items.length) {
    $("empty").textContent = `None of these posts contain “${$("filter").value.trim()}”. Search, on the left, looks through everything you have saved.`;
    $("empty").hidden = matching.length > 0;
  }
}

function show({ items, render, subtitle, empty, warning = "", newestLast = false }) {
  shown = { items, render, subtitle, newestLast, limit: PAGE_SIZE };
  $("csv").disabled = !items.length;
  $("empty").textContent = empty;
  $("empty").hidden = items.length > 0 || !empty;
  $("warning").textContent = warning;
  $("warning").hidden = !warning;
  draw();
  $("scroll").scrollTop = newestLast ? $("scroll").scrollHeight : 0;
}

const count = (n, noun, plural = "s") => `${n.toLocaleString("en")} ${noun}${n === 1 ? "" : plural}`;

function showTrending({ terms, recentCount, noBaseline }, period) {
  const term = view.term && terms.find((t) => t.term === view.term);
  if (term) {
    $("title").textContent = `“${term.term}”`;
    $("description").textContent = term.related.length
      ? `Every post with this term, most viewed first. ${relatedText(term.related)}`
      : "Every post with this term, most viewed first.";
    show({
      items: term.posts,
      render: (post, i) => postNode(post, { tag: `#${i + 1}` }),
      subtitle: `${count(term.posts.length, "post")} · last ${period}`,
      empty: "",
    });
    return;
  }
  $("back").hidden = true;
  show({
    items: terms,
    render: (t, i) => termCard(t, `#${i + 1}`),
    subtitle: `${count(terms.length, "topic")} · last ${period}`,
    empty: noBaseline
      ? "Trending compares today with the days before, and there are no earlier posts yet. Set “How far back” to at least 1 week, then press “Get new posts”."
      : recentCount
        ? "Nothing stands out today on that many channels. Try lowering “Mentioned by at least … channels”."
        : emptyFeedText(),
  });
}

const emptyFeedText = () => (settings.getActiveList().channels.length
  ? "No posts saved for this period yet. Press “Get new posts”."
  : "This list has no channels yet. Add some under Channels.");

// `place` is given when someone comes back to a page.
export async function showFeed(name, term, place = null) {
  view = { name, term };
  const current = view;
  const hours = name === "trending" ? TRENDING_HOURS : getHours();
  const period = settings.periodLabel(hours);

  const handle = name === "channel" ? term : null;
  const isFeed = !handle && name !== "search";
  $("tabs").hidden = !isFeed || Boolean(term);
  $("picture").hidden = $("title").hidden = isFeed && !term;
  $("per-channel-label").hidden = name !== "spotlight";
  $("title").replaceChildren(handle ? profileButton(handle) : name[0].toUpperCase() + name.slice(1));
  $("picture").replaceChildren(handle ? avatar(handle) : el("span", { className: `avatar icon-${name}` }, icon(name)));
  $("period").hidden = Boolean(handle);
  $("open-channel").hidden = !handle;
  $("open-channel").href = `https://t.me/${handle ?? ""}`;
  $("description").hidden = Boolean(handle);
  $("description").textContent = DESCRIPTIONS[name];
  $("search-form").hidden = name !== "search";
  $("min-channels-label").hidden = name !== "trending" || Boolean(term);
  $("ignored-words").hidden = name !== "trending" || Boolean(term);
  $("shuffle").hidden = !["random", "spotlight"].includes(name);
  $("back").hidden = !term || (Boolean(handle) && !history.state?.cameFromHere);
  $("filter").value = "";
  $("filter").hidden = name === "trending" || name === "search";
  $("filter").placeholder = handle ? "Search this channel" : "Search these posts";
  $("filter").setAttribute("aria-label", $("filter").placeholder);
  $("view").hidden = (name === "trending" && !term) || (name === "search" && !search);
  showPeriods();
  $("hours-label").hidden = name === "trending";
  if (name === "trending") $("remove-period").hidden = true;
  $("min-channels").value = settings.getMinChannels();
  show({ items: [], subtitle: "", empty: "" });
  if (name === "search" && !search) {
    $("query").focus();
    return;
  }
  if (name === "search") $("description").hidden = true;

  const key = name === "search" ? JSON.stringify([search, hours]) : handle ? `channel/${handle}` : name;
  if (!results.has(key)) {
    setSubtitle("Working…");
    results.set(key, run(name, {
      channels: settings.getActiveList().channels,
      stopwords: settings.get("stopwords"),
      wordLists: { languages: settings.get("wordLanguages"), removed: settings.get("removedWords") },
      minChannels: settings.getMinChannels(),
      perChannel: settings.get("perChannel"),
      hours,
      handle,
      ...(name === "search" && search),
    }));
  }
  let result;
  try {
    result = await results.get(key);
  } catch (error) {
    results.delete(key);
    if (view === current) show({ items: [], subtitle: "", empty: `Something went wrong: ${error.message}` });
    return;
  }
  if (view !== current) return; // moved on to another page meanwhile

  if (name === "trending") {
    showTrending(result, period);
  } else if (name === "search") {
    const oldestFirst = !search.mostViewed;
    show({
      items: result,
      render: (post, i) => postNode(post, { tag: oldestFirst ? offsetLabel(post.date, result[0].date) : `#${i + 1}` }),
      subtitle: `${count(result.length, "post")} · ${hours ? `last ${period}` : period}`,
      empty: hours ? "No saved posts match. Try “all time” or fewer words." : "No saved posts match. Try fewer words.",
    });
  } else if (handle) {
    const { subscribers } = infoOf(handle);
    show({
      items: result,
      render: (post) => postNode(post, { inChannel: true }),
      subtitle: `${subscribers ? `${subscribers} subscribers · ` : ""}${count(result.length, "post")} saved`,
      empty: "No posts saved from this channel yet. Press “Get new posts”.",
      newestLast: true,
    });
  } else {
    show({
      items: result,
      render: (post, i) => postNode(post, { tag: name === "popular" ? `#${i + 1}` : "" }),
      subtitle: `${count(result.length, "post")} · last ${period}`,
      empty: emptyFeedText(),
    });
  }
  if (place) returnTo(place);
}

const refresh = () => showFeed(view.name, view.term);

// After a word is ignored: same page, same place.
async function redraw() {
  clearResults();
  const { scrollTop } = $("scroll");
  await refresh();
  $("scroll").scrollTop = scrollTop;
}

// Search remembers its own period, because it usually means everything saved.
const hoursSetting = () => (view.name === "search" ? "searchHours" : "hours");
const getHours = () => settings.get(hoursSetting());

function showPeriods() {
  const hours = getHours();
  $("hours").replaceChildren(
    ...(view.name === "search" ? [new Option("all time", 0)] : []),
    ...settings.getPeriods().map((h) => new Option(`the last ${settings.periodLabel(h)}`, h)),
    new Option("Other period…", "custom"),
  );
  $("hours").value = hours;
  $("custom-period").hidden = true;
  $("hours-label").hidden = false;
  $("remove-period").hidden = !hours || settings.DEFAULT_PERIODS.includes(hours);
}

function choosePeriod(hours) {
  settings.set(hoursSetting(), hours);
  clearResults();
  refresh();
  if (hours && Date.now() - hours * 3600_000 < settings.getLoadSince() - 3600_000) {
    showNotice("This is longer than the time frame you load. For older posts, change “How far back” and press “Get new posts”.");
  }
}

$("hours").addEventListener("change", () => {
  if ($("hours").value === "custom") {
    // Takes the menu's place until a period is chosen.
    $("hours-label").hidden = $("remove-period").hidden = true;
    $("custom-period").hidden = false;
    $("custom-amount").select();
  } else {
    choosePeriod(Number($("hours").value));
  }
});
$("custom-period").addEventListener("submit", (event) => {
  event.preventDefault();
  const hours = Number($("custom-amount").value) * Number($("custom-unit").value);
  settings.set("customPeriods", [...new Set([...settings.get("customPeriods"), hours])]);
  choosePeriod(hours);
});
$("custom-cancel").addEventListener("click", () => {
  showPeriods();
  $("hours").focus();
});
$("remove-period").addEventListener("click", () => {
  const removed = getHours();
  settings.set("customPeriods", settings.get("customPeriods").filter((h) => h !== removed));
  if (settings.get("hours") === removed) settings.set("hours", settings.DEFAULT_PERIODS[0]);
  if (settings.get("searchHours") === removed) settings.set("searchHours", 0);
  clearResults();
  refresh();
});

$("min-channels").addEventListener("change", () => {
  if (!$("min-channels").reportValidity() || !$("min-channels").value) return;
  settings.set("minChannels", Number($("min-channels").value));
  results.delete("trending");
  refresh();
});

$("per-channel").addEventListener("change", () => {
  if (!$("per-channel").reportValidity() || !$("per-channel").value) return;
  settings.set("perChannel", Number($("per-channel").value));
  results.delete("spotlight");
  refresh();
});
$("per-channel").value = settings.get("perChannel");

$("shuffle").addEventListener("click", () => {
  results.delete(view.name);
  refresh();
});
$("filter").addEventListener("input", draw);

function showView() {
  for (const button of $("view").children) button.setAttribute("aria-pressed", String(button.dataset.view === settings.get("view")));
  $("feed").classList.toggle("full", settings.get("view") === "full");
}
for (const button of $("view").children) {
  button.addEventListener("click", () => {
    settings.set("view", button.dataset.view);
    showView();
    draw();
  });
}
showView();
$("older").addEventListener("click", () => {
  const fromBottom = $("scroll").scrollHeight - $("scroll").scrollTop;
  shown.limit += PAGE_SIZE;
  draw();
  $("scroll").scrollTop = $("scroll").scrollHeight - fromBottom; // stay at the same post
});
$("more").addEventListener("click", () => {
  shown.limit += PAGE_SIZE;
  draw();
});

function readSearchForm() {
  const query = $("query").value.trim();
  if (!query) return false;
  search = {
    query,
    exclude: $("exclude").value,
    matchAny: $("match").value === "any",
    mostViewed: $("order").value === "views",
  };
  return true;
}

$("search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (readSearchForm()) refresh();
});

for (const id of ["match", "order", "exclude"]) {
  $(id).addEventListener("change", () => {
    if (search && readSearchForm()) refresh();
  });
}

$("csv").addEventListener("click", () => {
  const name = `${view.name}${view.term ? `-${view.term}` : ""}${view.name === "search" ? `-${search.query}` : ""}`;
  const file = `${name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/-$/, "")}-${new Date().toISOString().slice(0, 10)}.csv`;
  if (view.name === "trending" && !view.term) {
    downloadCsv(file, ["rank", "term", "related_terms", "channels", "usual_channels_per_day", "posts", "first_seen"],
      shown.items.map((t, i) => [i + 1, t.term, t.related.join("; "), t.channelCount, t.usual.toFixed(1), t.recentCount,
        formatUtc(t.firstSeen)]));
  } else {
    downloadCsv(file, ["rank", "channel", "date", "text", "views", "url"],
      shown.items.map((p, i) => [i + 1, p.channel, formatUtc(p.date), p.text, p.views, postUrl(p)]));
  }
});
