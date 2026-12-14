// Port of trace.py, plus the --keywords and --exclude options of feed.py.

// Words are separate terms; "quoted words" stay together as a phrase.
const termsIn = (text) =>
  [...text.toLowerCase().matchAll(/"([^"]+)"|([^\s"]+)/g)].map((m) => (m[1] ?? m[2]).trim()).filter(Boolean);

export function makeMatcher({ query, exclude = "", matchAny = false }) {
  const wanted = termsIn(query);
  const unwanted = termsIn(exclude);
  return (text) => {
    const lower = text.toLowerCase();
    const has = (term) => lower.includes(term);
    return wanted.length > 0 && (matchAny ? wanted.some(has) : wanted.every(has)) && !unwanted.some(has);
  };
}

// How long after the first post this one appeared.
export function offsetLabel(date, firstDate) {
  const hours = (date - firstDate) / 3600_000;
  if (hours <= 0) return "first";
  return hours < 48 ? `+${hours.toFixed(1)}h` : `+${(hours / 24).toFixed(1)} days`;
}
