// Everything scraped lives in IndexedDB, on this computer only.

const WEEK = 7 * 24 * 3600_000;
let dbPromise;

function open() {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("telegram-feed", 3);
    request.onupgradeneeded = ({ oldVersion }) => {
      const db = request.result;
      const messages = oldVersion < 1
        ? db.createObjectStore("messages", { keyPath: ["channel", "messageId"] })
        : request.transaction.objectStore("messages");
      if (oldVersion < 1) messages.createIndex("date", "date");
      if (oldVersion < 2) {
        // Posts that are not forwards have null here, which leaves them out.
        messages.createIndex("forwardedFrom", "forwardedFrom");
        db.createObjectStore("status", { keyPath: "channel" });
      } else if (oldVersion < 3) {
        // Earlier versions saved replies with the wrong text and no media.
        // Forgetting what was scraped makes the next scrape redo the whole time frame.
        request.transaction.objectStore("status").clear();
      }
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

const resultOf = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

async function write(stores, change) {
  const db = await open();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(stores, "readwrite");
    tx.oncomplete = resolve;
    tx.onerror = tx.onabort = () => reject(tx.error);
    change(tx);
  });
}

// Adds new posts. For ones already saved, the text stays as first seen; view
// counts, reactions and media links are refreshed.
export async function saveMessages(posts) {
  if (!posts.length) return;
  await write("messages", (tx) => {
    const store = tx.objectStore("messages");
    for (const post of posts) {
      const existing = store.get([post.channel, post.messageId]);
      existing.onsuccess = () => {
        const old = existing.result;
        const views = Math.max(post.views, old?.views ?? 0);
        if (old?.version !== post.version) {
          store.put({ ...post, views, scrapedAt: old?.scrapedAt ?? Date.now() });
        } else {
          const { preview, reactions } = post;
          store.put({ ...old, views, preview, reactions, media: post.media.length ? post.media : old.media });
        }
      };
    }
  });
}

export const saveStatus = (status) => write("status", (tx) => tx.objectStore("status").put(status));

export const deleteEverything = () =>
  write(["messages", "status"], (tx) => ["messages", "status"].forEach((name) => tx.objectStore(name).clear()));

export async function getStatuses() {
  const db = await open();
  const rows = await resultOf(db.transaction("status").objectStore("status").getAll());
  return new Map(rows.map((row) => [row.channel, row]));
}

export async function getMessagesSince(since) {
  const db = await open();
  return resultOf(db.transaction("messages").objectStore("messages").index("date").getAll(IDBKeyRange.lowerBound(since)));
}

// All posts since a date, a week at a time, so a long history does not have to
// fit into memory at once.
export async function* eachWeekSince(since) {
  const db = await open();
  const dates = () => db.transaction("messages").objectStore("messages").index("date");
  const first = await resultOf(dates().openKeyCursor(IDBKeyRange.lowerBound(since)));
  if (!first) return;
  const last = (await resultOf(dates().openKeyCursor(null, "prev"))).key;
  for (let start = first.key; start <= last; start += WEEK) {
    yield await resultOf(dates().getAll(IDBKeyRange.bound(start, start + WEEK, false, true)));
  }
}

export async function countPosts(channels) {
  const db = await open();
  const store = db.transaction("messages").objectStore("messages");
  const total = resultOf(store.count());
  const counts = channels.map((c) => resultOf(store.count(allOf(c))));
  return { total: await total, counts: new Map((await Promise.all(counts)).map((n, i) => [channels[i], n])) };
}

const allOf = (channel) => IDBKeyRange.bound([channel], [channel, []]);

export async function getChannelPosts(channel) {
  const db = await open();
  return resultOf(db.transaction("messages").objectStore("messages").getAll(allOf(channel)));
}

// Each channel's newest post, or null.
export async function getLatestPosts(channels) {
  const db = await open();
  const store = db.transaction("messages").objectStore("messages");
  const cursors = await Promise.all(channels.map((c) => resultOf(store.openCursor(allOf(c), "prev"))));
  return cursors.map((cursor) => cursor?.value ?? null);
}

export async function getForwards() {
  const db = await open();
  return resultOf(db.transaction("messages").objectStore("messages").index("forwardedFrom").getAll());
}
