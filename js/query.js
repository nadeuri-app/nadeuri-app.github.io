// 받아 둔 공공데이터에서 고르는 규칙. 서버(api/public.js)와 GitHub Pages(js/open.js)가 함께 씁니다.
import { search } from './search.js';
export const DAY = 864e5;
export const ymd = t => new Date(t + 9 * 36e5).toISOString().slice(0, 10).replaceAll('-', '');
export const dash = s => s.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3');
export const PETNAME = /애견\s?(동반|펜션|캠핑|글램핑|풀빌라|카페)|반려견|반려동물|펫\s?(펜션|프렌들리|캠핑)/;
export const petOf = (m, p) => m[p.id] || (PETNAME.test(p.name) ? { pet: true } : {});
export const R = Math.PI / 180;
export function meters(a, b) {
  const h = Math.sin((b.lat - a.lat) * R / 2) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin((b.lng - a.lng) * R / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}
export const near = (all, at, r) => all.map(p => ({ p, d: meters(at, p) })).filter(x => x.d <= r).sort((a, b) => a.d - b.d).map(x => x.p);
const squash = s => s.replace(/\s/g, '').toLowerCase();
export const finder = src => {
async function home(at) {
  const today = dash(ymd(Date.now())), soon = dash(ymd(Date.now() + 21 * DAY)), n = src.hits();
  const all = await src.places(), hot = p => n['tour-' + p.id] || 0;
  // 많이 열어 본 순서. 기록이 없는 자리는 사진이 있는 아이 시설·편의정보가 등록된 숙소를 가까운 순으로 채움
  const top = async (cat, r, good) => {
    const got = near(all.filter(p => p.cat === cat && p.img && (hot(p) || good(p))), at, r).sort((a, b) => hot(b) - hot(a)).slice(0, 10);
    const seen = Object.fromEntries(got.map(p => ['tour-' + p.id, hot(p)]));
    return (await src.addFacts(got)).map(p => ({ ...p, hot: seen[p.id] }));
  };
  const fest = src.festivals().then(l => near(l.filter(p => p.img && p.to >= today && p.from <= soon), at, 1e6)
    .sort((a, b) => (meters(at, a) > 8e4) - (meters(at, b) > 8e4) || (a.from > today) - (b.from > today)).slice(0, 8)).then(src.addFacts).catch(() => []);
  const [f, p, s] = await Promise.all([fest, top('play', 40000, x => x.rank === 2), top('stay', 80000, x => x.bf)]);
  return { status: 'ok', festivals: f, places: p, stays: s, items: Object.fromEntries(Object.entries(n).filter(([k]) => !k.startsWith('tour-'))) };
}
async function find({ lat, lng, cat, r, mode, q, exact, pet }) {
  const at = { lat, lng };
  if (!(lat > 32 && lat < 40 && lng > 123 && lng < 133)) return { status: 'bad', places: [] };
  if (mode === 'home') return home(at);
  if (q) {
    const pm = await src.petMap(), s = search(q, await src.places(), !!exact, p => petOf(pm, p).pet), full = squash(q);
    const order = near(s.list, at, s.near ? 8e4 : 1e7).sort((a, b) => (squash(b.name) === full) - (squash(a.name) === full) || b.rank - a.rank || b.bf - a.bf);
    const got = ['stay', 'play', 'food', 'cafe'].flatMap(c => order.filter(p => p.cat === c).slice(0, 10));
    return { status: 'ok', text: s.fixed ? s.text : q, fixed: !!s.fixed, items: s.items || [], only: s.cat || '', places: await src.addFacts(got) };
  }
  r = Math.min(Math.max(+r || 1500, 300), 80000);
  if (cat === 'ev') return !src.chargers ? { status: 'none', places: [] } : { status: 'ok', places: near(await src.chargers(at, Math.min(r, 5000)), at, r).slice(0, 60) };
  if (cat === 'parking') return { status: 'ok', places: near(await src.parks(), at, r).slice(0, 60).map(p => ({ ...p, id: `park-${p.id}` })) };
  const pm = pet ? await src.petMap() : null;
  let got = near((await src.places()).filter(p => p.cat === cat && (!pm || petOf(pm, p).pet)), at, r);
  if (pm) return { status: 'ok', places: await src.addFacts(got.slice(0, 50)) }; // 반려동물 필터: 함께 갈 수 있는 곳만 가까운 순
  if (cat === 'play' && mode === 'browse') { // 둘러보기에서는 아이 시설을 먼저, 모자라면 가족이 갈 만한 곳
    const kids = got.filter(p => p.rank === 2).slice(0, 30);
    got = [...kids, ...got.filter(p => p.rank === 1).slice(0, 50 - kids.length)];
  }
  return { status: 'ok', places: await src.addFacts(got.slice(0, 50)) };
}
  return find;
};
