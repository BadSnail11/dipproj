/** Простые шкалы для SVG-графиков */

export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0];
  const rough = max / Math.max(count - 1, 1);
  const pow = 10 ** Math.floor(Math.log10(rough));
  const n = rough / pow;
  const step = (n <= 1.5 ? 1 : n <= 3 ? 2 : n <= 7 ? 5 : 10) * pow;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step * 0.001; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return ticks;
}

export function formatMs(v: number): string {
  if (v >= 1000) return `${+(v / 1000).toFixed(1)}s`;
  return `${Math.round(v)}`;
}
