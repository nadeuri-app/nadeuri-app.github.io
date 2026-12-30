// 장소 공급원. 카카오 키가 있으면 실시간 검색을, 없으면 내장 데이터를 씁니다.
import { CONFIG } from './config.js';
import { VENUES } from '../data/venues.js';
import { NEARBY } from '../data/nearby.js';
import { state, save } from './store.js';
import { dist } from './geo.js';

export const CATS = {
  play: { name: '놀 곳', codes: ['CT1', 'AT4'], stay: 100 },
  food: { name: '밥', codes: ['FD6'], stay: 60 },
  cafe: { name: '카페', codes: ['CE7'], stay: 40 },
  stay: { name: '숙소', codes: ['AD5'], stay: 0 },
  parking: { name: '주차장', codes: ['PK6'], stay: 0 },
  ev: { name: '전기차 충전', codes: [], stay: 30 },
  fuel: { name: '주유소', codes: ['OL7'], stay: 10 },
  spot: { name: '장소', codes: [], stay: 30 }, // 지도에서 직접 누른 곳
};
const blank = { ages: null, indoor: null, chair: null, parking: null, crowd: null, space: null, nursing: null, stroller: null, pet: null, checked: null };
const known = new Map();
const remember = p => { known.set(p.id, p); return p; };
VENUES.forEach(remember);
NEARBY.forEach(p => remember({ ...blank, ...p, source: 'osm', stay: CATS[p.cat].stay }));

/* 저장: 카카오 응답(이름·주소·좌표)은 기기에 남길 수 없습니다. 장소 ID와 '다시 찾는 방법'만 저장하고
   앱을 열 때 실시간으로 다시 검색해 화면에만 보여 줍니다. 근거: https://devtalk.kakao.com/t/152983 */
export function pack(p) {
  if (p.source === 'kakao') return { id: p.id, source: 'kakao', cat: p.cat, seek: p.seek || null };
  const { d, reported, ...rest } = p; return rest;
}
const stored = () => [...Object.values(state.saved).map(s => s.place), ...state.course.stops, state.heading].filter(Boolean);
if (typeof state.heading === 'string') state.heading = null;
Object.values(state.saved).forEach(s => { if (s.place) s.place = pack(s.place); });
state.course.stops = state.course.stops.map(s => ({ ...pack(s), stayMin: s.stayMin }));
stored().forEach(p => { if (p.source !== 'kakao' && !known.has(p.id)) remember({ ...blank, ...p }); });
save();
export const kakaoLink = id => `https://place.map.kakao.com/${id.replace('kakao-', '')}`;
async function reseek(seek) {
  let at = seek.at;
  if (at.id) { if (!known.has(at.id)) await reseek(at.seek); at = known.get(at.id); if (!at) return; }
  await kakaoSearch(seek.kind, seek.term, at, seek.radius, seek.cat, seek.pages);
}
export let hydrated = false;
export async function hydrate() { // 저장한 카카오 장소를 다시 찾음. 연결 실패면 예외
  const jobs = new Map();
  for (const p of stored()) if (p.source === 'kakao' && !known.has(p.id) && p.seek) jobs.set(JSON.stringify(p.seek), p.seek);
  if (jobs.size && kakaoReady) { await loadKakao(); for (const s of jobs.values()) await reseek(s); }
  hydrated = true;
}
export function addMapPlace(f) {
  return remember({ ...blank, id: `map-${f.lat},${f.lng}`, name: f.name || '지도에서 고른 위치', cat: f.cat, lat: f.lat, lng: f.lng, source: 'osm', stay: CATS[f.cat].stay });
}

export const getPlace = id => {
  const p = known.get(id);
  return p && { ...p, ...(state.reports[id] || {}), reported: !!state.reports[id] };
};
const all = () => [...known.keys()].map(getPlace);

let kakaoLoad;
export const kakaoReady = !!CONFIG.KAKAO_JS_KEY;
export function loadKakao() {
  return kakaoLoad ??= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(CONFIG.KAKAO_JS_KEY)}&libraries=services&autoload=false`;
    s.onload = () => window.kakao.maps.load(() => ok(window.kakao));
    s.onerror = () => { kakaoLoad = null; no(new Error('카카오 지도를 불러오지 못했어요')); };
    document.head.append(s);
  });
}
// 이름만 보면 '놀이터'라는 유흥주점도 섞이므로 카카오 분류로 거릅니다.
const BLOCK = /유흥|술집|성인|여관|모텔|무인텔|도로시설|ATM|휴대폰|반려견놀이터/;
const KIDS = /유아 > 놀이시설|놀이교육/;
const PLAY = /유아 > 놀이시설|놀이교육|문화시설|^여행 >|테마파크|동물원|식물원|수영장|눈썰매|스케이트/;
function classify(d) {
  const name = d.category_name || '';
  if (BLOCK.test(name) || /주차대행|발렛/.test(d.place_name)) return null;
  if (/전기차 충전소/.test(name)) return 'ev';
  if (/주유,가스/.test(name)) return 'fuel';
  if (KIDS.test(name)) return 'play';
  return { FD6: 'food', CE7: 'cafe', AD5: 'stay', PK6: 'parking' }[d.category_group_code] || (PLAY.test(name) ? 'play' : null);
}
// 이름이나 분류에 분명히 적힌 곳만 반려동물 가능으로 봄 (애견호텔은 사람이 묵는 곳이 아니라 제외)
const PET = /애견\s?(동반|펜션|캠핑|글램핑|풀빌라|카페)|반려견|반려동물|펫\s?(펜션|프렌들리|캠핑)/;
const PET_ASK = { stay: ['애견펜션', '애견동반숙소'], food: ['애견동반식당'], cafe: ['애견카페', '애견동반카페'], play: ['애견동반'] };
const squash = s => s.replace(/\s/g, '');
const twin = p => VENUES.find(v => squash(v.name) === squash(p.name) && dist(v, p) < 1000);
function fromKakao(d, want, seek) {
  const c = classify(d);
  if (!c || (want && c !== want)) return null;
  const same = twin({ name: d.place_name, lat: +d.y, lng: +d.x });
  if (same) return same;
  return remember({ ...blank, seek: known.get('kakao-' + d.id)?.seek || seek, kids: KIDS.test(d.category_name) || /어린이|키즈/.test(d.place_name), indoor: /키즈카페/.test(d.category_name) ? true : null, pet: PET.test(`${d.place_name} ${d.category_name}`) || null,
    ...(c === 'ev' ? { tesla: /테슬라/.test(d.category_name), supercharger: /[수슈]퍼차저/.test(d.place_name), combo: /콤보/.test(d.place_name) } : {}),
    ...(c === 'fuel' ? { lpg: /LPG/.test(d.category_name) } : {}), id: 'kakao-' + d.id, name: c === 'ev' ? d.place_name.replace(/\s*\(테슬라전용\)/, '').replace(/\s*전기차충전소$/, '').replaceAll('수퍼차저', '슈퍼차저') + (/테슬라/.test(d.category_name) ? '' : ' 충전소') : d.place_name, cat: c, lat: +d.y, lng: +d.x,
    area: d.road_address_name || d.address_name, desc: d.category_name.split('>').pop().trim(), url: d.place_url, phone: d.phone, source: 'kakao', stay: CATS[c].stay });
}
async function kakaoSearch(kind, term, at, radius, cat, pages = 1) {
  const k = await loadKakao(), svc = new k.maps.services.Places();
  const seek = { kind, term, radius, cat, pages, at: at.source === 'kakao' ? { id: at.id, seek: at.seek } : { lat: at.lat, lng: at.lng } };
  return new Promise((ok, no) => {
    const got = []; let page = 1;
    const done = (data, status, pg) => {
      if (status === k.maps.services.Status.OK) {
        got.push(...data.map(d => fromKakao(d, cat, seek)).filter(Boolean));
        page++ < pages && pg?.hasNextPage ? pg.nextPage() : ok(got);
      } else if (status === k.maps.services.Status.ZERO_RESULT || got.length) ok(got);
      else no(new Error('장소 검색에 실패했어요'));
    };
    const opt = { location: new k.maps.LatLng(at.lat, at.lng), radius: Math.min(radius, 20000), sort: k.maps.services.SortBy.DISTANCE };
    kind === 'cat' ? svc.categorySearch(term, done, opt) : svc.keywordSearch(term, done, radius ? opt : { ...opt, radius: undefined, sort: undefined });
  });
}

/* 공공데이터(관광공사, 전국주차장, 환경공단). 재사용이 허용되어 저장하거나 모든 길안내 앱에 넘길 수 있습니다. */
const chargers = new Map(); // 빈자리는 계속 바뀌므로 저장 기록에 넣지 않음
export const liveOf = id => chargers.get(id);
const FACTS = ['parking', 'nursing', 'chair', 'rent', 'parkNote', 'kidsNote', 'phone', 'pet', 'petType', 'petNote'];
function fromPublic(p) {
  const { fast, slow, ...rest } = p;
  if (fast) chargers.set(p.id, { fast, slow });
  const own = p.cat === 'play' && twin(p);
  if (own) { // 내장된 곳은 최신 편의정보만 덧씌움
    const real = { ...own, tour: p.id };
    FACTS.forEach(k => { real[k] = p[k] ?? own[k]; });
    return remember(real);
  }
  return remember({ ...blank, ...rest, source: 'public', stay: CATS[p.cat].stay });
}
async function ask(params, at) { // 내 위치는 약 1km 칸으로 줄여 보냄. 실패하면 null
  try {
    const q = new URLSearchParams({ lat: at.lat.toFixed(2), lng: at.lng.toFixed(2), ...params });
    const r = CONFIG.SERVER ? await (await fetch(`/api/public?${q}`)).json() : await (await import('./open.js')).find({ ...Object.fromEntries(q), lat: +q.get('lat'), lng: +q.get('lng') });
    return r.status === 'ok' ? r : null;
  } catch { return null; }
}
const pub = async (params, at) => (await ask(params, at))?.places.map(fromPublic) || null;
export async function homeFeed(at) { // 메인 탭: 축제, 인기 장소·숙소, 상품별 조회 수
  const r = await ask({ mode: 'home' }, at); if (!r) return null;
  const own = l => l.map(p => { const { hot, ...rest } = p; return { ...getPlace(fromPublic(rest).id), img: p.img, nd: p.nd, hot, d: dist(at, p) }; });
  return { festivals: own(r.festivals), places: own(r.places), stays: own(r.stays), items: r.items };
}
const counted = new Set();
export function countOpen(id) { // 실시간 인기 집계. 한 번 켠 동안 같은 곳은 한 번만 셈
  if (!CONFIG.SERVER || counted.has(id) || !/^(tour-\d+|[bmf]\d+)$/.test(id)) return;
  counted.add(id); fetch(`/api/hot?id=${id}`, { method: 'POST', keepalive: true }).catch(() => {});
}
// 같은 곳이 두 자료에 있으면 저장과 길안내가 자유로운 공공데이터 쪽을 남김
const merge = (open, kakao) => uniq([...open, ...kakao.filter(k => !open.some(o => o.id === k.id || dist(o, k) < (k.cat === 'parking' ? 40 : squash(o.name) === squash(k.name) ? 400 : 0)))]);
const quiet = job => job.catch(() => []);
const uniq = list => [...new Map(list.map(p => [p.id, p])).keys()].map(getPlace);
const near = (list, at) => list.map(p => ({ ...p, d: dist(at, p) })).sort((a, b) => a.d - b.d);

/* 충전소·주유소 */
const prices = new Map(); // 가격은 계속 바뀌므로 저장 기록에 넣지 않고 따로 둡니다.
export const priceOf = id => prices.get(id);
export let fuelStatus = 'nokey', fuelAt = 0;
async function attachPrices(list, at) {
  let r;
  if (!CONFIG.SERVER) return; // 가격은 서버가 있어야 받을 수 있음
  try { // 내 위치를 그대로 보내지 않고 약 1km 칸으로 줄여 보냄
    r = await (await fetch(`/api/fuel?lat=${at.lat.toFixed(2)}&lng=${at.lng.toFixed(2)}`)).json();
  } catch { r = { status: 'error', stations: [] }; }
  fuelStatus = r.status; fuelAt = r.at || 0;
  for (const p of list) {
    let best = null, bd = 120;
    for (const s of r.stations) { const d = dist(p, s); if (d < bd && !!(s.gas || s.diesel) !== p.lpg) { best = s; bd = d; } }
    if (best) prices.set(p.id, { gas: best.gas, diesel: best.diesel, lpg: best.lpg }); else prices.delete(p.id);
  }
}
function mergeSpots(list) { // 같은 건물에 여러 사업자가 등록된 충전소를 하나로
  const out = [];
  for (const p of list) {
    const same = out.find(o => !!o.tesla === !!p.tesla && dist(o, p) < 15);
    if (same) same.more = (same.more || 0) + 1; else out.push({ ...p });
  }
  return out;
}
async function station(at, cat, radius, evKind) {
  if (cat === 'ev' && evKind !== 'tesla') {
    const open = await pub({ cat: 'ev', r: Math.min(radius, 5000) + 800 }, at);
    if (open?.length) return near(uniq(open), at);
  }
  if (!kakaoReady) return [];
  if (cat === 'ev') {
    const tesla = evKind === 'tesla';
    const find = r => kakaoSearch('key', tesla ? '테슬라 수퍼차저' : '전기차충전소', at, r, 'ev', 3);
    let list = await find(radius);
    if (list.length < 3 && radius < 20000) list = await find(20000);
    if (tesla) list = list.filter(p => p.tesla);
    return mergeSpots(near(uniq(list), at));
  }
  const list = uniq(await kakaoSearch('cat', 'OL7', at, radius, 'fuel', 3));
  await attachPrices(list, at);
  return near(list, at);
}
export async function nearby(at, cat, radius = 1500) {
  if (cat === 'ev' || cat === 'fuel') return (await station(at, cat, Math.max(radius, 3000), state.ev)).filter(p => p.id !== at.id);
  const open = await pub({ cat, r: radius + 800 }, at);
  let list = all().filter(p => p.cat === cat && p.source !== 'kakao' && p.cat !== 'spot');
  if (kakaoReady) {
    const own = cat === 'play' ? list : [], ask = Promise.all(CATS[cat].codes.map(c => kakaoSearch('cat', c, at, radius, cat)));
    const res = await (open ? quiet(ask) : ask);
    list = merge(uniq([...own, ...(open || [])]), res.flat());
  }
  return near(list, at).filter(p => p.d <= radius && p.id !== at.id);
}
export async function browse(at, cat, pet = false) {
  if (pet && PET_ASK[cat]) { // 반려동물 필터: 넓은 범위에서 함께 갈 수 있는 곳을 찾음
    const open = await pub({ cat, r: { stay: 80000, play: 40000 }[cat] || 30000, pet: 1 }, at);
    const ask = Promise.all(kakaoReady ? PET_ASK[cat].map(q => kakaoSearch('key', q, at, 20000, cat)) : []), res = await (open ? quiet(ask) : ask);
    return near(merge(uniq(open || []), res.flat()), at);
  }
  const open = ['ev', 'fuel'].includes(cat) ? null : await pub({ cat, r: cat === 'play' ? 20000 : 5000, mode: 'browse' }, at);
  if (cat === 'ev' || cat === 'fuel') return station(at, cat, cat === 'ev' && state.ev === 'tesla' ? 20000 : 5000, state.ev);
  if (kakaoReady) {
    const own = cat === 'play' ? VENUES.filter(v => dist(v, at) < 60000) : [];
    const ask = cat === 'play'
      ? Promise.all(['키즈카페', '어린이박물관', '놀이터'].map(q => kakaoSearch('key', q, at, 20000, 'play')))
      : Promise.all(CATS[cat].codes.map(c => kakaoSearch('cat', c, at, 5000, cat)));
    const res = await (open ? quiet(ask) : ask);
    const got = near(merge(uniq([...own, ...(open || [])]), res.flat()), at), kid = p => !!(p.kids || own.some(v => v.id === p.id));
    return cat === 'play' ? got.sort((a, b) => kid(b) - kid(a)) : got; // 아이 시설을 먼저, 그 안에서는 가까운 순
  }
  return near(all().filter(p => p.cat === cat), at).slice(0, 40);
}
// 통합 검색. 서버가 오타를 고친 말(text)로 카카오도 함께 찾습니다.
export async function search(q, at, exact = false) {
  const got = await ask({ q, ...(exact ? { exact: 1 } : {}) }, at), key = squash(q).toLowerCase();
  const kakao = async t => kakaoReady ? quiet(kakaoSearch('key', t, at, 0)) : [];
  if (got?.fixed) { // 실제로 있는 이름이면 고치지 않음
    const real = (await kakao(q)).filter(p => squash(p.name).toLowerCase().includes(key));
    if (real.length) return { text: q, fixed: false, items: [], places: uniq(real).map(p => ({ ...p, d: dist(at, p) })) };
  }
  const text = got?.text || q, more = await kakao(text);
  if (!got && !more.length && !kakaoReady) return { text, fixed: false, items: [], places: near(all().filter(p => squash(p.name + (p.area || '')).toLowerCase().includes(key)), at).slice(0, 40) };
  const extra = got?.only === 'item' ? [] : more.filter(p => (!got?.only || p.cat === got.only) && (p.cat !== 'ev' || /충전|차저|테슬라/.test(text)));
  return { text, fixed: !!got?.fixed, items: got?.items || [], failed: !got && !more.length, places: merge(uniq((got?.places || []).map(fromPublic)), extra).map(p => ({ ...p, d: dist(at, p) })) };
}
