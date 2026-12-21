// The card with a channel's details: what Telegram shows when you click its name.
import { $, avatar, colorClass, el, infoOf, titleOf } from "./dom.js";
import { loadProfile } from "./parse.js";

let shown = null; // the channel on the card, in case a slow answer comes after another click

export const partNodes = (parts) => parts.map(({ text, href, styles = [] }) =>
  (href || styles.length ? el(href ? "a" : "span", { text, href, className: styles.join(" ") }) : text));

export async function showProfile(handle) {
  shown = handle;
  const { subscribers } = infoOf(handle);
  const name = el("h2", { className: colorClass(handle), text: titleOf(handle) });
  const counts = el("p", { className: "hint", text: subscribers ? `${subscribers} subscribers` : "" });
  const about = el("div", { className: "text", text: "Loading…" });
  const posts = el("a", { className: "button", text: "Show posts", href: `#channel/${handle}`, onClick: () => $("profile").close() });
  posts.hidden = location.hash === `#channel/${handle}`;
  $("profile-body").replaceChildren(
    avatar(handle), name, el("a", { text: `@${handle}`, href: `https://t.me/${handle}` }), counts, about, posts);
  if (!$("profile").open) $("profile").showModal();

  const profile = await loadProfile(handle);
  if (shown !== handle) return;
  if (!profile) {
    about.textContent = "Could not load the description from Telegram.";
    return;
  }
  name.textContent = profile.title;
  if (profile.verified) name.append(el("span", { className: "verified", text: " ✔" }));
  counts.textContent = profile.counts.join(" · ");
  about.replaceChildren(...partNodes(profile.about));
  about.hidden = !profile.about.length;
}

export const profileButton = (handle, className = "") => {
  const button = el("button", { className: `name ${className}`, text: titleOf(handle), onClick: () => showProfile(handle) });
  button.title = "Channel info";
  return button;
};

$("profile-close").addEventListener("click", () => $("profile").close());
$("profile").addEventListener("click", (event) => {
  if (event.target === $("profile")) $("profile").close(); // outside the card
});
window.addEventListener("hashchange", () => $("profile").close());
