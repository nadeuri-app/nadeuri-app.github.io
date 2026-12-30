// 서버가 없는 곳(GitHub Pages)에서 open/ 자료 묶음으로 같은 조회를 합니다. 묶음은 build.mjs로 만듭니다.
import { finder, petOf } from './query.js';
const jobs = {};
const load = name => jobs[name] ??= fetch(new URL(`../open/${name}.json`, import.meta.url)).then(r => { if (!r.ok) throw new Error(name); return r.json(); }).catch(e => { delete jobs[name]; throw e; });
const rows = (c, fix) => c.id.map((_, i) => { const o = {}; for (const k in c) o[k] = c[k][i]; return fix(o); });
let all, lots;
const flag = v => v === 1 ? true : v === 2 ? false : null, text = v => v || '';
const places = async () => { const d = await load('tour'); return all ??= rows(d.cols, ({ img, nd, ...p }) => ({ ...p, area: text(p.area), phone: text(p.phone), desc: text(p.desc), indoor: flag(p.indoor), bf: !!p.bf,
  ...(img ? { img: img.replace('~', 'https://tong.visitkorea.or.kr/cms/resource/') } : {}), ...(nd ? { nd: true } : {}) })); };
const parks = async () => { const d = await load('park'); return lots ??= rows(d.cols, p => ({ ...p, cat: 'parking', area: text(p.area), phone: text(p.phone), price: text(p.price), open: !!p.open, street: !!p.street, free: !!p.free, fee: !p.free, capacity: p.capacity || null })); };
const addFacts = async items => { const d = await load('tour'); return items.map(({ bf, rank, ...p }) => ({ ...p, ...d.facts[p.id], ...petOf(d.pet, p), kids: rank === 2, id: `tour-${p.id}` })); };
export const find = finder({ places, parks, festivals: async () => (await load('tour')).fest, petMap: async () => (await load('tour')).pet, addFacts, hits: () => ({}), chargers: null });
