// 실시간 인기 집계. 누가 열었는지는 남기지 않고, 장소·상품별로 하루 몇 번 열렸는지만 셉니다.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.cache'), FILE = path.join(DIR, 'hot.json');
const DAYS = 7, today = (ago = 0) => new Date(Date.now() + 9 * 36e5 - ago * 864e5).toISOString().slice(0, 10);
const days = await readFile(FILE, 'utf8').then(JSON.parse).catch(() => ({}));
let timer;
export function hits() { // 최근 7일 합계
  const sum = {}, since = today(DAYS - 1);
  for (const d in days) if (d >= since) for (const id in days[d]) sum[id] = (sum[id] || 0) + days[d][id];
  return sum;
}
export async function POST(request) {
  const id = new URL(request.url).searchParams.get('id') || '';
  const ok = /^[bmf]\d{1,2}$/.test(id) || (/^tour-\d{1,12}$/.test(id) && await (await import('./public.js')).knows(id).catch(() => false));
  if (!ok) return new Response(null, { status: 400 });
  const d = days[today()] ??= {}; d[id] = (d[id] || 0) + 1;
  for (const k in days) if (k < today(DAYS)) delete days[k];
  timer ??= setTimeout(async () => { timer = null; await mkdir(DIR, { recursive: true }).then(() => writeFile(FILE, JSON.stringify(days))).catch(() => {}); }, 3000);
  return new Response(null, { status: 204 });
}
