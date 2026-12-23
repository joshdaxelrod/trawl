// Words that Trending ignores. They are added with Ignore under a topic or on
// the Ignored words page, and saved as text, one per line, in the format of the
// Python tool's stopwords.local.txt.
import { $, el, showNotice } from "./dom.js";
import { clearResults } from "./feeds.js";
import * as settings from "./settings.js";
import { BUILT_IN } from "./stopwords.js";

const words = () =>
  settings.get("stopwords").split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));

function add(word) {
  if (words().some((w) => w.toLowerCase() === word.toLowerCase())) return;
  settings.set("stopwords", `${settings.get("stopwords").trimEnd()}\n${word}`.trimStart());
}

function remove(word) {
  settings.set("stopwords", settings.get("stopwords").split(/\r?\n/).filter((line) => line.trim() !== word).join("\n"));
}

function withUndo(change, message, onChange) {
  const before = ["stopwords", "removedWords"].map((name) => [name, settings.get(name)]);
  change();
  showNotice(message, () => {
    for (const [name, value] of before) settings.set(name, value);
    onChange();
  });
  onChange();
}

export function ignoreTerm(term, onChange) {
  withUndo(() => add(term), `Trending now ignores “${term}”. The story may still show up under another word.`, onChange);
}

function wordChip(word, onRemove) {
  const chip = el("button", { text: `${word} ✕`, onClick: () => withUndo(onRemove, `Trending no longer ignores “${word}”.`, wordsChanged) });
  chip.title = "Remove";
  return chip;
}

// One foldable list per ticked language, left open and scrolled as it was.
function showBuiltInLists() {
  const languages = settings.get("wordLanguages");
  const removed = new Set(settings.get("removedWords"));
  const open = new Map([...document.querySelectorAll("#built-in-words details[open]")]
    .map((d) => [d.dataset.language, d.querySelector(".chips").scrollTop]));
  $("built-in-words").replaceChildren(...Object.entries(BUILT_IN).filter(([code]) => languages.includes(code)).map(([code, { name, words: all }]) => {
    const left = all.filter((word) => !removed.has(word));
    const list = el("details", {}, el("summary", { text: `${name} (${left.length})` }),
      el("div", { className: "chips" }, ...left.map((word) =>
        wordChip(word, () => settings.set("removedWords", [...settings.get("removedWords"), word])))));
    list.dataset.language = code;
    list.open = open.has(code);
    return list;
  }));
  for (const [code, top] of open) {
    const chips = document.querySelector(`#built-in-words [data-language="${code}"] .chips`);
    if (chips) chips.scrollTop = top;
  }
}

$("word-languages").append(...Object.entries(BUILT_IN).map(([code, { name }]) => {
  const box = el("input");
  box.type = "checkbox";
  box.checked = settings.get("wordLanguages").includes(code);
  box.addEventListener("change", () => {
    const others = settings.get("wordLanguages").filter((c) => c !== code);
    settings.set("wordLanguages", box.checked ? [...others, code] : others);
    clearResults();
    showBuiltInLists();
  });
  return el("label", {}, box, ` ${name}`);
}));
$("restore-words").addEventListener("click", () =>
  withUndo(() => settings.set("removedWords", []), "All built-in words are back.", wordsChanged));

export function showWords() {
  const own = words();
  const { length } = settings.get("removedWords");
  $("restore-words").hidden = !length;
  $("restore-words").textContent = `Put back ${length} removed word${length === 1 ? "" : "s"}`;
  showBuiltInLists();
  $("copy-words").hidden = !own.length;
  $("own-words").replaceChildren(...(own.length
    ? own.map((word) => wordChip(word, () => remove(word)))
    : [el("p", { className: "hint", text: "You have not added any words yet." })]));
}

function wordsChanged() {
  clearResults();
  if (location.hash === "#words") showWords();
}

const box = $("new-words");
function fitBox() {
  box.style.height = "";
  box.style.height = `${Math.min(box.scrollHeight + 2, 240)}px`;
}
box.addEventListener("input", fitBox);
box.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
  event.preventDefault();
  box.form.requestSubmit();
});
box.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const lines = box.value.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));
  if (!lines.length) return;
  const known = new Set(words().map((w) => w.toLowerCase()));
  const fresh = new Set(lines.map((line) => line.toLowerCase()).filter((line) => !known.has(line)));
  const what = lines.length === 1 ? `“${lines[0]}”` : `${fresh.size} of ${lines.length}`;
  withUndo(() => lines.forEach(add),
    fresh.size ? `Added ${what}.` : `Already on the list: ${lines.length === 1 ? what : `all ${lines.length}`}.`, wordsChanged);
  box.value = "";
  fitBox();
});
$("copy-words").addEventListener("click", async () => {
  await navigator.clipboard.writeText(words().join("\n"));
  $("copy-words").textContent = "Copied";
  setTimeout(() => { $("copy-words").textContent = "Copy list"; }, 1500);
});
