// 공공데이터포털 자료(관광공사 관광정보, 전국주차장, 환경공단 충전소).
// 인증키는 서버에만 두고, 하루 한도(관광·충전소 1,000회)를 넘지 않게 받아 둔 자료를 재사용합니다.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { hits } from './hot.js';
import { DAY, ymd, dash, petOf, meters, near, finder } from '../js/query.js';
import { fileURLToPath } from 'node:url';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.cache');
const TOUR = 'https://apis.data.go.kr/B551011/KorService2/', EV = 'https://apis.data.go.kr/B552584/EvCharger/';
const PARK = 'https://api.data.go.kr/openapi/tn_pubr_prkplce_info_api';
const LIMIT = 900;
const key = () => process.env.DATA_GO_KR_KEY?.trim();

/* ---------- 호출 ---------- */
const used = {}; let day = '';
async function call(url, params) {
  const d = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), op = url.split('/').pop();
  if (d !== day) { day = d; for (const k in used) delete used[k]; }
  if ((used[op] || 0) >= LIMIT) throw new Error(`limit ${op}`);
  used[op] = (used[op] || 0) + 1;
  const r = await fetch(`${url}?${new URLSearchParams({ ...params, serviceKey: key() })}`, { signal: AbortSignal.timeout(60000) });
  const text = await r.text();
  try { return JSON.parse(text); } catch { throw new Error(`${op} ${r.status}`); } // 원문에는 키가 섞일 수 있어 남기지 않음
}
async function pool(jobs, n = 6) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, async () => { while (i < jobs.length) { const j = i++; out[j] = await jobs[j](); } }));
  return out;
}
const list = x => [].concat(x?.items?.item || []);
const ev = async (op, p) => {
  const j = await call(EV + op, { pageNo: 1, numOfRows: 9999, dataType: 'JSON', ...p });
  if (j.resultCode !== '00') throw new Error(`${op} ${j.resultCode || '키 또는 한도 오류'}`);
  return j;
};
const tour = async (op, p) => {
  const j = await call(TOUR + op, { MobileOS: 'WEB', MobileApp: 'nadri', _type: 'json', ...p });
  if (j.response?.header?.resultCode !== '0000') throw new Error(`${op} ${j.response?.header?.resultCode}`);
  return j.response.body;
};
async function pages(get, size) { // 첫 장에서 전체 개수를 알아낸 뒤 나머지를 받음
  const first = await get(1), n = Math.ceil(first.totalCount / size);
  const rest = await pool(Array.from({ length: Math.max(0, n - 1) }, (_, i) => () => get(i + 2)), 4);
  return [first, ...rest].flatMap(list);
}

/* ---------- 받아 둔 자료: 메모리 → 파일 → 새로 받기 ---------- */
const mem = {}, busy = {};
const store = async (name, data) => { await mkdir(DIR, { recursive: true }); await writeFile(path.join(DIR, name + '.json'), JSON.stringify(data)); };
async function kept(name, ttl, make) {
  mem[name] ??= await readFile(path.join(DIR, name + '.json'), 'utf8').then(JSON.parse).catch(() => undefined);
  const old = mem[name];
  if (old && Date.now() - old.at < ttl) return old.data;
  busy[name] ??= make().then(async data => { mem[name] = { at: Date.now(), data }; await store(name, mem[name]).catch(() => {}); return data; })
    .finally(() => { delete busy[name]; });
  if (old) { busy[name].catch(e => console.error('자료 갱신 실패:', e.message)); return old.data; } // 갱신하는 동안에는 이전 자료 사용
  return busy[name];
}

/* ---------- 관광공사 분류 → 앱 분류 ---------- */
const KIDS = /^(VE0201|VE0202|VE0203|VE0204|VE0205|VE0303|VE0705|EX0301|EX0302|EX0303|EX0304|LS0110|NA0407)/;       // 아이가 주인공인 곳
const FAMILY = /^(VE0301|VE0304|VE0305|VE0701|VE0703|VE0706|VE0903|EX02|EX0702|NA0406|NA0209|LS0109)/;                // 가족이 함께 가기 좋은 곳
const SKIP = /^(FD04|AC0401|EV|C01|SH|HS0104|HS0105|HS0108|HS0109|HS02|HS03|HS04|EX05|EX06|LS0102|LS0104|LS0105|LS0106|LS0111|LS0112|LS0115|LS0117|LS0118|LS03|VE0103|VE0105|VE0106|VE0109|VE0501|VE0704|VE0806|VE0901|VE0902|VE0905|VE0906|VE11|VE1201|VE1202)/;
const IN = /^(VE07|VE0204|VE0903|VE0602|EX02)/, OUT = /^(NA(?!0301)|VE03|LS0110|EX0301|EX0302|EX0303)/;
const NAMES = { VE0201: '테마파크', VE0202: '워터파크', VE0203: '동물원', VE0204: '수족관', VE0205: '천문대', VE0301: '시민공원', VE0303: '어린이공원', VE0304: '근린공원', VE0305: '주제공원', VE0701: '박물관', VE0702: '기념관', VE0703: '전시관', VE0705: '과학관', VE0706: '미술관', VE0903: '도서관', EX0301: '체험마을', EX0302: '체험목장', EX0303: '체험농장', NA0406: '자연휴양림', NA0407: '수목원, 정원', NA0209: '해변', LS0110: '썰매장', LS0109: '스케이트장', FD0201: '중식', FD0202: '일식', FD0203: '양식', FD0301: '제과', FD0304: '분식', AC0101: '호텔', AC0102: '콘도', AC0301: '펜션', AC0302: '한옥', AC0501: '야영장', AC0502: '오토캠핑장', AC0504: '글램핑장' };
function kind(x) {
  const c = x.lclsSystm3 || '';
  if (SKIP.test(c)) return null;
  if (x.contenttypeid === '39') return /^FD05/.test(c) || /^FD0301/.test(c) ? 'cafe' : 'food';
  return x.contenttypeid === '32' ? 'stay' : 'play';
}
// 사진: Type1은 출처만 밝히면 되고, 그 밖(Type3)은 자르거나 글자를 얹을 수 없습니다(nd).
const photo = x => x.firstimage ? { img: x.firstimage.replace(/^http:/, 'https:'), ...(x.cpyrhtDivCd === 'Type1' ? {} : { nd: true }) } : {};
const places = () => kept('tour2', DAY, async () => {
  const size = 1000, one = (op, t) => pages(p => tour(op, { numOfRows: size, pageNo: p, arrange: 'C', ...(t ? { contentTypeId: t } : {}) }), size);
  const raw = [];
  for (const t of ['12', '14', '28', '32', '39']) raw.push(...await one('areaBasedList2', t));
  const free = new Set((await one('barrierFreeList2')).map(x => x.contentid));
  return raw.flatMap(x => {
    const cat = kind(x), lat = +x.mapy, lng = +x.mapx, c = x.lclsSystm3 || '';
    if (!cat || !(lat > 32 && lng > 123)) return [];
    return [{ id: x.contentid, name: x.title.trim(), cat, lat: +lat.toFixed(6), lng: +lng.toFixed(6), area: x.addr1, phone: (x.tel || '').match(/[\d][\d-]{6,}/)?.[0] || '',
      desc: NAMES[c.slice(0, 6)] || '', rank: KIDS.test(c) || /어린이|키즈|아이들|유아/.test(x.title) ? 2 : FAMILY.test(c) ? 1 : 0,
      indoor: IN.test(c) ? true : OUT.test(c) ? false : null, z: x.lDongRegnCd.startsWith('36') ? '36110' : `${x.lDongRegnCd}${x.lDongSignguCd}`, bf: free.has(x.contentid), ...photo(x) }];
  });
});
const festivals = () => kept('fest', DAY, async () => (await pages(p => tour('searchFestival2', { numOfRows: 1000, pageNo: p, arrange: 'C', eventStartDate: ymd(Date.now() - 120 * DAY) }), 1000)).flatMap(x => {
  const lat = +x.mapy, lng = +x.mapx;
  if (!(lat > 32 && lng > 123) || !/^EV01/.test(x.lclsSystm3) || /맥주|와인|막걸리|소주|칵테일|주류|마라톤/.test(x.title)) return [];
  return [{ id: x.contentid, name: x.title.trim(), cat: 'play', lat: +lat.toFixed(6), lng: +lng.toFixed(6), area: x.addr1, phone: (x.tel || '').match(/[\d][\d-]{6,}/)?.[0] || '', desc: '축제·행사', indoor: null, from: dash(x.eventstartdate), to: dash(x.eventenddate), ...photo(x) }];
}));
// 반려동물 동반 정보. 자료가 없는 곳은 '불가'가 아니라 '모름'입니다.
const pets = () => kept('pet', 7 * DAY, async () => Object.fromEntries((await pages(p => tour('detailPetTour2', { numOfRows: 1000, pageNo: p }), 1000)).flatMap(x => {
  const t = x.acmpyTypeCd || '', clean = s => (s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t || (/보조견|안내견/.test(x.acmpyPsblCpam) && !/견종|형견|반려|kg/i.test(x.acmpyPsblCpam))) return []; // 보조견만 받는 곳은 제외
  const pet = !/불가/.test(t), note = [...new Set([clean(x.acmpyPsblCpam), clean(x.acmpyNeedMtr), clean(x.etcAcmpyInfo)].filter(Boolean))].join('. ').slice(0, 200);
  return [[x.contentid, { pet, ...(pet ? { petType: /일부/.test(t) ? '일부 구역 가능' : /전/.test(t) ? '전 구역 가능' : '가능' } : {}), ...(note ? { petNote: note } : {}) }]];
})));
const petMap = () => pets().catch(() => ({}));
const parks = () => kept('park', 7 * DAY, async () => {
  const seen = new Set(), num = s => +String(s).replace(/,/g, '') || 0;
  return (await pages(async p => {
    const j = await call(PARK, { pageNo: p, numOfRows: 1000, type: 'json' });
    const b = j.body || j.response?.body; if (!b) throw new Error('park'); return b;
  }, 1000)).flatMap(x => {
    const lat = +x.latitude, lng = +x.longitude, id = `${x.insttCode}-${x.prkplceNo}`;
    if (!(lat > 32 && lat < 40 && lng > 123 && lng < 133) || seen.has(id)) return [];
    seen.add(id);
    return [{ id, name: /주차|파킹/.test(x.prkplceNm) ? x.prkplceNm : `${x.prkplceNm} 주차장`, cat: 'parking', lat, lng, area: x.rdnmadr || x.lnmadr, phone: x.phoneNumber,
      open: x.prkplceSe === '공영', street: x.prkplceType === '노상', free: x.parkingchrgeInfo === '무료', fee: x.parkingchrgeInfo !== '무료',
      price: num(x.basicCharge) && num(x.basicTime) ? `${num(x.basicTime)}분 ${num(x.basicCharge).toLocaleString('ko-KR')}원` : '', capacity: num(x.prkcmprt) || null }];
  });
});

/* ---------- 영유아 편의정보(장소마다 따로 조회) ---------- */
let facts, dirty;
async function addFacts(items) {
  facts ??= await readFile(path.join(DIR, 'facts.json'), 'utf8').then(JSON.parse).catch(() => ({}));
  const need = items.filter(p => p.bf && !(Date.now() - facts[p.id]?.at < 30 * DAY)).slice(0, 30);
  await pool(need.map(p => async () => {
    try {
      const x = list(await tour('barrierFreeDetail2', { contentId: p.id }))[0] || {};
      // '1'만 있음으로 봅니다. '0'은 없음인지 미등록인지 구분되지 않아 '모름'으로 둡니다.
      const on = k => x[k] === '1' || null;
      facts[p.id] = { at: Date.now(), parking: on('parking'), nursing: on('lactationRoom'), chair: on('babySpareChair'), rent: on('stroller'), lift: on('elevator'),
        parkNote: x.parkingLocation || '', kidsNote: x.infantsFamilyEtcInfo || '' };
      dirty = true;
    } catch { /* 한도 초과나 일시 오류: 정보 없이 보여 줌 */ }
  }), 8);
  if (dirty) { dirty = false; await store('facts', facts).catch(() => {}); }
  const pm = await petMap();
  return items.map(({ bf, z, rank, ...p }) => { const { at, ...f } = facts[p.id] || {}; return { ...p, ...f, ...petOf(pm, p), kids: rank === 2, id: `tour-${p.id}` }; });
}

/* ---------- 충전소 ---------- */
const zones = new Map();
const live = new Map(); // 충전기별 최신 상태
async function zone(code) {
  const z = zones.get(code) || {};
  if (z.at && Date.now() - z.at < 10 * 6e4) return z.list;
  z.job ??= (async () => {
    const get = c => pages(async p => { const j = await ev('getChargerInfo', { pageNo: p, zscode: c }); return { ...j, totalCount: +j.totalCount || 0 }; }, 9999);
    let rows = await get(z.code || code);
    if (!rows.length && !z.code && !code.endsWith('0')) { z.code = code.slice(0, 4) + '0'; rows = await get(z.code); } // 수원·성남처럼 구가 있는 시는 시 단위로 등록됨
    z.list = rows.filter(x => x.delYn !== 'Y'); z.at = Date.now(); return z.list;
  })().finally(() => { z.job = null; });
  zones.set(code, z);
  try { return await z.job; } catch (e) { if (z.list) return z.list; throw e; }
}
const statusAt = new Map();
async function freshen(code) { // 최근 10분 안에 바뀐 상태를 덧씌움
  if (Date.now() - (statusAt.get(code) || 0) < 3 * 6e4) return;
  statusAt.set(code, Date.now());
  try { for (const s of list(await ev('getChargerStatus', { period: 10, zscode: code }))) live.set(s.statId + s.chgerId, s); } catch { /* 기본 상태 사용 */ }
}
const title = s => { s = s.replace(/_/g, ' ').trim(); return /충전/.test(s) ? s : `${s} 충전소`; };
const CLOSED = /외부인|거주자|입주민|등록\s?차량|직원|임직원|관계자/;
async function chargers(at, r) {
  const codes = [];
  for (const p of near(await places(), at, Math.max(r, 3000))) if (/^\d{5}$/.test(p.z) && !codes.includes(p.z) && codes.push(p.z) === 4) break;
  const rows = (await Promise.all(codes.map(zone))).flat();
  await Promise.all([...new Set(codes.map(c => zones.get(c)?.code || c))].map(freshen));
  const spots = [], seen = new Set();
  for (const x of rows) {
    const id = x.statId + x.chgerId, lat = +x.lat, lng = +x.lng;
    if (seen.has(id) || !(lat > 32) || meters(at, { lat, lng }) > r) continue;
    seen.add(id);
    if (x.kind === 'H0' || (x.limitYn === 'Y' && CLOSED.test(x.limitDetail + x.note))) continue; // 아파트, 외부인 이용 불가
    let s = spots.find(o => meters(o, { lat, lng }) < 25);
    if (!s) spots.push(s = { id: `ev-${x.statId}`, name: title(x.statNm), cat: 'ev', lat, lng, area: x.addr, phone: (x.busiCall || '').replace(/^02-(1\d{3}-)/, '$1'), desc: x.busiNm, hours: x.useTime, limit: false, freePark: false, nacs: false, fast: [0, 0], slow: [0, 0] });
    const n = live.get(id), stat = n && n.statUpdDt > x.statUpdDt ? n.stat : x.stat, g = +x.output >= 40 ? s.fast : s.slow;
    g[1]++; if (stat === '2') g[0]++;
    s.limit ||= x.limitYn === 'Y'; s.freePark ||= x.parkingFree === 'Y'; s.nacs ||= ['09', '10'].includes(x.chgerType);
  }
  return spots;
}

/* ---------- 조회 ---------- */
const pick = finder({ places, parks, festivals, petMap, addFacts, hits, chargers });
export const find = async q => key() ? pick(q) : { status: 'nokey', places: [] };
export const knows = async id => (await places()).some(p => 'tour-' + p.id === id);
export async function GET(request) {
  const q = Object.fromEntries(new URL(request.url).searchParams);
  let out;
  try { out = await find({ ...q, lat: +q.lat, lng: +q.lng }); } catch (e) { console.error('공공데이터 조회 실패:', e.message); out = { status: 'error', places: [] }; }
  return Response.json(out, { status: out.status === 'bad' ? 400 : 200, headers: { 'Cache-Control': out.status === 'ok' ? `public, max-age=${q.cat === 'ev' || q.mode === 'home' ? 60 : 600}` : 'no-store' } });
}
export const warm = () => key() && Promise.all([places(), parks(), festivals().catch(() => {}), petMap()]).then(([a, b]) => console.log(`공공데이터 준비됨: 장소 ${a.length}, 주차장 ${b.length}`)).catch(e => console.error('공공데이터 준비 실패:', e.message));
// GitHub Pages용 자료 묶음(build.mjs). 편의정보는 하루 한도가 있어 아이 시설과 숙소부터 조금씩 채웁니다.
export async function snapshot(more) {
  const get = async () => { const r = await Promise.all([places(), parks(), festivals(), pets()]); await Promise.all(Object.values(busy)); return r; };
  await get(); const [all, park, fest, pet] = await get();
  await addFacts([]);
  const todo = all.filter(p => p.bf && !facts[p.id]).sort((a, b) => (b.rank === 2) - (a.rank === 2) || (b.cat === 'stay') - (a.cat === 'stay') || b.rank - a.rank).slice(0, more);
  for (let i = 0; i < todo.length; i += 5) { await addFacts(todo.slice(i, i + 5)); await new Promise(r => setTimeout(r, 700)); } // 초당 호출 제한
  return { all, park, fest, pet, facts };
}
