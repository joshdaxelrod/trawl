import { getStatuses } from "./db.js";

export const $ = (id) => document.getElementById(id);

// Post text is untrusted, so everything is set as text, never as HTML.
export function el(tag, { className = "", text = "", href, onClick } = {}, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  if (tag === "button") node.type = "button";
  if (href) node.href = href;
  if (href?.startsWith("https:")) {
    node.target = "_blank";
    node.rel = "noopener noreferrer";
  }
  if (onClick) node.addEventListener("click", onClick);
  node.append(...children);
  return node;
}

export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#icon-${name}`);
  svg.append(use);
  return svg;
}

// Like Telegram, every channel keeps one of seven colours.
const colorOf = (name) => [...name.toLowerCase()].reduce((sum, c) => (sum * 31 + c.codePointAt(0)) % 7, 0);
export const colorClass = (handle) => `color-${colorOf(handle)}`;

// What the last scrape learned about each channel: title, picture, subscribers.
let infos = new Map();
export async function loadInfos() {
  infos = await getStatuses();
}
export const infoOf = (handle) => infos.get(handle) ?? {};
export const titleOf = (handle) => infoOf(handle).title || `@${handle}`;

export function avatar(handle) {
  const node = el("span", { className: `avatar ${colorClass(handle)}`, text: [...titleOf(handle).replace(/^@/, "")][0].toUpperCase() });
  if (infoOf(handle).avatar) {
    const img = el("img");
    img.alt = "";
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => img.remove()); // the letter shows instead
    img.src = infoOf(handle).avatar;
    node.append(img);
  }
  return node;
}

// For buttons that delete something: the first click asks, the second acts.
export function confirmClick(button, question, action) {
  const label = button.textContent;
  const reset = () => {
    button.textContent = label;
    delete button.dataset.armed;
  };
  button.addEventListener("click", () => {
    if (button.dataset.armed) {
      reset();
      action();
      return;
    }
    button.dataset.armed = "yes";
    button.textContent = question;
  });
  button.addEventListener("blur", reset);
}

export function showNotice(text, undo = null) {
  $("notice-text").textContent = text;
  $("notice").hidden = !text;
  $("notice-undo").hidden = !undo;
  $("notice-undo").onclick = undo && (() => {
    showNotice("");
    undo();
  });
}

let worker;
let lastId = 0;
const pending = new Map();

// Runs one of the tasks in worker.js.
export function run(task, params) {
  if (!worker) {
    worker = new Worker("worker.js", { type: "module" });
    worker.onmessage = ({ data: { id, result, error } }) => {
      const { resolve, reject } = pending.get(id);
      pending.delete(id);
      if (error) reject(new Error(error));
      else resolve(result);
    };
    worker.onerror = (event) => {
      for (const { reject } of pending.values()) reject(new Error(event.message || "The background worker stopped."));
      pending.clear();
      worker = null;
    };
  }
  return new Promise((resolve, reject) => {
    pending.set(++lastId, { resolve, reject });
    worker.postMessage({ id: lastId, task, params });
  });
}
