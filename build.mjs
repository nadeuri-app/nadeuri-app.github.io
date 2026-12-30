// GitHub Pages에 올릴 공공데이터 묶음(open/)을 만듭니다. 실행: node build.mjs [편의정보를 더 받을 곳 수]
import { writeFile, mkdir } from 'node:fs/promises';
try { process.loadEnvFile(new URL('.env', import.meta.url)); } catch { /* 받아 둔 자료만 사용 */ }
const { snapshot } = await import('./api/public.js');
const d = await snapshot(+(process.argv[2] ?? 400));
const has = v => v !== null && v !== undefined && v !== '';
const cols = (rows, keys) => Object.fromEntries(keys.map(k => [k, rows.map(r => has(r[k]) ? r[k] : 0)])); // 0은 빈 값
const facts = Object.fromEntries(Object.entries(d.facts).map(([id, { at, ...f }]) => [id, Object.fromEntries(Object.entries(f).filter(([, v]) => has(v)))]).filter(([, f]) => Object.keys(f).length));
const at = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
await mkdir(new URL('open/', import.meta.url), { recursive: true });
const put = (name, data) => writeFile(new URL(`open/${name}.json`, import.meta.url), JSON.stringify(data));
const n = v => v === true ? 1 : v === false ? 2 : 0; // 있음 1, 없음 2, 모름 0
await put('tour', { at, facts, pet: d.pet, fest: d.fest, cols: cols(d.all.map(p => ({ ...p, indoor: n(p.indoor), bf: +p.bf, nd: +!!p.nd, img: p.img?.replace('https://tong.visitkorea.or.kr/cms/resource/', '~') })), ['id', 'name', 'cat', 'lat', 'lng', 'area', 'phone', 'desc', 'rank', 'indoor', 'bf', 'img', 'nd']) });
await put('park', { at, cols: cols(d.park.map(p => ({ ...p, open: +p.open, street: +p.street, free: +p.free })), ['id', 'name', 'lat', 'lng', 'area', 'phone', 'open', 'street', 'free', 'price', 'capacity']) });
console.log(`장소 ${d.all.length}, 주차장 ${d.park.length}, 편의정보 ${Object.keys(d.facts).length}, 축제 ${d.fest.length}`);
