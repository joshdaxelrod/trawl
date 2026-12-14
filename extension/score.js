// Port of score.py from the Python tool.
// Pure functions, no browser APIs, so test/ can run them in Node.
//
// Python's \w and \b are Unicode-aware and JavaScript's are not, so they are
// spelled out here. Otherwise every umlaut would count as a word break.

const W = "\\p{L}\\p{N}_";
const B = `(?:(?<=[${W}])(?![${W}])|(?<![${W}])(?=[${W}]))`; // \b
const wordRe = (source, flags = "iu") =>
  new RegExp(source.replaceAll("\\b", B).replaceAll("\\w", `[${W}]`), flags);

// Copies of the same post rarely match character for character: channels add
// their own signature, line breaks differ, and some copies are cut off with
// "…". So posts are compared on a normalized "content key".
const HOUR = 3600_000;
const SIGNATURE_MIN_POSTS = 3; // repeated on this many posts = a signature
export const SIGNATURE_LOOKBACK_HOURS = 168;
const SIGNATURE_MAX_LINE_CHARS = 100; // longer lines are always content
const MIN_DEDUP_CHARS = 30; // shorter posts merge only on an exact match
const DEDUP_KEY_CHARS = 200;

// The lookbehinds mean "at the start of a word"; placing them after the first
// letter keeps the search fast.
const URL_RE = /https?:\/\/\S+|t(?<![\p{L}\p{N}_]t)\.me\/\S+|w(?<![\p{L}\p{N}_]w)ww\.\S+/giu;
const MAYBE_URL_RE = /:\/\/|t\.me\/|www\./; // quick check
const MENTION_RE = wordRe(String.raw`@\w+`, "gu");
const NON_WORD_RE = /[^\p{L}\p{N}]+/gu;
const OUTSIDE_LINK_RE = /https?:\/\/(?!t\.me\/)\S+/i;
const TRUNCATED_RE = /(…|\.\.\.)\s*$/;
const LINE_RE = /\r\n|[\n\r\v\f\x1c-\x1e\x85\p{Zl}\p{Zp}]/u;

const charCount = (s) => [...s].length;
const firstChars = (s, n) => (s.length <= n ? s : [...s].slice(0, n).join(""));
// Posts that are only a picture or video count too.
const hasContent = (m) => Boolean(m.text || m.media?.length);
const increment = (map, key) => {
  const n = (map.get(key) ?? 0) + 1;
  map.set(key, n);
  return n;
};

export function normalize(text) {
  text = text.toLowerCase();
  if (MAYBE_URL_RE.test(text)) text = text.replace(URL_RE, " ");
  return text
    .replace(MENTION_RE, " ")
    .replace(NON_WORD_RE, " ")
    .trim();
}

// A post's normalized, non-empty lines. Joined with spaces they equal the
// normalized full text. Remembered, because every redraw needs them again.
const lineCache = new Map();
export function linesOf({ text }) {
  let lines = lineCache.get(text);
  if (!lines) {
    lines = text.split(LINE_RE).map(normalize).filter(Boolean);
    lineCache.set(text, lines);
  }
  return lines;
}

// Per channel: the lines it repeats across different posts, and the short
// texts it posts verbatim again and again (e.g. an image caption).
function learnSignatures(history) {
  const byChannel = new Map();
  for (const post of history) {
    const { channel } = post;
    const postLines = linesOf(post);
    if (!byChannel.has(channel)) byChannel.set(channel, { posts: new Map(), lines: new Map() });
    const { posts, lines } = byChannel.get(channel);
    // A reposted longer post counts once, so a repeated claim does not turn
    // into a "signature".
    if (increment(posts, postLines.join(" ")) > 1) continue;
    for (const line of new Set(postLines)) {
      if (charCount(line) <= SIGNATURE_MAX_LINE_CHARS) increment(lines, line);
    }
  }
  const learned = new Map();
  for (const [channel, { posts, lines }] of byChannel) {
    const repeated = (map) => [...map].filter(([, n]) => n >= SIGNATURE_MIN_POSTS).map(([k]) => k);
    learned.set(channel, {
      signature: new Set(repeated(lines)),
      filler: new Set(repeated(posts).filter((t) => t && charCount(t) < MIN_DEDUP_CHARS)),
    });
  }
  return learned;
}

// Adds the comparison keys to each post and drops posts that are nothing but
// the channel's own signature or filler.
function withContentKeys(posts, learned) {
  // Forwarded copies still carry the original channel's signature, so for
  // comparing, every known signature is removed, not just the channel's own.
  const anySignature = new Set([...learned.values()].flatMap(({ signature }) => [...signature]));
  const kept = [];
  for (const post of posts) {
    const { signature, filler } = learned.get(post.channel);
    const lines = linesOf(post);
    const full = lines.join(" ");
    const own = lines.filter((line) => !signature.has(line)).join(" ");
    // A link to an outside article is content even with no text around it.
    if (!OUTSIDE_LINK_RE.test(post.text) && ((lines.length && !own) || filler.has(full))) continue;
    kept.push({
      post,
      full,
      own,
      key: lines.filter((line) => !anySignature.has(line)).join(" "),
      truncated: TRUNCATED_RE.test(post.text.trim()),
    });
  }
  return kept;
}

// Full keys by their opening characters, so finding the longer version of a
// cut-off post does not mean comparing it with every other post.
function indexByOpening(keys) {
  const index = new Map();
  for (const key of keys) {
    const opening = key.slice(0, MIN_DEDUP_CHARS);
    if (!index.has(opening)) index.set(opening, []);
    index.get(opening).push(key);
  }
  return index;
}

const isLong = (key) => charCount(key) >= MIN_DEDUP_CHARS;

// Says which posts are copies of each other: candidates with the same return
// value belong together. Two posts are copies if their text is the same, or is
// the same once signatures are removed (compared on the first DEDUP_KEY_CHARS
// characters). Short texts merge only on an exact match.
function groupCopies(candidates) {
  const longer = indexByOpening(candidates.filter((c) => !c.truncated).map((c) => c.key));
  const groupByKey = new Map();
  const parent = new Map(); // merged group -> the group it became part of
  const current = (group) => {
    while (parent.has(group)) group = parent.get(group);
    return group;
  };

  const assigned = candidates.map(({ full, own, key, truncated }) => {
    const keys = [];
    if (isLong(full)) keys.push(`full:${full}`);
    if (isLong(key)) {
      if (truncated && charCount(key) < DEDUP_KEY_CHARS) {
        const similar = longer.get(key.slice(0, MIN_DEDUP_CHARS)) ?? [];
        key = similar.find((k) => k.length > key.length && k.startsWith(key)) ?? key;
      }
      keys.push(`content:${firstChars(key, DEDUP_KEY_CHARS)}`);
    }
    if (!keys.length && own) keys.push(`short:${own}`);

    const found = new Set(keys.filter((k) => groupByKey.has(k)).map((k) => current(groupByKey.get(k))));
    const [group = {}, ...others] = found;
    for (const other of others) parent.set(other, group);
    for (const k of keys) groupByKey.set(k, group);
    return group;
  });
  return assigned.map(current);
}

// The most-viewed posts. The same post carried by several channels appears
// once.
//
// `messages` must reach back SIGNATURE_LOOKBACK_HOURS (or `hours`, if longer).
export function getTopMessages(messages, {
  hours = 24, limit = 100, maxPerChannel = 5, now = Date.now(),
} = {}) {
  const since = now - hours * HOUR;
  const historySince = now - Math.max(hours, SIGNATURE_LOOKBACK_HOURS) * HOUR;
  const history = messages.filter((m) => hasContent(m) && m.date >= historySince);
  const recent = history.filter((m) => m.date >= since);

  const candidates = withContentKeys(recent, learnSignatures(history));
  candidates.sort((a, b) => b.post.views - a.post.views);
  const groups = groupCopies(candidates);

  const shown = new Set();
  const perChannel = new Map();
  const results = [];
  for (const [i, { post }] of candidates.entries()) {
    if (results.length >= limit) break;
    if (shown.has(groups[i]) || (perChannel.get(post.channel) ?? 0) >= maxPerChannel) continue;
    increment(perChannel, post.channel);
    shown.add(groups[i]);
    results.push(post);
  }
  return results;
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

const inWindow = (messages, { hours, now }) =>
  messages.filter((m) => hasContent(m) && m.date >= now - hours * HOUR);

// A random sample, for browsing outside what is already popular.
export function getRandomMessages(messages, { hours = 24, limit = 100, now = Date.now() } = {}) {
  return shuffle(inWindow(messages, { hours, now })).slice(0, limit);
}

// Each channel's own most-viewed posts, with the channels in random order, so
// small channels are not buried by big ones.
export function getSpotlightMessages(
  messages, { hours = 24, perChannel = 1, limit = 100, now = Date.now() } = {},
) {
  const byChannel = new Map();
  for (const m of inWindow(messages, { hours, now })) {
    if (!byChannel.has(m.channel)) byChannel.set(m.channel, []);
    byChannel.get(m.channel).push(m);
  }
  const channels = shuffle([...byChannel.values()]);
  for (const posts of channels) posts.sort((a, b) => b.views - a.views);
  const ranks = Array.from({ length: perChannel }, (_, rank) => channels.map((posts) => posts[rank]));
  return ranks.flat().filter(Boolean).slice(0, limit);
}
