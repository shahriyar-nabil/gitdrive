// Every word must appear somewhere in "folder/name", in any order.
export function matches(path: string, words: string[]) {
  const text = path.toLowerCase();
  return words.every((word) => text.includes(word));
}

// Parts of the text to highlight, sorted and with overlaps merged.
export function ranges(text: string, words: string[]) {
  const lower = text.toLowerCase();
  const found = words.map((w) => [lower.indexOf(w), w.length]).filter(([at]) => at >= 0).map(([at, length]) => [at, at + length]);
  const merged: number[][] = [];
  for (const [from, to] of found.sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1);
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else merged.push([from, to]);
  }
  return merged;
}
