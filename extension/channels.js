// Turns whatever someone pastes (handles, @handles, t.me links, or the
// contents of a channels.csv) into a clean list of handles.

const HANDLE_RE = /^[a-z][a-z0-9_]{3,31}$/i;

// "@name" and "https://t.me/name" both become "name".
const toHandle = (entry) => entry
  .replace(/^(https?:\/\/)?(www\.)?t\.me\/(s\/)?/i, "")
  .replace(/^@/, "")
  .replace(/[/?#].*$/, "");

export function parseChannels(input) {
  const handles = [];
  const invalid = [];
  const seen = new Set();
  for (const raw of input.split(/[\s,;]+/)) {
    const entry = raw.replace(/^["']+|["']+$/g, "");
    if (!entry || entry.toLowerCase() === "handle") continue; // CSV header
    const handle = toHandle(entry);
    if (!HANDLE_RE.test(handle)) {
      invalid.push(entry);
      continue;
    }
    if (seen.has(handle.toLowerCase())) continue;
    seen.add(handle.toLowerCase());
    handles.push(handle);
  }
  return { handles, invalid };
}

// Port of audit_channels.py. `counts` is posts saved per channel, `statuses`
// what the last scrape found.
export function auditChannels(channels, counts, statuses) {
  const result = { active: [], gone: [], quiet: [], unchecked: [] };
  for (const channel of channels) {
    const status = statuses.get(channel);
    if (status && !status.found) result.gone.push(channel);
    else if (counts.get(channel)) result.active.push(channel);
    else if (status) result.quiet.push(channel);
    else result.unchecked.push(channel);
  }
  return result;
}

// Port of snowball_channels.py: channels your channels forward from that are
// not on your list yet, ranked by how many of yours forward from them.
export function findCandidates(forwards, { channels, ignored = [], minSources = 2 }) {
  const skip = new Set([...channels, ...ignored.map(toHandle)].map((h) => h.toLowerCase()));
  const byHandle = new Map();
  const own = new Set(channels.map((c) => c.toLowerCase()));
  for (const { channel, forwardedFrom } of forwards) {
    if (!own.has(channel.toLowerCase())) continue; // from another list
    if (skip.has(forwardedFrom.toLowerCase())) continue;
    if (!byHandle.has(forwardedFrom)) byHandle.set(forwardedFrom, { handle: forwardedFrom, times: 0, sources: new Set() });
    const entry = byHandle.get(forwardedFrom);
    entry.times++;
    entry.sources.add(channel);
  }
  return [...byHandle.values()]
    .filter((c) => c.sources.size >= minSources)
    .sort((a, b) => b.sources.size - a.sources.size || b.times - a.times)
    .map((c) => ({ ...c, sources: [...c.sources].sort() }));
}
