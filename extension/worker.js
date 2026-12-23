// Runs the slow parts (reading thousands of posts, ranking, searching) away
// from the page, so the page stays responsive.
import { auditChannels, findCandidates } from "./channels.js";
import {
  countPosts, eachWeekSince, getChannelPosts, getForwards, getLatestPosts, getMessagesSince, getStatuses,
} from "./db.js";
import {
  getRandomMessages, getSpotlightMessages, getTopMessages, SIGNATURE_LOOKBACK_HOURS,
} from "./score.js";
import { makeMatcher } from "./search.js";
import { BASELINE_HOURS, getTrending, parseStopwords } from "./trends.js";

const HOUR = 3600_000;

async function postsFrom(channels, hours) {
  const wanted = new Set(channels);
  return (await getMessagesSince(Date.now() - hours * HOUR)).filter((m) => wanted.has(m.channel));
}

const tasks = {
  async trending({ channels, minChannels, stopwords, wordLists }) {
    return getTrending(await postsFrom(channels, BASELINE_HOURS), { minChannels, stopwords: parseStopwords(stopwords, wordLists) });
  },
  async popular({ channels, hours }) {
    return getTopMessages(await postsFrom(channels, Math.max(hours, SIGNATURE_LOOKBACK_HOURS)), { hours });
  },
  async random({ channels, hours }) {
    return getRandomMessages(await postsFrom(channels, hours), { hours });
  },
  async spotlight({ channels, hours, perChannel }) {
    return getSpotlightMessages(await postsFrom(channels, hours), { hours, perChannel });
  },
  async search({ hours, mostViewed, ...terms }) {
    const matches = makeMatcher(terms);
    const found = [];
    for await (const messages of eachWeekSince(hours ? Date.now() - hours * HOUR : 0)) {
      for (const m of messages) if (m.text && matches(m.text)) found.push(m);
    }
    return mostViewed ? found.sort((a, b) => b.views - a.views) : found;
  },
  async channel({ handle }) {
    return getChannelPosts(handle);
  },
  // The chat list: every channel with its newest post, most recent first.
  async chats({ channels }) {
    const latest = await getLatestPosts(channels);
    return channels
      .map((handle, i) => ({ handle, post: latest[i] }))
      .sort((a, b) => (b.post?.date ?? 0) - (a.post?.date ?? 0));
  },
  async audit({ channels }) {
    const { total, counts } = await countPosts(channels);
    return { total, ...auditChannels(channels, counts, await getStatuses()) };
  },
  async candidates(params) {
    return findCandidates(await getForwards(), params);
  },
};

self.onmessage = async ({ data: { id, task, params } }) => {
  try {
    self.postMessage({ id, result: await tasks[task](params) });
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
