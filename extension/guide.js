// A short walk through the pages that points at the real buttons. It starts by
// itself once the first posts are in, and from the Guide button at any time.
import { $ } from "./dom.js";
import * as settings from "./settings.js";

const STEPS = [
  { page: "channels", target: "#add-channels", title: "Add channels", text: "Paste in public Telegram channels, one per line." },
  { page: "channels", inSidebar: true, target: "#scrape", title: "Get new posts", text: "Click this whenever you want to catch up. The first time loads the past week, so it can take a few minutes. After that it only loads what is new." },
  { page: "trending", target: '#tabs a[href="#trending"]', title: "Trending", text: "What more of your channels are mentioning today than usual." },
  { page: "trending", target: "#ignored-words", title: "Ignored words", text: "If a topic is just a common word, click Ignore under it. Your ignored words are here." },
  { page: "popular", target: "#tabs", title: "Popular, Random and Spotlight", text: "The most-viewed posts, a random mix, and each channel’s own top post." },
  { page: "channels", target: "#suggested", title: "Suggested channels", text: "Channels that yours forward posts from." },
];
export const READING = 2; // the first step after the posts are in

// Narrow windows show the sidebar or a page, not both; no page means the sidebar.
const hashOf = ({ page, inSidebar }) => (inSidebar && matchMedia("(max-width: 860px)").matches ? "" : `#${page}`);

let step = -1;
let pointedAt = null;

// The frame is drawn on top of the page, so that nothing can cut it off.
function frame(box) {
  const ring = $("guide-ring");
  ring.hidden = !box?.width;
  if (ring.hidden) return;
  const gap = 5;
  const edge = 3;
  const area = pointedAt.closest(".scroll")?.getBoundingClientRect() ?? { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  const left = Math.max(box.left - gap, area.left + edge);
  const top = Math.max(box.top - gap, area.top + edge);
  ring.style.left = `${left}px`;
  ring.style.top = `${top}px`;
  ring.style.width = `${Math.max(Math.min(box.right + gap, area.right - edge) - left, 0)}px`;
  ring.style.height = `${Math.max(Math.min(box.bottom + gap, area.bottom - edge) - top, 0)}px`;
}

function place() {
  if (step < 0) return;
  const card = $("guide");
  const box = pointedAt?.getBoundingClientRect();
  frame(box);
  const margin = 12;
  const { offsetWidth: width, offsetHeight: height } = card;
  const clamp = (value, max) => Math.max(margin, Math.min(value, max - margin));
  if (!box?.width) { // not on screen in a narrow window
    card.style.left = `${clamp((innerWidth - width) / 2, innerWidth - width)}px`;
    card.style.top = `${innerHeight - height - margin}px`;
    return;
  }
  const below = box.bottom + margin;
  const above = box.top - height - margin;
  const beside = box.left - width - margin; // for targets that fill the height
  const fits = below + height + margin <= innerHeight || above >= margin;
  const top = !fits ? clamp(beside >= margin ? box.top : innerHeight, innerHeight - height) : above >= margin && below + height + margin > innerHeight ? above : below;
  card.style.left = `${clamp(!fits && beside >= margin ? beside : box.left, innerWidth - width)}px`;
  card.style.top = `${top}px`;
}

function show(next) {
  step = next;
  const { target, title, text } = STEPS[step];
  if (location.hash !== hashOf(STEPS[step])) location.hash = hashOf(STEPS[step]);
  $("guide").hidden = false;
  $("guide-step").textContent = `${step + 1} of ${STEPS.length}`;
  $("guide-title").textContent = title;
  $("guide-text").textContent = text;
  $("guide-back").hidden = step === 0;
  $("guide-next").textContent = step === STEPS.length - 1 ? "Done" : "Next";
  setTimeout(() => { // once the page is there
    if (step !== next) return;
    pointedAt = document.querySelector(target);
    sizes.observe(pointedAt); // it may still be filling up
    pointedAt.scrollIntoView({ block: "nearest" });
    place();
    $("guide-title").focus({ preventScroll: true });
  }, 60);
}

function close() {
  step = -1;
  pointedAt = null;
  $("guide-ring").hidden = true;
  $("guide").hidden = true;
}

export function startGuide(from = 0) {
  settings.set("guideSeen", true);
  show(from);
}

$("open-guide").addEventListener("click", () => startGuide());
$("guide-next").addEventListener("click", () => (step === STEPS.length - 1 ? close() : show(step + 1)));
$("guide-back").addEventListener("click", () => show(step - 1));
$("guide-close").addEventListener("click", close);
window.addEventListener("keydown", (event) => { if (event.key === "Escape" && step >= 0) close(); });
window.addEventListener("resize", place);
document.addEventListener("scroll", place, true);
const sizes = new ResizeObserver(place);
sizes.observe(document.body);
window.addEventListener("hashchange", () => { // someone went their own way
  if (step >= 0 && location.hash !== hashOf(STEPS[step])) close();
});
