// 오피넷 반경 내 주유소 가격. 인증키는 서버에만 두고, 하루 300회 제한을 넘지 않게 결과를 재사용합니다.
import { toKatec, fromKatec } from './katec.js';
const PRODUCTS = { gas: 'B027', diesel: 'D047', lpg: 'K015' };
const TTL = 60 * 60 * 1000, DAILY = 290;
const cache = new Map(), running = new Map();
let day = '', used = 0;
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

async function call(code, x, y, key) {
  used++;
  const q = new URLSearchParams({ out: 'json', x: x.toFixed(1), y: y.toFixed(1), radius: '5000', sort: '2', prodcd: code, certkey: key });
  const r = await fetch(`https://www.opinet.co.kr/api/aroundAll.do?${q}`, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`opinet ${r.status}`);
  return JSON.parse(await r.text()).RESULT?.OIL || [];
}
async function load(lat, lng, key) {
  const { x, y } = toKatec(lat, lng), by = new Map();
  const lists = await Promise.all(Object.entries(PRODUCTS).map(async ([k, c]) => [k, await call(c, x, y, key)]));
  for (const [k, list] of lists) for (const o of list) {
    const price = Number(o.PRICE); if (!(price > 0)) continue;
    const s = by.get(o.UNI_ID) || { id: o.UNI_ID, name: o.OS_NM, ...fromKatec(+o.GIS_X_COOR, +o.GIS_Y_COOR) };
    s[k] = price; by.set(o.UNI_ID, s);
  }
  return { status: by.size ? 'ok' : 'empty', at: Date.now(), stations: [...by.values()] };
}
export async function fuel(lat, lng, key = process.env.OPINET_KEY) {
  if (!(lat > 32 && lat < 40 && lng > 123 && lng < 133)) return { status: 'bad', stations: [] };
  if (!key) return { status: 'nokey', stations: [] };
  lat = Math.round(lat * 100) / 100; lng = Math.round(lng * 100) / 100; // 약 1km 칸으로 묶어 재사용
  const id = `${lat},${lng}`, old = cache.get(id);
  if (old && Date.now() - old.at < TTL) return old;
  if (day !== today()) { day = today(); used = 0; }
  if (used + 3 > DAILY) return old || { status: 'limit', stations: [] };
  if (!running.has(id)) running.set(id, load(lat, lng, key).then(r => { if (r.status === 'ok') cache.set(id, r); return r; }).finally(() => running.delete(id)));
  try { return await running.get(id); } catch (e) { console.error('유가 조회 실패:', e.name); return old || { status: 'error', stations: [] }; }
}
export async function GET(request) {
  const q = new URL(request.url).searchParams, r = await fuel(Number(q.get('lat')), Number(q.get('lng')));
  return Response.json(r, { status: r.status === 'bad' ? 400 : 200, headers: { 'Cache-Control': r.status === 'ok' ? 'public, max-age=600, s-maxage=3600' : 'no-store' } });
}
