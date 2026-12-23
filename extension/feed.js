// Page switching and scraping.
import { getStatuses, saveMessages, saveStatus } from "./db.js";
import { $, infoOf, run, showNotice } from "./dom.js";
import { clearResults, getPlace, showFeed } from "./feeds.js";
import { addList, showChannels, showSettings, showWelcome } from "./manage.js";
import { READING, startGuide } from "./guide.js";
import { scrapeAll } from "./scraper.js";
import { markActive, showChats, showFolders } from "./sidebar.js";
import * as settings from "./settings.js";
import { showWords } from "./words.js";
import { formatAgo } from "./trends.js";

const HOUR = 3600_000;
const LOAD_PERIODS = [[24, "1 day"], [72, "3 days"], [168, "1 week"], [336, "2 weeks"], [720, "30 days"], [2160, "90 days"]];
const FEEDS = ["trending", "popular", "random", "spotlight"];
const POST_PAGES = [...FEEDS, "search", "channel"];
const OTHER_PAGES = ["channels", "suggested", "words", "settings"];

// Every page in the browser's history gets a number, to find its place again.
const places = new Map();
let pageId = null;
function followHistory() {
  if (pageId !== null) places.set(pageId, getPlace());
  if (!history.state?.id) history.replaceState({ id: crypto.randomUUID(), cameFromHere: pageId !== null }, "");
  pageId = history.state.id;
  showPage(places.get(pageId));
}

function goBack(event) {
  if (!history.state?.cameFromHere) return; // the link leads to Trending
  event.preventDefault();
  history.back();
}

function showPage(place) {
  const [page, term] = location.hash.slice(1).split("/");
  const name = [...POST_PAGES, ...OTHER_PAGES].includes(page) ? page : "trending";
  document.body.classList.toggle("open", Boolean(location.hash)); // narrow windows show one side
  markActive();
  $("feed-view").hidden = !POST_PAGES.includes(name);
  $("channels-view").hidden = !["channels", "suggested"].includes(name);
  $("list-page").hidden = name !== "channels";
  $("suggested-page").hidden = name !== "suggested";
  $("words-view").hidden = name !== "words";
  $("settings-view").hidden = name !== "settings";
  if (FEEDS.includes(name)) $("rail-feeds").href = `#${name}`; // return to the last feed
  document.title = `${name === "words" ? "Ignored words" : name[0].toUpperCase() + name.slice(1)} — TRAWL`;
  if (name === "channels" || name === "suggested") showChannels();
  else if (name === "words") showWords();
  else if (name === "settings") showSettings();
  else showFeed(name, term && decodeURIComponent(term), place);
}

// How far back to scrape each channel: to the start of the chosen time frame. Once
// that is saved, only what is new, going back at least a day (if the time frame
// does) so that view counts stay current.
async function planScrape() {
  const statuses = await getStatuses();
  const now = Date.now();
  const needed = settings.getLoadSince(now);
  const previous = (handle) => {
    const status = statuses.get(handle);
    return status?.found ? status : null;
  };
  return {
    knownGone: new Set([...statuses.values()].filter((s) => s.found === false).map((s) => s.channel)),
    sinceFor(handle) {
      const status = previous(handle);
      if (!status || status.coveredFrom > needed + HOUR) return needed;
      return Math.max(needed, Math.min(status.checkedAt, now - 24 * HOUR));
    },
    async onChannel(handle, result, info) {
      const status = previous(handle);
      const known = Object.fromEntries(Object.entries(info).filter(([, value]) => value));
      if (result === "failed") {
        // Keep the name and picture, but start over next time.
        if (known.title) await saveStatus({ checkedAt: 0, coveredFrom: now, ...status, ...known, channel: handle, found: true });
        return;
      }
      const since = this.sinceFor(handle);
      const connected = status && since <= status.checkedAt;
      await saveStatus({
        ...status, // keeps the title and picture if this page had none
        ...known,
        channel: handle,
        found: result !== "empty",
        checkedAt: now, // what came in since then still has to be loaded
        loadedAt: Date.now(),
        coveredFrom: connected ? Math.min(status.coveredFrom, since) : since,
      });
    },
  };
}

// A local day as the date box wants it: 2026-12-01.
function toDay(time) {
  const d = new Date(time);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
}

function showLoadFrom() {
  const from = settings.get("loadFrom");
  const isDay = typeof from === "string";
  $("load-from").replaceChildren(...LOAD_PERIODS.map(([hours, label]) => new Option(label, hours)), new Option("Since a date…", "date"));
  $("load-from").value = isDay ? "date" : from;
  $("load-date").hidden = !isDay;
  $("load-date").max = toDay(Date.now());
  if (isDay) $("load-date").value = from;
}
$("load-from").addEventListener("change", () => {
  const { value } = $("load-from");
  settings.set("loadFrom", value === "date" ? toDay(settings.getLoadSince()) : Number(value));
  showLoadFrom();
  if (value === "date") $("load-date").focus();
});
$("load-date").addEventListener("change", () => {
  // Half-typed years and days to come are not saved.
  if ($("load-date").value && $("load-date").checkValidity()) settings.set("loadFrom", $("load-date").value);
});
$("load-date").addEventListener("blur", showLoadFrom);
showLoadFrom();

let controller = null;

// When most of this list was last loaded, so that a run stopped early does not count.
function showUpdated() {
  if (!$("stop").hidden) return; // busy loading
  const times = settings.getActiveList().channels.map((c) => infoOf(c).loadedAt ?? infoOf(c).checkedAt ?? 0).sort((a, b) => b - a);
  const updated = times[Math.floor((times.length - 1) / 2)];
  $("progress").textContent = updated ? `Updated ${formatAgo(updated)}` : "";
  $("progress").title = updated ? new Date(updated).toLocaleString() : "";
}
setInterval(showUpdated, 60_000);

function showProgress(text, done = 0, total = 1) {
  $("progress").textContent = text;
  $("keep-open").hidden = $("bar").hidden = false;
  $("bar").value = done / total;
}

async function scrape() {
  const { name, channels } = settings.getActiveList();
  if (!channels.length) {
    location.hash = "channels";
    showNotice("This list has no channels yet. Add some first.");
    setTimeout(() => $("channels").focus(), 100);
    return;
  }
  controller = new AbortController();
  const { signal } = controller;
  showNotice("");
  $("stop").hidden = false;
  $("scrape").disabled = $("load-from").disabled = $("load-date").disabled = true;
  showProgress("Starting…");
  showWelcome();
  const firstTime = !$("welcome").hidden;
  let stopped = "";
  try {
    const plan = await planScrape();
    const result = await scrapeAll(channels, {
      sinceFor: (handle) => plan.sinceFor(handle),
      onChannel: (handle, status, info) => plan.onChannel(handle, status, info),
      save: saveMessages,
      signal,
      onProgress: (done, total) => {
        // With several lists, say which one: you can look at another meanwhile.
        const which = settings.getLists().length > 1 ? `${name}: ` : "";
        showProgress(`${which}${done} of ${total} channels loaded`, done, total);
      },
    });
    stopped = signal.aborted ? `Stopped after ${result.done} channels` : "";
    const note = (handles, text) => (handles.length ? [`${text}: ${handles.join(", ")}`] : []);
    showNotice([
      ...note(result.empty.filter((c) => !plan.knownGone.has(c)), "No public posts found (misspelled, private or deleted?)"),
      ...note(result.failed, "Could not be loaded completely, try again in a few minutes"),
      ...note(result.capped, "Very busy, so the oldest posts of the period were not loaded"),
    ].join("\n\n"));
  } catch (error) {
    controller.abort();
    $("progress").textContent = "";
    showNotice(`Loading stopped because of an error: ${error.message}`);
  } finally {
    $("stop").hidden = $("bar").hidden = $("keep-open").hidden = true;
    $("scrape").disabled = $("load-from").disabled = $("load-date").disabled = false;
    clearResults();
    await showChats();
    showUpdated();
    if (stopped) $("progress").textContent = stopped;
    if (firstTime && location.hash === "#channels" && document.querySelector("#chats .chat-time:not(:empty)")) {
      if (settings.get("guideSeen")) location.hash = "trending";
      else startGuide(READING);
      return;
    }
    // Not while someone is typing: redrawing would reset the box.
    if (document.activeElement?.tagName !== "TEXTAREA") showPage();
  }
}

$("scrape").addEventListener("click", scrape);
$("welcome-get").addEventListener("click", scrape);
$("stop").addEventListener("click", () => controller.abort());
$("notice-close").addEventListener("click", () => showNotice(""));
$("add-list").addEventListener("click", addList);
$("photo-dialog").addEventListener("click", () => $("photo-dialog").close());

function showLists() {
  showFolders((id) => {
    settings.set("activeList", id);
    clearResults();
    showLists();
    showPage();
  });
  return showChats().then(showUpdated);
}
window.addEventListener("list-changed", showLists);
window.addEventListener("hashchange", followHistory);
for (const link of document.querySelectorAll("#back, .back")) link.addEventListener("click", goBack);
window.addEventListener("beforeunload", (event) => {
  if (!$("stop").hidden) event.preventDefault();
});

// Updates that change how posts are read forget what was loaded, so that the
// next time loads the whole time frame again.
async function suggestReload() {
  if ((await getStatuses()).size || !(await run("audit", { channels: [] })).total) return;
  showNotice("TRAWL was updated. Click “Get new posts” once to load your posts again, with names, pictures and links.");
}

await showLists(); // first, because posts need the channels' names and pictures
if (!location.hash && !settings.getActiveList().channels.length) location.replace("#channels");
followHistory();
suggestReload();
