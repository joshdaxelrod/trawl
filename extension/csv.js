// Post text is untrusted, and spreadsheets run cells that look like formulas.
// Only those get a leading apostrophe; other text stays exactly as posted.
const FORMULA_RE = /^(=|[+\-@]\S*[(|!])/;

function cell(value) {
  const text = String(value ?? "");
  const safe = typeof value === "string" && FORMULA_RE.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function toCsv(columns, rows) {
  return [columns, ...rows].map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
}

export function downloadCsv(name, columns, rows) {
  // The byte order mark makes Excel read umlauts correctly.
  const bom = String.fromCharCode(0xfeff);
  const url = URL.createObjectURL(new Blob([bom + toCsv(columns, rows)], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
