export function timeAgo(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const seconds = Math.max(0, (Date.now() - d.getTime()) / 1000);

  const units: [number, string][] = [
    [60, "s"],
    [60, "m"],
    [24, "h"],
    [7, "d"],
    [4.345, "w"],
    [12, "mo"],
    [Infinity, "y"],
  ];

  let value = seconds;
  for (const [limit, label] of units) {
    if (value < limit) return `${Math.max(1, Math.floor(value))}${label}`;
    value /= limit;
  }
  return `${Math.floor(value)}y`;
}
