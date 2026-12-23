// Trending tests mirror test_trends.py in the Python tool.
import assert from "node:assert/strict";
import test from "node:test";
import { auditChannels, findCandidates } from "../extension/channels.js";
import { toCsv } from "../extension/csv.js";
import { makeMatcher, offsetLabel } from "../extension/search.js";
import { formatAgo, getTrending, parseStopwords, termsOf } from "../extension/trends.js";

const NOW = Date.UTC(2026, 11, 14);
const HOUR = 3600_000;
const msg = (channel, messageId, text, hoursAgo = 1, views = 100) => ({ channel, messageId, text, views, date: NOW - hoursAgo * HOUR });
const trending = (messages, options) => getTrending(messages, { now: NOW, minChannels: 3, ...options });
const on = (channels, startId, text, hoursAgo) => [...channels].map((c, i) => msg(c, startId + i, text, hoursAgo));

test("terms skip filler words, links and mentions, and include pairs", () => {
  const terms = termsOf("The transit authority https://example.com/foo @somechannel goes on Überlandfahrt", parseStopwords("goes"));
  assert.deepEqual([...terms], ["transit", "authority", "überlandfahrt", "transit authority", "authority überlandfahrt"]);
  assert.ok(!termsOf("transit authority", parseStopwords("Transit Authority")).has("transit authority"));
});

// An ordinary week, so that there is something to compare with.
const week = Array.from({ length: 7 * 30 }, (_, i) => msg(`c${i % 10}`, 5000 + i, `Ordinary chatter ${"z".repeat((i % 40) + 3)}`, 25 + i * 0.75));

test("needs enough channels, then shows one card per story", () => {
  assert.deepEqual(trending([...week, ...on("ab", 1, "Unique special bulletin about the incident")]).terms, []);
  const { terms } = trending([...week,
    ...on("abcd", 1, "Politician announces surprising resignation amid scandal"),
    ...on("efgh", 10, "Central bank raises interest rates sharply"),
  ]);
  assert.equal(terms.length, 2);
  assert.ok(terms.every((t) => t.channelCount === 4 && t.isNew));
});

test("a steady topic is not a spike, a known name that jumps is", () => {
  const daily = (name, channels) => Array.from({ length: 7 }, (_, day) => on(channels, 100 * day + name.length, `The ${name} story continues, part ${day}`, 30 + day * 24)).flat();
  const { terms } = trending([...week, ...daily("Steadyname", "abcd"), ...on("abcd", 1, "Again the Steadyname story continues"),
    ...daily("Jumpname", "e"), ...on("efghijkl", 20, "Police raid the Jumpname offices downtown")]);
  const names = terms.flatMap((t) => [t.term, ...t.related]).join(" ");
  assert.ok(!names.includes("steadyname"));
  const jump = terms.find((t) => t.term.includes("jumpname") || t.related.join(" ").includes("jumpname"));
  assert.equal(jump.channelCount, 8);
});

test("German verbs and adjectives are not topics, nouns are", () => {
  const texts = ["Die Polizei hat in der Stadt plötzlich Dresden und das Rathaus geräumt", "Warum ist Dresden und das Rathaus jetzt plötzlich für die Presse gesperrt",
    "Der Einsatz in Dresden ist nicht vorbei, das Rathaus bleibt plötzlich zu", "Nach der Drohung wird Dresden, das Rathaus und die Schule plötzlich bewacht"];
  const { terms } = trending([...week, ...texts.map((text, i) => msg(`d${i}`, i, text))]);
  assert.equal(terms.length, 1);
  assert.match(terms[0].term, /dresden|rathaus/);
  assert.ok(![terms[0].term, ...terms[0].related].includes("plötzlich"));
});

test("same-day reposts count once; posts and first-seen are exact", () => {
  const text = "Zeppelin sighting reported downtown";
  const { terms } = trending([...week, msg("a", 1, text, 14), msg("b", 2, text, 5), msg("c", 3, text, 2), msg("a", 4, `${text}!`, 1),
    msg("d", 5, "Something else entirely", 1)]);
  assert.equal(terms[0].recentCount, 3);
  assert.deepEqual(terms[0].posts.map((p) => p.messageId).sort(), [1, 2, 3]);
  assert.equal(formatAgo(terms[0].firstSeen, NOW), "14 hours ago");
});

test("shows nothing rather than guesses without earlier posts", () => {
  const fresh = on("abcdef", 1, "Politician announces surprising resignation");
  assert.deepEqual(trending(fresh), { terms: [], recentCount: 6, noBaseline: true });
  assert.equal(trending([...week, ...fresh]).noBaseline, false);
});

test("search: all, any, phrases and exclusions, ignoring case", () => {
  const text = "Überwiegend Chrupalla für ein souveränes Deutschland";
  const matches = (options) => makeMatcher(options)(text);
  assert.ok(matches({ query: "überwiegend souveränes" }));
  assert.ok(!matches({ query: "chrupalla vaccine" }));
  assert.ok(matches({ query: "chrupalla vaccine", matchAny: true }));
  assert.ok(!matches({ query: '"chrupalla souveränes"' }));
  assert.ok(matches({ query: '"ein souveränes"' }));
  assert.ok(!matches({ query: "chrupalla", exclude: "DEUTSCHLAND" }));
  assert.ok(!matches({ query: "  " }));
  assert.equal(offsetLabel(NOW + 2.5 * HOUR, NOW), "+2.5h");
  assert.equal(offsetLabel(NOW + 84 * HOUR, NOW), "+3.5 days");
  assert.equal(offsetLabel(NOW, NOW), "first");
});

test("audit separates gone, quiet and unchecked channels", () => {
  const audit = auditChannels(["ok", "gone", "quiet", "new"], new Map([["ok", 5], ["gone", 9]]),
    new Map([["ok", { found: true }], ["gone", { found: false }], ["quiet", { found: true }]]));
  assert.deepEqual(audit, { active: ["ok"], gone: ["gone"], quiet: ["quiet"], unchecked: ["new"] });
});

test("candidates skip known and ignored channels and rank by sources", () => {
  const forwards = [["a", "New1"], ["b", "New1"], ["a", "New2"], ["b", "New2"], ["c", "New2"], ["a", "Known"], ["b", "Known"],
    ["a", "Bad"], ["b", "Bad"], ["a", "Once"]].map(([channel, forwardedFrom]) => ({ channel, forwardedFrom }));
  const found = findCandidates(forwards, { channels: ["a", "B", "c", "known"], ignored: ["bad"] });
  assert.deepEqual(found.map((c) => [c.handle, c.sources.length]), [["New2", 3], ["New1", 2]]);
  for (const ignored of ["@New2", "t.me/new2", "https://t.me/s/New2/15"]) {
    assert.deepEqual(findCandidates(forwards, { channels: ["a", "b", "c", "known", "bad"], ignored: [ignored] }).map((c) => c.handle), ["New1"]);
  }
  assert.deepEqual(findCandidates(forwards, { channels: ["c"], minSources: 1 }).map((c) => c.handle), ["New2"]); // not from other lists
});

test("CSV quotes text and defuses formulas only", () => {
  assert.equal(toCsv(["a", "b"], [['say "hi",\nok', -5], ["=1+1", "- a list item"], ["@news hello", "+SUM(A1)"]]),
    'a,b\r\n"say ""hi"",\nok",-5\r\n\'=1+1,- a list item\r\n@news hello,\'+SUM(A1)\r\n');
});

test("built-in words follow the ticked languages, minus the removed ones", () => {
  const words = parseStopwords("breaking", { languages: ["en", "de"], removed: ["national", "über"] });
  assert.deepEqual(["the", "nicht", "breaking", "national", "über", "avec"].map((w) => words.has(w)), [true, true, true, false, false, false]);
  assert.ok(parseStopwords("national", { removed: ["national"] }).has("national")); // own words win
  assert.equal(parseStopwords("", { languages: [] }).size, 0);
});

test("built-in words leave out news words of other languages", () => {
  const words = parseStopwords("", { languages: ["en", "de", "fr", "es", "it"] });
  assert.deepEqual(["war", "state", "estado", "contra", "embargo", "stato", "haya", "ore", "kurz"].filter((w) => words.has(w)), []);
});
