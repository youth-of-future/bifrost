// Shared brand geometry (AP-09.1D): the eight-point star used by the mark and the welcome illustration.
export function starPath(cx: number, cy: number, r: number, inner = 0.42, points = 8): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const rr = i % 2 === 0 ? r : r * inner;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)} ${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join(" L")}Z`;
}
