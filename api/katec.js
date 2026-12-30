// WGS84 <-> KATEC(TM128, 베셀 타원체). 오피넷 좌표계 변환용
const R = Math.PI / 180, SEC = R / 3600;
const W = { a: 6378137, f: 1 / 298.257223563 }, B = { a: 6377397.155, f: 1 / 299.1528128 };
const T = { x: -115.8, y: 474.99, z: 674.11, rx: 1.16 * SEC, ry: -2.31 * SEC, rz: -1.63 * SEC, s: 1 + 6.43e-6 };
const e2 = E => 2 * E.f - E.f * E.f;
function toBessel(lat, lng) {
  const p = lat * R, l = lng * R, N = W.a / Math.sqrt(1 - e2(W) * Math.sin(p) ** 2);
  const X = N * Math.cos(p) * Math.cos(l) - T.x, Y = N * Math.cos(p) * Math.sin(l) - T.y, Z = N * (1 - e2(W)) * Math.sin(p) - T.z;
  const x = (X + T.rz * Y - T.ry * Z) / T.s, y = (-T.rz * X + Y + T.rx * Z) / T.s, z = (T.ry * X - T.rx * Y + Z) / T.s;
  const d = Math.hypot(x, y); let q = Math.atan2(z, d * (1 - e2(B)));
  for (let i = 0; i < 5; i++) { const n = B.a / Math.sqrt(1 - e2(B) * Math.sin(q) ** 2); q = Math.atan2(z + e2(B) * n * Math.sin(q), d); }
  return [q, Math.atan2(y, x)];
}
export function toKatec(lat, lng) {
  const [p, l] = toBessel(lat, lng), e = e2(B), ep = e / (1 - e), k = 0.9999;
  const M = q => B.a * ((1 - e / 4 - 3 * e * e / 64 - 5 * e ** 3 / 256) * q - (3 * e / 8 + 3 * e * e / 32 + 45 * e ** 3 / 1024) * Math.sin(2 * q) + (15 * e * e / 256 + 45 * e ** 3 / 1024) * Math.sin(4 * q) - 35 * e ** 3 / 3072 * Math.sin(6 * q));
  const N = B.a / Math.sqrt(1 - e * Math.sin(p) ** 2), t = Math.tan(p) ** 2, c = ep * Math.cos(p) ** 2, A = (l - 128 * R) * Math.cos(p);
  return {
    x: 400000 + k * N * (A + (1 - t + c) * A ** 3 / 6 + (5 - 18 * t + t * t + 72 * c - 58 * ep) * A ** 5 / 120),
    y: 600000 + k * (M(p) - M(38 * R) + N * Math.tan(p) * (A * A / 2 + (5 - t + 9 * c + 4 * c * c) * A ** 4 / 24 + (61 - 58 * t + t * t + 600 * c - 330 * ep) * A ** 6 / 720)),
  };
}
export function fromKatec(x, y) { // 정방향 식을 반복해 역으로 맞춤
  let lat = 38 + (y - 600000) / 111000, lng = 128 + (x - 400000) / 88000;
  for (let i = 0; i < 8; i++) { const k = toKatec(lat, lng); lat += (y - k.y) / 111000; lng += (x - k.x) / (111320 * Math.cos(lat * R)); }
  return { lat: +lat.toFixed(6), lng: +lng.toFixed(6) };
}
