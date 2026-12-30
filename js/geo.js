const R = Math.PI / 180;
export function dist(a, b) { // 직선거리(m)
  const h = Math.sin((b.lat - a.lat) * R / 2) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin((b.lng - a.lng) * R / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}
export const fmtDist = m => m < 1000 ? `${Math.round(m / 10) * 10}m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)}km`;
// 실제 교통 상황이 아닌 직선거리 기반 어림값
export function travelMin(m, mode) {
  const km = m * (mode === 'car' ? 1.5 : 1.3) / 1000;
  if (mode === 'walk') return Math.max(1, Math.round(km / 3 * 60));
  if (mode === 'transit') return Math.round(km / 20 * 60 + 10);
  return Math.round(Math.min(km, 12) / 17 * 60 + Math.max(0, km - 12) / 45 * 60 + 5);
}
// 700m 안쪽은 차를 다시 타지 않고 걷는 것으로 계산
export const legMode = (m, mode) => m * 1.3 < 700 ? 'walk' : mode;
export const fmtMin = n => n < 60 ? `${n}분` : `${Math.floor(n / 60)}시간${n % 60 ? ` ${n % 60}분` : ''}`;
export function bestOrder(start, stops) { // 6곳 이하이므로 모든 순서를 비교
  let best = null, bestLen = Infinity;
  const go = (at, left, path, len) => {
    if (len >= bestLen) return;
    if (!left.length) { best = path; bestLen = len; return; }
    left.forEach((s, i) => go(s, left.filter((_, j) => j !== i), [...path, s], len + dist(at, s)));
  };
  go(start, stops, [], 0);
  return best || stops;
}
export function schedule(start, base, stops, mode) {
  let [h, m] = (start || '10:00').split(':').map(Number), t = h * 60 + m, at = base;
  return stops.map(s => {
    const d = dist(at, s), by = legMode(d, mode), move = travelMin(d, by), arrive = t + move, leave = arrive + s.stayMin;
    at = s; t = leave;
    return { stop: s, d, by, move, arrive, leave };
  });
}
export const clock = t => `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
