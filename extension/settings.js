// Channel lists, periods and preferences, kept in localStorage.

export const DEFAULT_PERIODS = [24, 72, 168]; // hours
const DEFAULTS = {
  lists: null, // [{ id, name, channels }]
  activeList: null,
  ignored: "",
  loadFrom: 168, // how far back to load posts: hours, or a day as "2026-12-01"
  hours: 24,
  searchHours: 0, // 0 is everything saved
  customPeriods: [],
  minChannels: null, // null picks one that suits the length of the list
  perChannel: 1,
  stopwords: "",
  wordLanguages: ["en"], // the built-in lists that are on, see stopwords.js
  removedWords: [], // taken off the built-in lists
  showMedia: true,
  view: "medium", // or "short" or "full"
  guideSeen: false,
  sidebarWidth: null, // in pixels, null is the usual width
};

export function get(name) {
  const saved = localStorage.getItem(name);
  return saved === null ? DEFAULTS[name] : JSON.parse(saved);
}

export function set(name, value) {
  localStorage.setItem(name, JSON.stringify(value));
}

const newList = (name, channels = []) => ({ id: crypto.randomUUID(), name, channels });

// Version 0.1 had a single unnamed list under "channels".
if (!get("lists")?.length) {
  const first = newList("My channels", JSON.parse(localStorage.getItem("channels") ?? "[]"));
  set("lists", [first]);
  set("activeList", first.id);
  localStorage.removeItem("channels");
}

export const getLists = () => get("lists");
export const getActiveList = () => getLists().find((l) => l.id === get("activeList")) ?? getLists()[0];

export function updateActiveList(changes) {
  const { id } = getActiveList();
  set("lists", getLists().map((l) => (l.id === id ? { ...l, ...changes } : l)));
}

export function addList(name) {
  const list = newList(name);
  set("lists", [...getLists(), list]);
  set("activeList", list.id);
}

export function deleteActiveList() {
  const { id } = getActiveList();
  const rest = getLists().filter((l) => l.id !== id);
  set("lists", rest.length ? rest : [newList("My channels")]);
  set("activeList", getLists()[0].id);
}

// On how many channels a term must be before Trending shows it.
export function getMinChannels() {
  const { length } = getActiveList().channels;
  return get("minChannels") ?? (length < 40 ? 3 : 5);
}

export const getPeriods = () =>
  [...new Set([...DEFAULT_PERIODS, ...get("customPeriods")])].sort((a, b) => a - b);

// A chosen day starts at midnight in the reader's own time zone.
export function getLoadSince(now = Date.now()) {
  const from = get("loadFrom");
  return typeof from === "string" ? new Date(`${from}T00:00`).getTime() : now - from * 3600_000;
}

export function periodLabel(hours) {
  if (!hours) return "all time";
  if (hours === 24 || hours % 24) return hours === 1 ? "1 hour" : `${hours} hours`;
  return `${hours / 24} days`;
}
