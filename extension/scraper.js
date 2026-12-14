// Port of scraper.py: loads channels' public preview pages (t.me/s/handle).
import { parsePage } from "./parse.js";

const WORKERS = 5;
const MIN_PAGE_LIMIT = 30; // a page is about 20 posts
const PAGES_PER_DAY = 5;
const MAX_PAGE_LIMIT = 500;
const PAGE_DELAY_MS = 500;
const DAY = 24 * 3600_000;
const TIMEOUT_MS = 15_000;
const RETRY_DELAYS_MS = [3_000, 10_000];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Returns the page, "" if there is no such page, or null if it would not load.
async function loadPage(url, signal) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, {
        credentials: "omit", // never send the user's Telegram cookies
        redirect: "manual", // channels without a public preview redirect away
        signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
      });
      if (response.status === 404 || response.type === "opaqueredirect") return "";
      if (response.ok) return await response.text();
    } catch {
      // Network trouble or too slow: try again below.
    }
    if (signal.aborted || !navigator.onLine || attempt >= RETRY_DELAYS_MS.length) return null;
    await sleep(RETRY_DELAYS_MS[attempt]);
  }
}

// Returns "ok", "capped" (very busy channel: stopped before reaching `since`),
// "empty" (no public posts: wrong handle, private or deleted) or "failed" (network trouble or Telegram refusing; worth retrying).
async function scrapeChannel(handle, since, { save, onInfo, signal }) {
  let url = `https://t.me/s/${handle}`;
  const days = Math.ceil((Date.now() - since) / DAY);
  const pageLimit = Math.min(Math.max(MIN_PAGE_LIMIT, days * PAGES_PER_DAY), MAX_PAGE_LIMIT);
  for (let page = 0; page < pageLimit; page++) {
    const html = await loadPage(url, signal);
    if (html === null) return "failed";
    if (html === "") return page === 0 ? "empty" : "ok";
    const { info, posts } = parsePage(html, handle);
    if (page === 0) onInfo(info);
    if (!posts.length) return page === 0 ? "empty" : "ok";

    const recent = posts.filter((p) => p.date >= since);
    await save(recent);
    if (!recent.length) return "ok";

    url = `https://t.me/s/${handle}?before=${Math.min(...posts.map((p) => p.messageId))}`;
    await sleep(PAGE_DELAY_MS);
  }
  return "capped";
}

// Telegram sometimes stops answering for a minute. Channels that failed because
// of that get a second try at the end.
//
// `sinceFor(handle)` says how far back to go; `onChannel(handle, status, info)` runs
// after each one.
export async function scrapeAll(handles, { sinceFor, save, onChannel, onProgress, signal }) {
  const queue = [...handles];
  const retries = [];
  const result = { empty: [], failed: [], capped: [], done: 0 };
  async function worker(queue, isRetry) {
    while (queue.length && !signal.aborted) {
      const handle = queue.shift();
      let info = {};
      const status = await scrapeChannel(handle, sinceFor(handle), { save, signal, onInfo: (value) => { info = value; } });
      if (signal.aborted) return;
      if (status === "failed" && !isRetry) {
        retries.push(handle);
        continue;
      }
      await onChannel(handle, status, info);
      if (status !== "ok") result[status].push(handle);
      result.done++;
      onProgress(result.done, handles.length);
    }
  }
  const work = (queue, isRetry) => Promise.all(Array.from({ length: WORKERS }, () => worker(queue, isRetry)));
  await work(queue, false);
  await work(retries, true);
  return result;
}
