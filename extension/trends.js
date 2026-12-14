// Names, nouns and phrases that far more channels mention than on a usual day.
import { linesOf } from "./score.js";

// Common English filler words. People add more under Ignored words.
export const STOPWORDS = `
  a about according again against all also although always an and another are at be
  because been being but by can channel click com could day days did do does during even
  first follow for from had has have he her here his hour hours how however http https in
  into is it its just last many may might minute minutes month months more much must
  national never new no nor not nothing now of off often on only or other our out over
  said say says shall share she should since so some sometimes subscribe telegram than
  that the their them then there these they this those through time to today tomorrow
  under until up us very was we week weeks were what when where which who whom why will
  with without would www year years yesterday you your
`.trim().split(/\s+/);

const HOUR = 3600_000;
export const TRENDING_HOURS = 24;
export const BASELINE_HOURS = 192; // the past day, and the week before it
const REPOST_WINDOW = 24 * HOUR;
const MIN_SPIKE = 3; // times as many channels as usual
const SAME_STORY_SHARE = 0.4; // a term whose posts are mostly in an earlier card joins that card
const SAME_WORD_SHARE = 0.15; // less overlap will do if it also shares a word with the card
const MAX_RELATED = 12;
// How much the posts with a term have in common, from 0 to 1. Filler words turn
// up in unrelated posts, so they score low. A huge spike needs less proof.
const MIN_COMMON_GROUND = 0.15;
const MIN_COMMON_GROUND_SMALL_SPIKE = 0.28;
const BIG_SPIKE = 5;
// A word that is neither a name nor (in German) a noun needs more proof.
const MIN_COMMON_GROUND_LOWERCASE = 0.5;
// Words like "the" or "und" are in more than this share of all posts. On a
// quiet day a story's own words can be too, hence the minimum.
const EVERYWHERE = 0.05;
const EVERYWHERE_MIN_POSTS = 15;
const isEverywhere = (count, postCount) => count > Math.max(postCount * EVERYWHERE, EVERYWHERE_MIN_POSTS);
const TOKEN_RE = /[A-Za-zÀ-ÖØ-öø-ÿ]{3,}/g;

// One word (or word pair) per line, "#" for notes: the same format as stopwords.local.txt.
export function parseStopwords(text) {
  const own = text.split(/\r?\n/).map((line) => line.trim().toLowerCase());
  return new Set([...STOPWORDS, ...own.filter((line) => line && !line.startsWith("#"))]);
}

// Single words and word pairs in a post, each once, so a repetitive post
// cannot inflate a term's count on its own.
export function termsOf(text, stopwords) {
  const cleaned = text.replace(/https?:\/\/\S+/g, " ").replace(/@[\p{L}\p{N}_]+/gu, " ");
  const tokens = (cleaned.match(TOKEN_RE) ?? []).map((t) => t.toLowerCase()).filter((t) => !stopwords.has(t));
  const pairs = tokens.slice(1).map((token, i) => `${tokens[i]} ${token}`).filter((pair) => !stopwords.has(pair));
  return new Set([...tokens, ...pairs]);
}

// Posts in a period, oldest first. A channel re-posting the same text within
// a day is one mention, not several.
function postsBetween(messages, since, until) {
  const lastKept = new Map();
  return messages
    .filter((m) => m.text && m.date >= since && m.date < until)
    .sort((a, b) => a.date - b.date)
    .filter((m) => {
      const key = `${m.channel}\n${linesOf(m).join(" ")}`;
      if (m.date - (lastKept.get(key) ?? -Infinity) < REPOST_WINDOW) return false;
      lastKept.set(key, m.date);
      return true;
    });
}

const URL_RE = /https?:\/\/\S+/g;
const GERMAN_RE = /(?<!\p{L})(der|die|das|und|nicht|ist|ein|eine|mit|von|für|auf|den|wird|sich)(?!\p{L})/giu;
const isGerman = (text) => new Set((text.match(GERMAN_RE) ?? []).map((w) => w.toLowerCase())).size >= 3;
// Words in the middle of a sentence, where a capital letter means something.
const MID_SENTENCE_RE = /(?<=[\p{Ll},;] )[A-Za-zÀ-ÖØ-öø-ÿ]{3,}/gu;

// Tells names and nouns from other words by how they are written. German
// capitalizes every noun, English only names, so the two are counted apart.
function readCapitals(posts) {
  const counts = new Map(); // word -> posts where it is [German capital, German small, other capital, other small]
  for (const { text } of posts) {
    const offset = isGerman(text) ? 0 : 2;
    const seen = new Set();
    for (const [word] of text.replace(URL_RE, " ").matchAll(MID_SENTENCE_RE)) {
      const lower = word.toLowerCase();
      if (word === word.toUpperCase() || seen.has(lower)) continue; // SHOUTING says nothing
      seen.add(lower);
      if (!counts.has(lower)) counts.set(lower, [0, 0, 0, 0]);
      counts.get(lower)[offset + (word[0] === lower[0] ? 1 : 0)]++;
    }
  }
  const all = (term, test) => term.split(" ").every((w) => counts.has(w) && test(counts.get(w)));
  return {
    // Verbs, adjectives and the like in German: never a topic.
    isOrdinary: (term) => all(term, ([capital, small, , other]) => small > capital && small >= other),
    isLowercase: (term) => all(term, ([a, b, c, d]) => b + d > a + c),
  };
}

// The average share of a term's posts that its five best companion words are
// in. Copies of a post count once, and words that are everywhere do not count.
function commonGround(term, posts, postCount, termCounts, stopwords) {
  const own = new Set(term.split(" "));
  const texts = [...new Map(posts.map((p) => [linesOf(p).join(" ").slice(0, 80), p])).values()];
  const companions = new Map();
  for (const post of texts) {
    for (const word of termsOf(post.text, stopwords)) {
      if (!word.includes(" ") && !own.has(word)) companions.set(word, (companions.get(word) ?? 0) + 1);
    }
  }
  const shares = [...companions]
    .filter(([word, n]) => (n > 1 || texts.length === 1) && !isEverywhere(termCounts.get(word), postCount))
    .map(([, n]) => n / texts.length)
    .sort((a, b) => b - a)
    .slice(0, 5);
  return shares.reduce((a, b) => a + b, 0) / 5;
}

// Earlier periods to compare with, skipping ones that were hardly loaded.
function usualChannels(baseline, recentCount, wanted, { now, span, stopwords }) {
  const periods = new Map();
  for (const post of baseline) {
    const period = Math.floor((now - post.date) / span);
    if (!periods.has(period)) periods.set(period, []);
    periods.get(period).push(post);
  }
  const loaded = [...periods.values()].filter((posts) => posts.length >= recentCount / 2);
  const totals = new Map();
  for (const posts of loaded) {
    const seen = new Map();
    for (const post of posts) {
      for (const term of termsOf(post.text, stopwords)) {
        if (!wanted.has(term)) continue;
        if (!seen.has(term)) seen.set(term, new Set());
        seen.get(term).add(post.channel);
      }
    }
    for (const [term, channels] of seen) totals.set(term, (totals.get(term) ?? 0) + channels.size);
  }
  return { periods: loaded.length, usual: (term) => (totals.get(term) ?? 0) / loaded.length };
}

// "folterkammern" and "folterkammer", or "selenskyj berlin" and "selenskyj".
const stem = (word) => word.slice(0, 7);
function sharesWord(term, card) {
  const words = new Set([card.term, ...card.related].flatMap((t) => t.split(" ")).filter((w) => w.length >= 5).map(stem));
  return term.split(" ").some((w) => words.has(stem(w)));
}

// Returns { terms, recentCount, noBaseline }. Terms are ranked by how many
// channels carry them, compared with a usual day. Each one's `posts` are
// exactly the posts that contain it, most viewed first.
export function getTrending(messages, {
  hours = TRENDING_HOURS, baselineHours = BASELINE_HOURS, limit = 20, minChannels = 5,
  stopwords = parseStopwords(""), now = Date.now(),
} = {}) {
  const span = hours * HOUR;
  const recent = postsBetween(messages, now - span + 1, now + 1);
  const baseline = postsBetween(messages, now - baselineHours * HOUR, now - span + 1);

  const byTerm = new Map();
  for (const post of recent) {
    for (const term of termsOf(post.text, stopwords)) {
      if (!byTerm.has(term)) byTerm.set(term, { posts: [], channels: new Set() });
      byTerm.get(term).posts.push(post);
      byTerm.get(term).channels.add(post.channel);
    }
  }
  const termCounts = new Map([...byTerm].map(([term, { posts }]) => [term, posts.length]));
  for (const [term, { channels }] of byTerm) if (channels.size < minChannels) byTerm.delete(term);

  const { periods, usual } = usualChannels(baseline, recent.length, byTerm, { now, span, stopwords });
  if (!periods) return { terms: [], recentCount: recent.length, noBaseline: recent.length > 0 };

  const { isOrdinary, isLowercase } = readCapitals(recent);
  // Pairs with a filler word in them, such as "the summit".
  const isPadded = (term) => term.includes(" ")
    && term.split(" ").some((w) => isEverywhere(termCounts.get(w), recent.length) && isLowercase(w));
  const ranked = [...byTerm]
    .map(([term, { posts, channels }]) => {
      const spike = (channels.size + 1) / (usual(term) + 1);
      return { term, posts, channelCount: channels.size, usual: usual(term), spike, score: channels.size * Math.log2(spike) };
    })
    .filter((r) => r.spike >= MIN_SPIKE && !isOrdinary(r.term) && !isPadded(r.term))
    .sort((a, b) => b.score - a.score || b.posts.length - a.posts.length || b.term.length - a.term.length);

  const cards = [];
  const cardOf = new Map(); // post -> the first card that shows it
  for (const r of ranked) {
    const shares = new Map();
    for (const post of r.posts) if (cardOf.has(post)) shares.set(cardOf.get(post), (shares.get(cardOf.get(post)) ?? 0) + 1);
    const covered = [...shares.values()].reduce((a, b) => a + b, 0);
    const [card, most] = [...shares].reduce((best, next) => (next[1] > best[1] ? next : best), [null, 0]);
    if (covered >= r.posts.length * SAME_STORY_SHARE
      || (most >= r.posts.length * SAME_WORD_SHARE && sharesWord(r.term, card))) {
      const isNews = !isLowercase(r.term) && !r.term.split(" ").some((w) => [card.term, ...card.related].join(" ").includes(w));
      if (isNews && card.related.length < MAX_RELATED) card.related.push(r.term);
      continue;
    }
    if (cards.length >= limit) continue;
    const needed = isLowercase(r.term) ? MIN_COMMON_GROUND_LOWERCASE
      : r.spike < BIG_SPIKE ? MIN_COMMON_GROUND_SMALL_SPIKE : MIN_COMMON_GROUND;
    if (commonGround(r.term, r.posts, recent.length, termCounts, stopwords) < needed) continue;
    const added = { ...r, related: [] };
    cards.push(added);
    for (const post of r.posts) if (!cardOf.has(post)) cardOf.set(post, added);
  }

  return {
    terms: cards.map((card) => {
      const firstSeen = card.posts[0].date; // oldest first
      const posts = [...card.posts].sort((a, b) => b.views - a.views);
      const opening = (p) => linesOf(p).join(" ").slice(0, 80);
      const second = posts.find((p) => p.channel !== posts[0].channel && opening(p) !== opening(posts[0]));
      return { ...card, posts, recentCount: posts.length, isNew: !card.usual, firstSeen, examples: second ? [posts[0], second] : [posts[0]] };
    }),
    recentCount: recent.length,
    noBaseline: false,
  };
}

export function formatAgo(date, now = Date.now()) {
  const minutes = Math.max(Math.trunc((now - date) / 60_000), 0);
  const say = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  if (minutes < 1) return "just now";
  if (minutes < 60) return say(minutes, "minute");
  if (minutes < 48 * 60) return say(Math.round(minutes / 60), "hour");
  return say(Math.round(minutes / 1440), "day");
}
