/** The commit message line that records a rename or move. Names cannot contain tabs or newlines. */
export const movedLine = (from: string, to: string) => `Moved: ${from}\t${to}`;

/** When each current file was uploaded, following later renames. Commits are newest first. */
export function datesFromCommits(commits: { message: string; date: string }[]) {
  const dates: Record<string, string> = {};
  const now = new Map<string, string>(); // older path -> where that file is today
  for (const { message, date } of commits) {
    const moves = [...message.matchAll(/^Moved: (.+)\t(.+)$/gm)].map((m) => [m[1], now.get(m[2]) ?? m[2]]);
    for (const [from, current] of moves) now.set(from, current);
    const path = message.match(/^Upload (.+)$/m)?.[1];
    if (path) dates[now.get(path) ?? path] ??= date;
  }
  return dates;
}
