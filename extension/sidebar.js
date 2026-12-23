// The left side: lists as folders, and their channels as chats.
import { kindOf } from "./bubble.js";
import { $, avatar, el, infoOf, loadInfos, run, titleOf } from "./dom.js";
import * as settings from "./settings.js";

let chats = [];

export function showFolders(onChoose) {
  const active = settings.getActiveList().id;
  $("folders").replaceChildren(...settings.getLists().map((list) => {
    const button = el("button", { className: "folder", onClick: () => onChoose(list.id) },
      el("span", { className: "folder-name", text: list.name }),
      el("span", { className: "count", text: String(list.channels.length) }));
    button.setAttribute("aria-pressed", String(list.id === active));
    button.title = list.name;
    return button;
  }));
  $("folders").querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" });
}

function chatTime(date) {
  const age = Date.now() - date;
  const day = new Date(date);
  if (day.toDateString() === new Date().toDateString()) return day.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (age < 6 * 24 * 3600_000) return day.toLocaleDateString("en", { weekday: "short" });
  return day.toLocaleDateString("en", { day: "numeric", month: "short" });
}

function chatRow({ hash, picture, title, time = "", text }) {
  return el("a", { className: "chat", href: hash }, picture,
    el("span", { className: "chat-body" },
      el("span", { className: "chat-top" }, el("b", { text: title }), el("span", { className: "chat-time", text: time })),
      el("span", { className: "chat-text", text })));
}

function preview(handle, post) {
  if (post) return post.text.replace(/\s+/g, " ").slice(0, 120) || kindOf(post) || "Post";
  return infoOf(handle).found === false ? "No public page found" : "No posts loaded yet";
}

function draw() {
  const query = $("side-query").value.trim();
  const matches = (text) => text.toLowerCase().includes(query.toLowerCase().replace(/^@/, ""));
  const rows = [];
  for (const { handle, post } of chats) {
    if (query && !matches(handle) && !matches(titleOf(handle))) continue;
    rows.push(chatRow({
      hash: `#channel/${handle}`, picture: avatar(handle), title: titleOf(handle),
      time: post ? chatTime(post.date) : "", text: preview(handle, post),
    }));
  }
  if (!rows.length) rows.push(el("p", { className: "hint no-chats", text: query ? "No channel by that name on this list." : "Your channels will appear here." }));
  $("chats").replaceChildren(...rows);
  markActive();
}

export async function showChats() {
  const { id, channels } = settings.getActiveList();
  const [latest] = await Promise.all([run("chats", { channels }), loadInfos()]);
  if (id !== settings.getActiveList().id) return; // switched lists meanwhile
  chats = latest;
  draw();
}

export function markActive() {
  const current = (location.hash || "#trending").replace(/^#(trending\/.*|words)$/, "#trending");
  for (const link of document.querySelectorAll("#chats .chat, .rail a, .tabs a")) {
    const active = link.hash === current || (link.id === "rail-channels" && current === "#suggested");
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
}

$("side-search").addEventListener("submit", (event) => {
  event.preventDefault();
  document.querySelector("#chats .chat")?.click(); // Enter opens the first match
});
$("side-query").addEventListener("input", draw);

// The edge of the sidebar can be dragged, or moved with the arrow keys.
const resizer = $("resizer");
const widest = () => Math.max(240, Math.floor(innerWidth / 2)); // as in feed.css
const currentWidth = () => Math.round(resizer.parentElement.getBoundingClientRect().width);
function setWidth(width) {
  if (width === null) document.body.style.removeProperty("--sidebar");
  else document.body.style.setProperty("--sidebar", `${Math.round(Math.max(240, Math.min(width, widest())))}px`);
  resizer.setAttribute("aria-valuemax", widest());
  resizer.setAttribute("aria-valuenow", currentWidth());
}
function saveWidth(width) {
  setWidth(width);
  settings.set("sidebarWidth", width === null ? null : currentWidth());
}
resizer.addEventListener("pointerdown", (event) => {
  if (event.button) return;
  event.preventDefault();
  const offset = currentWidth() - event.clientX;
  const move = (e) => setWidth(e.clientX + offset);
  resizer.setPointerCapture(event.pointerId);
  resizer.classList.add("dragging");
  resizer.addEventListener("pointermove", move);
  resizer.addEventListener("lostpointercapture", () => {
    resizer.removeEventListener("pointermove", move);
    resizer.classList.remove("dragging");
    saveWidth(currentWidth());
  }, { once: true });
});
resizer.addEventListener("dblclick", () => saveWidth(null));
resizer.addEventListener("keydown", (event) => {
  const change = { ArrowLeft: -20, ArrowRight: 20 }[event.key];
  if (!change) return;
  event.preventDefault();
  saveWidth(currentWidth() + change);
});
setWidth(settings.get("sidebarWidth"));
