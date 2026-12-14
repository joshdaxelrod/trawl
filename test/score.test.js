// Mirrors the get_top_messages tests in the Python tool's test_score.py.
import assert from "node:assert/strict";
import test from "node:test";
import {
  getRandomMessages, getSpotlightMessages, getTopMessages,
} from "../extension/score.js";
import { parseChannels } from "../extension/channels.js";
import { parseCount } from "../extension/parse.js";

const NOW = Date.UTC(2026, 11, 14);
const msg = (channel, messageId, views, text = "Some claim about politics", hoursAgo = 1) =>
  ({ channel, messageId, views, text, date: NOW - hoursAgo * 3600_000 });
const top = (messages, options) => getTopMessages(messages, { now: NOW, ...options });
const withSignature = (channel, startId, signature) =>
  [0, 1, 2].map((i) => msg(channel, startId + i, 10, `Unrelated filler post number ${i} from ${channel}\n${signature}`, 30));
const CLAIM = "Die Regierung verschweigt den wahren Grund für die neuen Stromausfälle in Sachsen";

test("sorts by views and respects the window, empty text and limits", () => {
  const texts = ["alpha one", "beta two", "gamma three"];
  const r = top([msg("low", 1, 1000, texts[0]), msg("high", 2, 50000, texts[1]), msg("mid", 3, 10000, texts[2]),
    msg("old", 4, 90000, "delta", 48), msg("blank", 5, 90000, "")]);
  assert.deepEqual(r.map((m) => m.channel), ["high", "mid", "low"]);
  assert.equal(top(Array.from({ length: 9 }, (_, i) => msg("a", i, i, `post ${i}`))).length, 5);
});

test("merges copies despite channel signatures", () => {
  const r = top([
    ...withSignature("chan_a", 100, "Folgt uns für mehr Infos @chan_a"),
    ...withSignature("chan_b", 200, "➡️ Kanal abonnieren: https://t.me/chan_b"),
    msg("chan_a", 1, 5000, `${CLAIM}\nFolgt uns für mehr Infos @chan_a`),
    msg("chan_b", 2, 3000, `${CLAIM}\n➡️ Kanal abonnieren: https://t.me/chan_b`),
  ]);
  assert.equal(r.length, 1);
});

test("drops signature-only posts", () => {
  const sig = "🟢\nIm Kanal\n@PolitischeBilder\ngibt es mehr\n🟢";
  assert.deepEqual(top([...withSignature("a", 100, sig), ...[0, 1, 2, 3, 4].map((i) => msg("a", i, 9000, sig))]), []);
});

test("merges a truncated preview with the full post", () => {
  const full = `${CLAIM}. Laut Insidern wusste das Ministerium seit Wochen Bescheid und schwieg.`;
  const r = top([msg("a", 1, 5000, full), msg("b", 2, 8000, CLAIM.replace(" in ", "\nin ").slice(0, 60) + "…")]);
  assert.equal(r.length, 1);
});

test("short posts merge only on an exact match", () => {
  const r = top([..."abc"].map((c, i) => msg(c, i, 5000 - i, "Unglaublich!")).concat(msg("d", 9, 100, "Unglaublich, oder?")));
  assert.equal(r.length, 2);
});

test("one channel repeating itself is shown once", () => {
  const r = top([msg("a", 1, 5000, CLAIM), msg("a", 2, 4000, CLAIM), msg("b", 3, 3000, CLAIM)]);
  assert.equal(r.length, 1);
});

test("reads handles, links and CSV contents", () => {
  const { handles, invalid } = parseChannels(
    "handle\nguardian\n@Guardian\nhttps://t.me/s/intelslava\nt.me/rnintel/123\nhttps://t.me/+AbCdEf\n\"bricsnews\"\n");
  assert.deepEqual(handles, ["guardian", "intelslava", "rnintel", "bricsnews"]);
  assert.deepEqual(invalid, ["https://t.me/+AbCdEf"]);
});

test("reads view counts", () => {
  assert.deepEqual(["987", "1.2K", "3.45M", "", undefined].map(parseCount), [987, 1200, 3450000, 0, 0]);
});

test("merges forwards that still carry the original channel's signature", () => {
  const sig = "Folgt uns für mehr Infos";
  const post = `Wasserstand am Montag\n${sig}\n${CLAIM}`;
  const r = top([...withSignature("a", 100, sig), msg("a", 1, 5000, post), msg("b", 2, 300, post), msg("c", 3, 200, post)]);
  assert.equal(r.length, 1);
});

test("random and spotlight", () => {
  const posts = [msg("big", 1, 900, "x1"), msg("big", 2, 800, "x2"), msg("big", 3, 1, "x3"), msg("small", 4, 5, "x4"), msg("old", 5, 5, "x5", 48)];
  assert.equal(getRandomMessages(posts, { now: NOW, limit: 3 }).length, 3);
  assert.equal(getRandomMessages(posts, { now: NOW }).length, 4);
  assert.deepEqual(getSpotlightMessages(posts, { now: NOW }).map((m) => m.messageId).sort(), [1, 4]);
  assert.deepEqual(getSpotlightMessages(posts, { now: NOW, perChannel: 2 }).map((m) => m.messageId).sort(), [1, 2, 4]);
});
