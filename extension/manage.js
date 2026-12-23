// The Channels and Settings pages.
import { parseChannels } from "./channels.js";
import { downloadCsv } from "./csv.js";
import { deleteEverything } from "./db.js";
import { $, confirmClick, el, run, showNotice, titleOf } from "./dom.js";
import { clearResults } from "./feeds.js";
import * as settings from "./settings.js";

const lines = (text) => text.split(/[\s,;]+/).filter(Boolean);
const countLabel = (n) => `${n.toLocaleString("en")} channel${n === 1 ? "" : "s"}`;
const names = (handles) => handles.map((h) => `@${h}`).join(", ");

function listChanged() {
  clearResults();
  window.dispatchEvent(new Event("list-changed"));
}

function setChannels(channels) {
  settings.updateActiveList({ channels });
  listChanged();
  showChannels();
}

// Changes the list right away, with a way back.
function changeChannels(change, message) {
  const { id, channels } = settings.getActiveList();
  setChannels(change(channels));
  showNotice(message, () => {
    if (settings.getActiveList().id === id) setChannels(channels);
  });
}

export function addList() {
  settings.addList("New list");
  listChanged();
  if (location.hash === "#channels") showChannels();
  else location.hash = "channels";
  setTimeout(() => $("list-name").select());
}

export function showChannels() {
  const { name, channels } = settings.getActiveList();
  if (document.activeElement !== $("list-name")) $("list-name").value = name;
  $("ignored").value = settings.get("ignored");
  $("channel-count").textContent = countLabel(channels.length);
  $("download-list").hidden = !channels.length;
  $("channel-list").replaceChildren(...channels.map((handle) => el("div", { className: "row" },
    el("div", {}, el("a", { className: "candidate", text: titleOf(handle), href: `#channel/${handle}` }),
      titleOf(handle) === `@${handle}` ? "" : el("span", { className: "hint", text: ` @${handle}` })),
    el("button", { text: "Remove", onClick: () => changeChannels((all) => all.filter((c) => c !== handle), `Removed @${handle}. Its saved posts are kept.`) }))));
  showAudit();
  showCandidates();
  showWelcome();
}

// The three steps, until the first posts are in.
export async function showWelcome() {
  const { total } = await run("audit", { channels: [] });
  const hasChannels = settings.getActiveList().channels.length > 0;
  const loading = !$("stop").hidden;
  if (!loading) $("welcome").hidden = total > 0;
  $("welcome-add").className = hasChannels ? "done" : "current";
  $("welcome-load").className = hasChannels ? "current" : "";
  $("welcome-get").hidden = !hasChannels;
  $("welcome-get").disabled = loading;
  $("welcome-get").textContent = loading ? "Loading…" : "Get new posts";
}

$("list-name").addEventListener("change", () => {
  settings.updateActiveList({ name: $("list-name").value.trim() || "Untitled list" });
  listChanged();
});

$("add-channels").querySelector("form").addEventListener("submit", (event) => {
  event.preventDefault();
  const { handles, invalid } = parseChannels($("channels").value);
  if (!handles.length && !invalid.length) return;
  const known = new Set(settings.getActiveList().channels.map((c) => c.toLowerCase()));
  const fresh = handles.filter((h) => !known.has(h.toLowerCase()));
  if (fresh.length) changeChannels((all) => [...all, ...fresh], `Added ${countLabel(fresh.length)}. Click “Get new posts” to load their posts.`);
  const repeated = handles.length - fresh.length;
  $("channels-message").textContent = [
    repeated ? `${countLabel(repeated)} already on this list.` : "",
    invalid.length ? `Not valid channel names, so still in the box: ${invalid.join(", ")}` : "",
  ].filter(Boolean).join(" ");
  $("channels").value = invalid.join("\n");
});
$("download-list").addEventListener("click", () => {
  const { name, channels } = settings.getActiveList();
  downloadCsv(`${name.replace(/[^\p{L}\p{N}]+/gu, "-")}.csv`, ["handle"], channels.map((c) => [c]));
});
confirmClick($("delete-list"), "Really delete this list?", () => {
  settings.deleteActiveList();
  listChanged();
  showChannels();
});

// Only shows up if there is something to do.
async function showAudit() {
  const { channels } = settings.getActiveList();
  const { gone, quiet } = await run("audit", { channels });
  const group = (label, handles) => {
    if (!handles.length) return [];
    const bad = new Set(handles);
    return [el("div", { className: "group" }, el("b", { text: `${label} (${handles.length}) ` }), names(handles),
      el("button", {
        text: "Remove from list",
        onClick: () => changeChannels((all) => all.filter((c) => !bad.has(c)), `Removed ${countLabel(handles.length)}.`),
      }))];
  };
  $("audit-panel").hidden = !gone.length && !quiet.length;
  $("audit").replaceChildren(
    ...group("No public page when last checked: misspelled, private or deleted", gone),
    ...group("Public, but no posts in the period loaded so far", quiet),
  );
}

const EMAIL = "joshdaxelrod@gmail.com";
$("version").textContent = chrome.runtime.getManifest().version;
$("email").textContent = EMAIL;
$("email").href = `mailto:${EMAIL}?subject=${encodeURIComponent(`TRAWL ${chrome.runtime.getManifest().version}: feature request`)}`;

let candidates = [];

async function showCandidates() {
  candidates = await run("candidates", {
    channels: settings.getActiveList().channels,
    ignored: lines(settings.get("ignored")),
    minSources: Number($("min-sources").value) || 1,
  });
  $("add-all").disabled = !candidates.length;
  $("suggested-count").hidden = !candidates.length;
  $("suggested-count").textContent = candidates.length.toLocaleString("en");
  $("candidates").replaceChildren(...(candidates.length
    ? candidates.slice(0, 100).map((c) => el("div", { className: "row" },
      el("div", {}, el("a", { className: "candidate", text: `@${c.handle}`, href: `https://t.me/${c.handle}` }), el("p", {
        className: "hint",
        text: `${c.times} forward${c.times === 1 ? "" : "s"}, by ${names(c.sources.slice(0, 5))}` +
          (c.sources.length > 5 ? ` and ${c.sources.length - 5} more` : ""),
      })),
      el("button", { text: "Add", onClick: () => addChannels([c.handle]) }),
      el("button", {
        text: "Ignore",
        onClick: () => {
          settings.set("ignored", [...lines(settings.get("ignored")), c.handle].join("\n"));
          $("ignored").value = settings.get("ignored");
          showCandidates();
        },
      })))
    : [el("p", { className: "hint", text: "None right now. They appear once several of your channels have forwarded posts from the same one. You can also lower the number above." })]));
}

const addChannels = (handles) => changeChannels((all) => [...all, ...handles],
  `Added ${handles.length === 1 ? names(handles) : countLabel(handles.length)}. Click “Get new posts” to load their posts.`);
$("add-all").addEventListener("click", () => addChannels(candidates.slice(0, 100).map((c) => c.handle)));
$("min-sources").addEventListener("change", showCandidates);
let ignoredTimer;
$("ignored").addEventListener("input", () => {
  settings.set("ignored", $("ignored").value);
  clearTimeout(ignoredTimer);
  ignoredTimer = setTimeout(showCandidates, 300);
});

export async function showSettings() {
  $("show-media").checked = settings.get("showMedia");
  const { total } = await run("audit", { channels: [] });
  $("storage").textContent = `${total.toLocaleString("en")} posts are saved on this computer. Deleting them keeps your channel lists and settings, ` +
    "but older posts may no longer be available on Telegram.";
}
$("show-media").addEventListener("change", () => settings.set("showMedia", $("show-media").checked));
confirmClick($("delete-posts"), "Really delete all saved posts?", async () => {
  await deleteEverything();
  listChanged();
  await showSettings();
});
