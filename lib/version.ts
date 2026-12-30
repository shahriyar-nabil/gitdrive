export function isNewer(latest: string, current: string) {
  const [a, b] = [latest, current].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}
