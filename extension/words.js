// Words that Trending ignores. They are added with Ignore under a topic or on
// the Ignored words page, and saved as text, one per line, in the format of the
// Python tool's stopwords.local.txt.
import { $, el, showNotice } from "./dom.js";
import { clearResults } from "./feeds.js";
import * as settings from "./settings.js";
import { STOPWORDS } from "./trends.js";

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
  const before = settings.get("stopwords");
  change();
  showNotice(message, () => {
    settings.set("stopwords", before);
    onChange();
  });
  onChange();
}

export function ignoreTerm(term, onChange) {
  withUndo(() => add(term), `Trending now ignores “${term}”. The story may still show up under another word.`, onChange);
}

export function showWords() {
  const own = words();
  $("copy-words").hidden = !own.length;
  $("own-words").replaceChildren(...(own.length
    ? own.map((word) => {
      const chip = el("button", {
        text: `${word} ✕`,
        onClick: () => withUndo(() => remove(word), `Trending no longer ignores “${word}”.`, wordsChanged),
      });
      chip.title = "Remove";
      return chip;
    })
    : [el("p", { className: "hint", text: "You have not added any words yet." })]));
}
$("built-in-words").textContent = STOPWORDS.join(", ");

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
