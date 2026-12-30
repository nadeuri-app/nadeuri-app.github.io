// 통합 검색. 지역 + 분류 + 이름을 알아듣고, 못 알아들으면 자모 단위로 가장 비슷한 단어로 고칩니다.
import { PRODUCTS } from '../data/products.js';
const squash = s => s.replace(/[\s·,.'"()[\]{}&_-]/g, '').toLowerCase();
const w = (cat, words, re) => words.split(' ').map(x => [x, { cat, re }]);
const WORDS = new Map([
  ...w('stay', '숙소 숙박 숙박업소 잠잘곳'), ...w('stay', '호텔', /호텔/), ...w('stay', '펜션 키즈펜션', /펜션/), ...w('stay', '풀빌라 키즈풀빌라', /풀빌라/), ...w('stay', '리조트 콘도', /리조트|콘도/),
  ...w('stay', '캠핑장 야영장 캠핑 오토캠핑장', /캠핑|야영/), ...w('stay', '글램핑 글램핑장', /글램핑/), ...w('stay', '한옥 한옥숙소', /한옥/),
  ...w('food', '음식 음식점 맛집 밥집 식당 밥 외식'), ...w('food', '중식 중국집', /중식|반점|짜장/), ...w('food', '일식 초밥', /일식|스시|초밥/), ...w('food', '양식 파스타', /양식|파스타/), ...w('food', '분식 떡볶이', /분식|떡볶이|김밥/), ...w('food', '고기집 갈비', /갈비|고기|한우|삼겹/), ...w('food', '칼국수', /칼국수/), ...w('food', '해물 횟집', /해물|횟집|활어|수산/),
  ...w('cafe', '카페 커피 커피숍'), ...w('cafe', '빵집 베이커리 제과점', /제과|베이커리|빵/),
  ...w('play', '놀곳 놀거리 가볼곳 가볼만한곳 관광지 아이와갈곳 여행 명소'), ...w('play', '키즈카페 놀이방', /키즈|놀이/), ...w('play', '박물관', /박물관/), ...w('play', '어린이박물관', /어린이박물관/), ...w('play', '미술관', /미술관/), ...w('play', '과학관', /과학관/), ...w('play', '동물원', /동물|주주|주토피아/), ...w('play', '아쿠아리움 수족관', /아쿠아|수족관/), ...w('play', '수목원 식물원', /수목원|식물원/),
  ...w('play', '눈썰매 눈썰매장 썰매장', /썰매/), ...w('play', '스케이트 스케이트장 아이스링크', /스케이트|아이스링크|빙상/), ...w('play', '물놀이 물놀이장 워터파크', /워터|물놀이/), ...w('play', '온천', /온천/), ...w('play', '목장', /목장/), ...w('play', '체험농장 농장체험', /농장|농원/), ...w('play', '놀이공원 테마파크', /테마파크|랜드|월드/), ...w('play', '도서관', /도서관/), ...w('play', '공원 놀이터', /공원|놀이터/), ...w('play', '계곡', /계곡/), ...w('play', '해변 해수욕장 바다', /해변|해수욕장/), ...w('play', '휴양림', /휴양림/), ...w('play', '체험마을', /체험마을|체험휴양마을/),
  ...w('item', '꿀템 육아꿀템 육아템 육아용품 아기용품 용품', /./),
]);
for (const [cat, words] of [['stay', '애견펜션 애견동반펜션 애견숙소 애견동반숙소 반려동물숙소 반려견숙소 반려견펜션 강아지펜션 펫펜션'], ['food', '애견동반식당 애견동반음식점 애견동반맛집'], ['cafe', '애견카페 애견동반카페'], ['', '애견동반 반려동물 반려견 반려동물동반 강아지']])
  words.split(' ').forEach(x => WORDS.set(x, { cat, pet: true }));
const TAB = { baby: '육아', mom: '엄마', food: '간식 먹거리' };
const goods = PRODUCTS.map(p => ({ id: p.id, text: squash(p.name + p.q + TAB[p.tab]) }));
const goodsHit = k => { const has = x => x.length > 1 ? goods.filter(g => g.text.includes(x)).map(g => g.id) : [], got = has(k); return got.length ? got : has(k.replace(/^(아기|유아|아이|육아)/, '')); };
const goodsWords = [...new Set(PRODUCTS.flatMap(p => [squash(p.name), ...`${p.name} ${p.q}`.split(/\s+/)]).filter(x => x.length > 1))];

/* ---------- 자모 거리 ---------- */
const L = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', V = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', F = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const jamo = s => [...s].flatMap(ch => { const n = ch.charCodeAt(0) - 44032; return n < 0 || n > 11171 ? [ch] : [L[n / 588 | 0], V[(n % 588) / 28 | 0], ...(n % 28 ? [F[n % 28]] : [])]; });
const CLOSE = new Set(['ㅐㅔ', 'ㅒㅖ', 'ㅗㅓ', 'ㅜㅡ', 'ㅏㅑ', 'ㅓㅕ', 'ㅗㅛ', 'ㅜㅠ', 'ㅙㅚ', 'ㅚㅞ', 'ㅙㅞ', 'ㅏㅐ', 'ㅓㅔ', 'ㅏㅓ', 'ㅗㅜ', 'ㅡㅓ', 'ㅣㅟ', 'ㅣㅢ', 'ㄱㄲ', 'ㄷㄸ', 'ㅂㅃ', 'ㅅㅆ', 'ㅈㅉ', 'ㄱㅋ', 'ㄷㅌ', 'ㅂㅍ', 'ㅈㅊ', 'ㄴㅇ', 'ㄴㅁ'].flatMap(x => [x, x[1] + x[0]]));
export function gap(a, b, max) { // 헷갈리기 쉬운 글자는 절반만 셈
  if (Math.abs(a.length - b.length) > max) return Infinity;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) {
      const sub = a[i - 1] === b[j - 1] ? 0 : CLOSE.has(a[i - 1] + b[j - 1]) ? 0.5 : 1;
      row[j] = Math.min(prev[j - 1] + sub, prev[j] + 1, row[j - 1] + 1); if (row[j] < low) low = row[j];
    }
    if (low > max) return Infinity; prev = row;
  }
  return prev[b.length] <= max ? prev[b.length] : Infinity;
}
const limit = j => Math.max(1, j.length * 0.2);
function closest(word, dict) { // dict: [{ word, j }]
  const j = jamo(word), max = limit(j); let best = null;
  for (const d of dict) { const c = gap(j, d.j, best ? best.cost : max); if (c < (best?.cost ?? Infinity)) best = { word: d.word, cost: c }; }
  return best;
}
const entry = word => ({ word, j: jamo(word) });

/* ---------- 지역·이름 사전 ---------- */
const SIDO = { 서울: '서울', 부산: '부산', 대구: '대구', 인천: '인천', 광주: '광주', 대전: '대전', 울산: '울산', 세종: '세종', 경기: '경기', 경기도: '경기', 강원: '강원', 강원도: '강원', 충북: '충북|충청북도', 충청북도: '충북|충청북도', 충남: '충남|충청남도', 충청남도: '충남|충청남도', 충청도: '충북|충남|충청', 전북: '전북|전라북도', 전라북도: '전북|전라북도', 전남: '전남|전라남도', 전라남도: '전남|전라남도', 전라도: '전북|전남|전라', 경북: '경북|경상북도', 경상북도: '경북|경상북도', 경남: '경남|경상남도', 경상남도: '경남|경상남도', 경상도: '경북|경남|경상', 제주: '제주', 제주도: '제주' };
let made;
function dict(all) {
  if (made?.all === all) return made;
  const areas = new Map(), big = new Set(Object.keys(SIDO)), words = new Set();
  const put = (k, full) => { if (k.length > 1) { if (!areas.has(k)) areas.set(k, new Set()); areas.get(k).add(full); } };
  for (const p of all) {
    (p.area || '').split(/[\s()]+/).slice(0, 7).forEach((t, i) => {
      if (!i || !/^[가-힣]{2,}(시|군|구|읍|면|동)$/.test(t)) return;
      put(t, t); put(t.slice(0, -1), t); if (/[시군구]$/.test(t)) { big.add(t); if (t.length > 2) big.add(t.slice(0, -1)); }
    });
    words.add(squash(p.name)); p.name.split(/[\s()[\],]+/).forEach(x => x.length > 2 && words.add(squash(x)));
  }
  words.delete('');
  return made = { all, areas, big: [...big].filter(x => x.length > 1).map(entry), names: [...words].map(entry) };
}
const WORD_LIST = [...WORDS.keys()].map(entry), GOODS_LIST = goodsWords.map(entry);
const inArea = (d, a) => {
  const re = SIDO[a] && new RegExp(`^(${SIDO[a]})`), set = d.areas.get(a);
  return p => (re && re.test(p.area || '')) || (set && (p.area || '').split(/[\s()]+/).some(t => set.has(t)));
};
const isArea = (d, a) => a in SIDO || d.areas.has(a);

/* ---------- 해석 ---------- */
function read(d, k) { // 그대로 알아들을 수 있으면 { area, word, name, text }
  const rest = (area, b) => {
    const pool = area ? d.all.filter(inArea(d, area)) : d.all, text = [area, b].filter(Boolean).join(' ');
    if (!b) return { list: pool, text };
    const m = WORDS.get(b);
    if (m) return { list: m.cat === 'item' ? [] : pool.filter(p => (!m.cat || p.cat === m.cat) && (!m.pet || d.isPet(p)) && (!m.re || m.re.test(p.name + p.desc))), items: m.cat === 'item' ? goods.map(g => g.id) : [], cat: m.cat, near: !area, text };
    const list = pool.filter(p => squash(p.name).includes(b)), items = area ? [] : goodsHit(b);
    return list.length || items.length ? { list, items, text, name: b } : null;
  };
  const whole = WORDS.has(k) && rest('', k); if (whole) return whole;
  for (let i = k.length; i > 1; i--) if (isArea(d, k.slice(0, i))) { const r = rest(k.slice(0, i), k.slice(i)); if (r) return { ...r, named: i === k.length && d.all.some(p => squash(p.name) === k) }; }
  for (let i = 1; i < k.length - 1; i++) if (WORDS.has(k.slice(0, i)) && isArea(d, k.slice(i))) return rest(k.slice(i), k.slice(0, i));
  return rest('', k);
}
function repair(d, k) { // 가장 적게 고쳐서 알아들을 수 있는 말을 찾음
  let best = null;
  const offer = (cost, text) => { if (cost < (best?.cost ?? Infinity) && read(d, squash(text))) best = { cost, text }; };
  for (let i = 2; i <= k.length; i++) {
    const a = k.slice(0, i), b = k.slice(i), A = isArea(d, a) ? { word: a, cost: 0 } : closest(a, d.big); if (!A) continue;
    if (!b) { offer(A.cost, A.word); continue; }
    if (WORDS.has(b)) offer(A.cost, `${A.word} ${b}`);
    else { const B = b.length > 1 && closest(b, WORD_LIST); if (B) offer(A.cost + B.cost, `${A.word} ${B.word}`); }
    if (A.cost) offer(A.cost + 0.1, `${A.word} ${b}`);
    else if (b.length > 2) { const inside = d.all.filter(inArea(d, a)), B = closest(b, inside.flatMap(p => [squash(p.name), ...p.name.split(/\s+/)]).filter(x => x.length > 2).map(entry)); if (B) offer(B.cost + 0.1, `${a} ${B.word}`); }
  }
  for (const [list, extra] of [[WORD_LIST, 0], [GOODS_LIST, 0], [k.length > 2 ? d.names : [], 0.1]]) { const B = closest(k, list); if (B) offer(B.cost + extra, B.word); }
  return best?.text;
}
export function search(q, all, exact, isPet = () => false) {
  const d = dict(all); d.isPet = isPet;
  const k = squash(q).slice(0, 30).replace(/(근처|주변|추천)/g, '') || squash(q).slice(0, 30);
  if (!k) return { text: q, list: [], items: [] };
  const got = read(d, k); if (got) return { ...got, items: got.items || [] };
  const fixed = exact ? null : repair(d, k);
  return fixed ? { ...read(d, squash(fixed)), text: fixed, fixed: true } : { text: q, list: [], items: [] };
}
