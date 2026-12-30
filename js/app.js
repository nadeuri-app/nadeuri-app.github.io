import { CONFIG } from './config.js';
import { state, save, reset } from './store.js';
import { icon } from './icons.js';
import { CATS, getPlace, liveOf, nearby, browse, search, kakaoReady, priceOf, fuelStatus, fuelAt, pack, hydrate, hydrated, addMapPlace, kakaoLink, homeFeed, countOpen } from './places.js';
import { AGES, emptyFilter, countFilter, check } from './filter.js';
import { dist, fmtDist, fmtMin, travelMin, bestOrder, schedule, clock, legMode } from './geo.js';
import { device, kakaoMapUrl, naverUrl, tmapUrl, googleUrl, canShare, storeUrl, startKakaoNavi } from './nav.js';
import { authReady, signIn, signOut, currentUser } from './auth.js';
import { coverDone } from './cover.js';
import { drawMap, pickOnMap } from './map.js';
import { PRODUCTS, PRODUCT_TABS } from '../data/products.js';
import { art, artBg } from '../data/art.js';
import { SEASON } from '../data/deals.js';
import { homeView, left, period, esc } from './home.js';

const $ = s => document.querySelector(s);
const safeUrl = u => /^https?:\/\//.test(u || '') ? esc(u) : '';
const view = $('#view'), sheet = $('#sheet'), shell = $('#shell');
const MODES = { car: '차', transit: "대중교통", walk: '도보' };
const TABS = [['home', '홈', 'home'], ['find', '찾기', 'find'], ['course', '코스', 'route'], ['saved', '저장', 'mark'], ['shop', '꿀템', 'bag'], ['me', '내 정보', 'me']];
const CROWD = { 1: '여유', 2: '보통', 3: '혼잡' }, SPACE = { wide: '넓음', narrow: '좁음' }; // 주차 혼잡도(자리 찾기), 주차 공간
const MAX = 6;
const FACTS = ['parking', 'chair', 'nursing', 'rent', 'pet'];
const FUELS = { gas: '휘발유', diesel: '경유', lpg: 'LPG' };
const NEAR = ['food', 'cafe', 'play', 'stay', 'parking', 'ev', 'fuel'];
const isCarStop = c => ['parking', 'ev', 'fuel', 'spot'].includes(c); // 아이 편의 필터를 적용하지 않는 곳
const won = n => `${n.toLocaleString('ko-KR')}원`;

const ui = { tab: 'home', cat: CATS[state.cat] && state.cat !== 'spot' ? state.cat : 'play', q: '', filter: { ...emptyFilter(), ...(state.filter || { age: state.age }) }, scope: 'all', hot: 'play', feed: null, found: null, exact: false, more: {}, trail: [], y: {}, over: false, shopSeen: false, map: false, pick: null, saved: 'wish', shop: 'baby', list: [], stack: [] };

const toastEl = $('#toast');
let toastT;
function toast(m) {
  const t = toastEl;
  // 열린 시트 위에도 보이도록 시트 안으로 옮김
  (sheet.open ? sheet : document.body).append(t);
  t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2800);
}
const keepFilter = () => { state.filter = { ...ui.filter }; state.cat = ui.cat; persist(); }; // 마지막으로 쓴 필터를 다음에도 적용
const persist = () => { if (!save()) toast('기기 저장 공간이 막혀 있어 저장하지 못했어요'); };
const pressed = b => `aria-pressed="${!!b}"`;
const seg = (act, opts, cur) => `<div class="seg">${opts.map(([v, n, ic]) => `<button data-act="${act}" data-v="${v}" ${pressed(v === cur)}>${ic ? icon(ic, 's') : ''}${n}</button>`).join('')}</div>`;
// 화면 오른쪽 위: 검색, 저장한 곳, 장바구니
function actions() {
  const s = Object.keys(state.saved).length, c = state.cart.length;
  return `<div class="acts"><button class="round" data-act="gosearch" aria-label="검색">${icon('find')}</button><div class="pill"><button data-act="tab" data-v="saved" aria-label="저장한 곳 ${s}곳" ${ui.tab === 'saved' ? 'aria-current="page"' : ''}>${icon('mark')}${s ? '<i class="dot"></i>' : ''}</button><button data-act="cart" aria-label="장바구니 ${c}개" ${ui.tab === 'cart' ? 'aria-current="page"' : ''}>${icon('cart')}${c ? `<i class="num2">${c}</i>` : ''}</button></div></div>`;
}
const tile = cat => `<span class="tile c-${cat}">${icon(cat)}</span>`;

/* ---------- 장소 카드 ---------- */
function evTags(p) {
  const l = liveOf(p.id), t = [];
  if (l) for (const [k, n] of [['fast', '급속'], ['slow', '완속']]) if (l[k][1]) t.push([l[k][0] ? 'ok' : 'no', `${n} ${l[k][1]}대 중 ${l[k][0]}대 비어 있음`]);
  if (p.nacs) t.push(['', '테슬라 단자 있음']);
  if (p.freePark) t.push(['', '주차 무료']);
  if (p.limit) t.push(['warn', '이용 제한 있음']);
  return t;
}
function tags(p) {
  const t = [];
  if (p.tesla) t.push(['warn', '테슬라 전용']);
  if (p.supercharger) t.push(['', p.combo ? '슈퍼차저 DC콤보' : '슈퍼차저']);
  if (p.more) t.push(['', `같은 자리 ${p.more}곳 더`]);
  if (p.cat === 'fuel') {
    const pr = priceOf(p.id) || {};
    for (const k in FUELS) if (pr[k]) t.push([k === state.fuel ? 'ok' : '', `${FUELS[k]} ${won(pr[k])}`]);
    if (!t.length) t.push(['', p.lpg ? 'LPG 충전소' : '휘발유·경유']);
  }
  if (p.ages) t.push(['', `${p.ages[0]}~${p.ages[1]}세`]);
  if (p.parking === true) {
    t.push(['ok', '주차 가능']);
    if (p.crowd) t.push([['ok', '', 'warn'][p.crowd - 1], `주차 ${CROWD[p.crowd]}`]);
    if (p.space) t.push([p.space === 'wide' ? 'ok' : 'warn', `주차 공간 ${SPACE[p.space]}`]);
  }
  if (p.parking === false) t.push(['no', '주차장 없음']);
  if (p.chair) t.push(['ok', '아이의자']);
  if (p.nursing) t.push(['ok', '수유실']);
  if (p.rent) t.push(['ok', '유모차 대여']);
  if (p.pet != null && !isCarStop(p.cat)) t.push(p.pet ? ['ok', p.petType === '일부 구역 가능' ? '반려동물 일부 구역' : '반려동물 가능'] : ['no', '반려동물 불가']);
  if (p.open) t.push(['ok', '공영']);
  if (p.free) t.push(['ok', '무료']);
  if (p.fee) t.push(['', p.price || '유료']);
  if (p.street) t.push(['', '길가 주차']);
  if (p.cat === 'ev') t.push(...evTags(p));
  if (p.capacity) t.push(['', `${p.capacity}면`]);
  if (!t.length && !isCarStop(p.cat)) t.push(['', '편의 정보 확인 전']);
  return `<div class="tags">${t.map(([c, n]) => `<span class="tag ${c}">${n}</span>`).join('')}</div>`;
}
function card(p) {
  const on = !!state.saved[p.id];
  return `<article class="place">${tile(p.cat)}<div class="grow"><h3><button data-act="open" data-id="${esc(p.id)}">${esc(p.name)}</button></h3>
  <p class="sub">${p.d != null ? `${esc(state.base.name)}에서 ${fmtDist(p.d)}` : ''}${p.area ? `${p.d != null ? ', ' : ''}${esc(p.area)}` : ''}</p>${tags(p)}</div>
  <button class="ib ${on ? 'on' : ''}" data-act="bookmark" data-id="${esc(p.id)}" aria-label="${esc(p.name)} ${on ? '저장 취소' : '저장'}" ${pressed(on)}>${icon('mark')}</button></article>`;
}
const withDist = p => ({ ...p, d: dist(state.base, p) });

/* ---------- 메인 ---------- */
const feedKey = () => `${state.base.lat.toFixed(2)},${state.base.lng.toFixed(2)}`;
let feedSeq = 0;
async function renderHome() {
  const f = ui.feed?.key === feedKey() ? ui.feed : null, old = view.querySelector('.slides')?.scrollLeft || 0;
  view.innerHTML = homeView({ feed: f?.data, failed: f && !f.data, scope: ui.scope, hot: ui.hot, actions: actions(), baseName: state.base.name });
  const s = view.querySelector('.slides'); if (s) s.scrollLeft = old;
  ui.list = f?.data?.places || [];
  paintMap();
  if (f && Date.now() - f.at < 5 * 6e4) return;
  const seq = ++feedSeq, key = feedKey(), data = await homeFeed(state.base);
  if (seq !== feedSeq) return;
  ui.feed = { key, at: Date.now(), data: data || f?.data };
  if (ui.tab === 'home') renderHome();
}
setInterval(() => document.querySelectorAll('[data-until]').forEach(e => { e.textContent = left(e.dataset.until - Date.now()); }), 1000);

/* ---------- 찾기 ---------- */
function stationBar() {
  if (ui.cat === 'ev') return `<div style="margin-top:10px">${seg('evkind', [['all', '전체 충전소'], ['tesla', '테슬라 슈퍼차저']], state.ev)}</div>`;
  if (ui.cat === 'fuel') return `<div style="margin-top:10px;display:grid;gap:8px">${seg('fuelkind', Object.entries(FUELS), state.fuel)}${seg('fuelsort', [['near', '가까운 순'], ['cheap', '싼 순']], state.fuelSort)}</div>`;
  return '';
}
function stationNote() {
  if (ui.cat === 'ev') return `<p class="sub" style="margin-top:12px">${state.ev === 'tesla' ? '슈퍼차저 빈자리는 테슬라 앱에서 확인하세요.' : !CONFIG.SERVER ? '빈자리와 이용 제한은 아직 연결되지 않았어요. 가기 전에 충전소 앱에서 확인하세요.' : '빈자리는 최대 30분 정도 늦을 수 있어요. 아파트와 외부인이 못 쓰는 곳은 뺐어요. 자료: 한국환경공단'}</p>`;
  if (ui.cat !== 'fuel') return '';
  const link = '<a href="https://www.opinet.co.kr" target="_blank" rel="noopener">오피넷</a>';
  if (fuelStatus === 'ok') return `<p class="sub" style="margin-top:12px">가격 제공: 한국석유공사 ${link}, ${new Date(fuelAt).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })} 조회. 실제 가격은 주유소에서 확인하세요.</p>`;
  return `<p class="note" style="margin-top:12px">${{ nokey: '아직 유가가 연결되지 않아 위치만 보여 드려요.', limit: '오늘 유가 조회 횟수를 모두 써서 위치만 보여 드려요.' }[fuelStatus] || '지금은 유가를 받지 못해 위치만 보여 드려요.'} 가격은 ${link}에서 볼 수 있어요.</p>`;
}
function sortFuel(list) {
  const k = state.fuel;
  list = list.filter(p => k === 'lpg' ? p.lpg || priceOf(p.id)?.lpg : !p.lpg);
  return state.fuelSort === 'cheap' ? list.sort((a, b) => (priceOf(a.id)?.[k] || 1e9) - (priceOf(b.id)?.[k] || 1e9) || a.d - b.d) : list;
}
let findSeq = 0;
async function renderFind() {
  const n = countFilter(ui.filter), h = state.heading && getPlace(state.heading.id);
  if (!ui.list.length) paintMap(); // 목록을 기다리는 동안에도 지도를 먼저 보여 줌
  view.innerHTML = `<div class="row sp"><button class="basebtn" data-act="base">${icon('pin', 's')}${esc(state.base.name)}${icon('down', 's')}</button>${actions()}</div>
    <h1 class="vh">오늘은 아이와 어디 갈까요?</h1>
    <form class="search" data-form="search">${icon('find')}<input name="q" type="search" enterkeyhint="search" aria-label="장소, 지역, 꿀템 검색" placeholder="지역, 장소, 꿀템 검색"></form>
    <div class="chips">${isCarStop(ui.cat) ? '' : `<button class="chip" data-act="filter" ${pressed(n)}>${icon('tune', 's')}필터${n ? ` ${n}` : ''}</button>`}
    ${Object.entries(CATS).filter(([k]) => k !== 'spot').map(([k, c]) => `<button class="chip" data-act="cat" data-v="${k}" ${pressed(ui.cat === k)}>${c.name}</button>`).join('')}</div>
    ${h ? `<section class="heading"><div class="row sp"><div><p class="sub" style="color:inherit">가고 있는 곳</p><h2>${esc(h.name)}</h2></div><button class="ib" data-act="arrived" aria-label="안내 끝내기">${icon('close')}</button></div>
      <div class="chips">${NEAR.map(k => `<button class="chip" data-act="open" data-id="${esc(h.id)}" data-near="${k}">근처 ${CATS[k].name}</button>`).join('')}</div></section>` : ''}
    ${stationBar()}
    <div id="results"><p class="sub" style="padding:24px 0">장소를 찾는 중이에요</p></div>`;
  const on = view.querySelector('[data-act=cat][aria-pressed=true]');
  if (on) on.parentElement.scrollLeft = on.offsetLeft - (on.parentElement.clientWidth - on.offsetWidth) / 2;
  const seq = ++findSeq;
  let list;
  try { list = await browse(state.base, ui.cat, ui.filter.pet); }
  catch (e) { if (seq === findSeq && $('#results')) $('#results').innerHTML = `<div class="empty">${icon('map')}<h2>장소를 불러오지 못했어요</h2><p class="sub">인터넷 연결과 카카오 키 설정을 확인해 주세요.</p><button class="btn line" data-act="retry">다시 시도</button></div>`; return; }
  if (seq !== findSeq || ui.tab !== 'find') return;
  const g = { yes: [], unknown: [], no: [] };
  if (ui.cat === 'fuel') list = sortFuel(list);
  list.forEach(p => g[isCarStop(p.cat) ? 'yes' : check(p, ui.filter)].push(p));
  if (!ui.filter.unknown) g.unknown = [];
  ui.list = [...g.yes, ...g.unknown];
  $('#results').innerHTML = !ui.list.length
    ? `<div class="empty">${icon('find')}<h2>조건에 맞는 곳이 없어요</h2><p class="sub">필터를 줄이거나 기준 위치를 바꿔 보세요.</p>${n ? '<button class="btn line" data-act="resetfilter">필터 지우기</button>' : ''}</div>`
    : `${stationNote()}${g.yes.length ? `<div class="list">${g.yes.map(card).join('')}</div>` : ''}
       ${g.unknown.length ? `<div class="sec"><h2>확인이 필요한 곳</h2><p class="sub">고른 조건에 대한 정보가 아직 없어요. 전화로 확인해 보세요.</p></div><div class="list">${g.unknown.map(card).join('')}</div>` : ''}
       ${kakaoReady ? '<p class="sub sec">자료: 한국관광공사, 지방자치단체 주차장 표준데이터, 한국환경공단. 장소 검색: 카카오맵 오픈 API</p>' : '<p class="sub sec">지금은 서울·경기 일부 장소만 볼 수 있어요. 이름과 위치는 <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> 자료예요.</p>'}`;
  paintMap();
}

/* ---------- 통합 검색 ---------- */
const GROUPS = [['stay', '숙소', ['stay']], ['play', '놀 곳', ['play']], ['food', '음식점·카페', ['food', 'cafe']], ['etc', '그 밖의 장소', ['parking', 'ev', 'fuel', 'spot']]];
let searchSeq = 0;
async function renderSearch() {
  const q = ui.q, f = ui.found?.key === `${q}|${ui.exact}|${feedKey()}` ? ui.found : null;
  view.innerHTML = `<div class="row"><button class="ib" data-act="leavesearch" aria-label="뒤로">${icon('back')}</button><form class="search grow" style="margin:0" data-form="search">${icon('find')}<input name="q" type="search" enterkeyhint="search" aria-label="장소, 지역, 꿀템 검색" placeholder="예) 양평 숙소, 유모차" value="${esc(q)}">${q ? `<button type="button" class="ib" data-act="clearq" aria-label="검색어 지우기">${icon('close', 's')}</button>` : ''}</form></div><h1 class="vh">검색</h1><div id="found"></div>`;
  const box = $('#found');
  if (!q) { ui.list = []; paintMap(); box.innerHTML = `<div class="sec"><h2>이런 걸 찾아보세요</h2><div class="chips wrap" style="margin-top:10px">${[...SEASON(new Date().getMonth() + 1), '양평 숙소', '강릉 맛집', '유모차', '아기 간식'].map(x => `<button class="chip" data-act="quick" data-q="${x}">${x}</button>`).join('')}</div></div>`; return; }
  if (!f) {
    box.innerHTML = '<p class="sub" style="padding:24px 4px">찾는 중이에요</p>';
    const seq = ++searchSeq, key = `${q}|${ui.exact}|${feedKey()}`;
    let r; try { r = await search(q, state.base, ui.exact); } catch { r = { failed: true, places: [], items: [] }; }
    if (seq !== searchSeq) return;
    ui.found = { key, ...r }; ui.more = {};
    if (ui.tab === 'search') renderSearch(); return;
  }
  if (f.failed) ui.found = null; // 다시 시도할 수 있게 비움
  const items = f.items.map(id => PRODUCTS.find(p => p.id === id)).filter(Boolean); ui.list = f.places;
  const cut = (k, l, draw) => `${(ui.more[k] ? l : l.slice(0, 5)).map(draw).join('')}${l.length > 5 && !ui.more[k] ? `<button class="btn line wide" data-act="morefound" data-v="${k}">${l.length - 5}개 더 보기</button>` : ''}`;
  const row = p => `<button class="found" data-act="item" data-id="${p.id}">${artBox(p)}<span class="grow"><strong>${esc(p.name)}</strong><small>${esc(p.why)}</small></span></button>`;
  const parts = GROUPS.map(([k, n, cats]) => [k, n, f.places.filter(p => cats.includes(p.cat)), card]); parts.push(['item', '꿀템', items, row]);
  box.innerHTML = `${f.fixed ? `<div class="note row sp" style="margin-top:12px"><span><b>${esc(f.text)}</b> 검색 결과예요.</span><button class="txt" data-act="exactq">${esc(q)} 그대로 찾기</button></div>` : ''}
    ${f.places.length ? `<div class="row sp" style="margin-top:12px"><span class="sub">장소 ${f.places.length}곳${items.length ? `, 꿀템 ${items.length}개` : ''}</span><button class="btn line sm maptoggle" data-act="map">${icon('map', 's')}지도</button></div>` : ''}
    ${parts.filter(x => x[2].length).map(([k, n, l, draw]) => `<section class="sec" style="margin-top:16px"><h2>${n}</h2><div class="list">${cut(k, l, draw)}</div></section>`).join('') || `<div class="empty">${icon('find')}<h2>${f.failed ? '검색하지 못했어요' : '찾은 것이 없어요'}</h2><p class="sub">${f.failed ? '인터넷 연결을 확인하고 다시 검색해 주세요.' : '지역과 종류를 함께 적어 보세요. 예) 양평 숙소'}</p></div>`}
    ${f.places.length ? '<p class="sub sec">자료: 한국관광공사. 장소 검색: 카카오맵 오픈 API</p>' : ''}`;
  paintMap();
}
function startSearch(q) { ui.q = q; ui.exact = false; go('search'); if (!q) view.querySelector('[name=q]').focus(); }

/* ---------- 코스 ---------- */
const stops = () => state.course.stops.map(s => ({ ...s, ...(getPlace(s.id) || {}), stayMin: s.stayMin }));
function waiting(title) { // 저장한 카카오 장소를 다시 불러오는 동안
  if (hydrated) return false;
  view.innerHTML = `<div class="row sp"><h1>${title}</h1>${actions()}</div><div class="empty">${icon('find')}<h2>${ui.failed ? '저장한 장소를 불러오지 못했어요' : '저장한 장소를 불러오는 중이에요'}</h2>${ui.failed ? '<p class="sub">인터넷 연결을 확인해 주세요. 저장한 내용은 그대로 있어요.</p><button class="btn line" data-act="rehydrate">다시 시도</button>' : ''}</div>`;
  return true;
}
function renderCourse() {
  if (waiting('오늘 코스')) return;
  const st = stops(), plan = schedule(state.course.start, state.base, st, state.mode), last = plan[plan.length - 1];
  const total = plan.reduce((a, l) => a + l.move, 0);
  const noon = plan.length && !st.some(s => s.cat === 'food') && plan[0].arrive < 780 && last.leave > 750;
  const longWalk = state.mode === 'walk' && plan.some(l => l.d * 1.3 > 1500);
  view.innerHTML = `<div class="row sp"><h1 class="grow">오늘 코스</h1>${st.length ? `<button class="round maptoggle" data-act="map" aria-label="지도로 보기">${icon('map')}</button>` : ''}${actions()}</div>
    <div style="margin:14px 0">${seg('mode', Object.entries(MODES).map(([k, n]) => [k, n, k]), state.mode)}</div>
    ${!st.length ? `<div class="empty">${icon('route')}<h2>아직 담은 곳이 없어요</h2><p class="sub">찾기에서 장소를 열고 코스에 담아 보세요.<br>가까운 놀 곳, 밥집, 카페를 한 번에 엮을 수도 있어요.</p><button class="btn" data-act="autocourse">코스 추천받기</button><button class="txt" data-act="tab" data-v="find">직접 고르기</button></div>` : `
    <div class="row sp"><label class="row">출발 <input class="field" type="time" data-change="start" value="${esc(state.course.start)}"></label><button class="btn line sm" data-act="optimize" ${st.length < 2 ? 'disabled' : ''}>가까운 순으로 정리</button></div>
    <p style="margin:14px 0 12px"><b>${st.length}곳, ${clock(last.leave)}쯤 끝나요.</b> <span class="sub">이동 약 ${fmtMin(total)}</span></p>
    ${noon ? `<div class="note row sp" style="margin-bottom:12px"><span>점심시간이 끼어 있는데 밥집이 없어요.</span><button class="txt" data-act="addmeal">근처 밥집</button></div>` : ''}
    ${longWalk ? '<div class="note" style="margin-bottom:12px">걷는 구간이 1.5km를 넘어요. 유모차나 다른 이동 방법을 생각해 보세요.</div>' : ''}
    <div class="stop"><span class="num base">${icon('pin', 's')}</span><div class="grow"><h3>${esc(state.base.name)}</h3><p class="sub">${esc(state.course.start)} 출발</p></div><button class="txt" data-act="base">변경</button></div>
    ${plan.map((l, i) => `<div class="leg">${icon(l.by, 's')}<span>${l.by === 'walk' ? '걸어서' : MODES[l.by] + '로'} 약 ${fmtMin(l.move)}, ${fmtDist(l.d * (l.by === "car" ? 1.5 : 1.3))}</span><button class="txt" data-act="legnav" data-i="${i}">길안내</button></div>
      <div class="stop"><span class="num c-${l.stop.cat}">${i + 1}</span><div class="grow"><h3><button data-act="open" data-id="${esc(l.stop.id)}">${esc(l.stop.name)}</button></h3>
      <p class="sub">${clock(l.arrive)} 도착, ${clock(l.leave)} 출발</p>
      <div class="tools"><button class="ib" data-act="move" data-i="${i}" data-v="-1" aria-label="${esc(l.stop.name)} 앞으로" ${i ? '' : 'disabled'}>${icon('up', 's')}</button><button class="ib" data-act="move" data-i="${i}" data-v="1" aria-label="${esc(l.stop.name)} 뒤로" ${i < plan.length - 1 ? '' : 'disabled'}>${icon('down', 's')}</button>
      <select data-change="stay" data-i="${i}" aria-label="${esc(l.stop.name)} 머무는 시간">${[...new Set([0, 20, 40, 60, 90, 120, 180, 240, 300, l.stop.stayMin])].sort((a, b) => a - b).map(m => `<option value="${m}" ${m === l.stop.stayMin ? 'selected' : ''}>${m ? fmtMin(m) + ' 머물기' : '들르기만'}</option>`).join('')}</select>
      <button class="ib" style="margin-left:auto" data-act="remove" data-i="${i}" aria-label="${esc(l.stop.name)} 빼기">${icon('close', 's')}</button></div></div></div>`).join('')}
    <div style="display:grid;gap:9px;margin-top:18px"><button class="btn wide" data-act="allnav">전체 코스 길안내</button><button class="btn line wide" data-act="clearcourse">코스 비우기</button></div>
    <p class="sub" style="margin-top:12px">시간은 직선거리로 어림한 값이에요. 실제 교통 상황은 길안내 앱에서 확인하세요.</p>`}`;
  paintMap();
}
function addStop(p, quiet) {
  const c = state.course.stops;
  if (c.some(s => s.id === p.id)) return toast('이미 코스에 있어요'), false;
  if (c.length >= MAX) return toast(`코스에는 ${MAX}곳까지 담을 수 있어요`), false;
  const { d, ...place } = p;
  c.push({ ...pack(place), stayMin: p.stay ?? 60 }); persist(); renderTabs();
  if (!quiet) toast('코스에 담았어요'); return true;
}
async function autoCourse(first) {
  toast('가까운 곳들을 엮는 중이에요');
  try {
    if (!first) { const l = (await browse(state.base, 'play', ui.filter.pet)).filter(p => check(p, ui.filter) === 'yes'); first = l.find(p => p.kids || p.source === 'sample') || l[0]; }
    if (!first) return toast('조건에 맞는 놀 곳이 없어요. 필터를 줄여 보세요');
    const chosen = [first], food = (await nearby(first, 'food', 2000))[0];
    if (food && first.cat !== 'food') chosen.push(food);
    const cafe = (await nearby(food || first, 'cafe', 2000))[0];
    if (cafe && first.cat !== 'cafe') chosen.push(cafe);
    if (state.course.stops.length && !confirm('지금 코스를 새 추천 코스로 바꿀까요?')) return;
    state.course.stops = []; chosen.forEach(p => addStop(p, true));
    closeSheet(); go('course'); toast('추천 코스를 만들었어요');
  } catch { toast('추천 장소를 불러오지 못했어요'); }
}

/* ---------- 저장 ---------- */
function renderSaved() {
  if (waiting('저장한 곳')) return;
  const all = Object.entries(state.saved), list = all.filter(([, s]) => s.status === ui.saved);
  const cnt = k => all.filter(([, s]) => s.status === k).length;
  ui.list = list.map(([id]) => getPlace(id)).filter(Boolean).map(withDist);
  view.innerHTML = `<div class="row sp"><h1 class="grow">저장한 곳</h1>${list.length ? `<button class="round maptoggle" data-act="map" aria-label="지도로 보기">${icon('map')}</button>` : ''}${actions()}</div><div style="margin-top:14px">${seg('savedtab', [['wish', `가고 싶은 곳 ${cnt('wish')}`], ['been', `가본 곳 ${cnt('been')}`]], ui.saved)}</div>
  ${list.length ? `<div class="list">${list.filter(([id]) => !getPlace(id)).map(([id, s]) => `<article class="place">${tile(s.place?.cat || 'spot')}<div class="grow"><h3>이름을 다시 찾지 못한 곳</h3><p class="sub">${esc(s.memo || '')}</p><a class="txt row" target="_blank" rel="noopener" href="${esc(kakaoLink(id))}">카카오맵에서 보기</a></div><button class="ib on" data-act="bookmark" data-id="${esc(id)}" aria-label="저장 취소">${icon('mark')}</button></article>`).join('')}${ui.list.map(p => { const s = state.saved[p.id]; return card(p) + (s.memo || s.date ? `<p class="sub" style="padding:0 6px 6px">${s.date ? esc(s.date.replaceAll('-', '. ')) + ' 방문' : ''}${s.memo ? `${s.date ? ' · ' : ''}${esc(s.memo)}` : ''}</p>` : ''); }).join('')}</div>`
    : `<div class="empty">${icon('mark')}<h2>${ui.saved === 'wish' ? '가고 싶은 곳을 모아 보세요' : '다녀온 곳을 남겨 보세요'}</h2><p class="sub">${ui.saved === 'wish' ? '장소 카드의 책갈피를 누르면 여기에 쌓여요.' : '장소를 열고 "가봤어요"를 누르면 메모도 남길 수 있어요.'}</p><button class="btn" data-act="tab" data-v="find">장소 찾기</button></div>`}`;
  paintMap();
}

/* ---------- 꿀템 ---------- */
const shopLink = (p, k) => p.links[k] || (k === 'coupang' ? `https://www.coupang.com/np/search?q=${encodeURIComponent(p.q)}` : `https://search.shopping.naver.com/search/all?query=${encodeURIComponent(p.q)}`);
const rel = CONFIG.AFFILIATE ? 'noopener sponsored' : 'noopener';
const adNote = () => CONFIG.AFFILIATE ? '<p class="note" style="margin-top:12px">이 화면의 링크로 구매하면 일정액의 수수료를 받을 수 있어요.</p>' : '';
const buyBtns = p => `<a class="btn sm" target="_blank" rel="${rel}" data-buy="${p.id}" href="${esc(shopLink(p, 'coupang'))}" aria-label="${esc(p.name)} 쿠팡에서 보기">쿠팡</a><a class="btn line sm" target="_blank" rel="${rel}" data-buy="${p.id}" href="${esc(shopLink(p, 'naver'))}" aria-label="${esc(p.name)} 네이버에서 보기">네이버</a>${safeUrl(p.links.home) ? `<a class="btn line sm" target="_blank" rel="${rel}" data-buy="${p.id}" href="${safeUrl(p.links.home)}" aria-label="${esc(p.name)} 홈페이지">홈페이지</a>` : ''}`;
const artBox = p => `<span class="thumb" style="background:${artBg(p.id)}">${art(p.id)}</span>`;
const inCart = id => state.cart.includes(id);
function openItem(id) {
  const p = PRODUCTS.find(x => x.id === id); if (!p) return;
  countOpen(id);
  openSheet(esc(p.name), `<div class="bigart" style="background:${artBg(id)}">${art(id)}</div><div><p>${esc(p.why)}</p><p class="sub">추천 시기: ${esc(p.age)}</p></div>${adNote()}<div class="row">${buyBtns(p)}</div><p class="sub">버튼을 누르면 쇼핑몰 검색 결과로 이동해요.</p>`,
    `<button class="btn sun grow" data-act="cartput" data-id="${id}">${inCart(id) ? '장바구니에서 빼기' : '장바구니에 담기'}</button>`);
}
function renderCart() {
  const list = state.cart.map(id => PRODUCTS.find(p => p.id === id)).filter(Boolean);
  view.innerHTML = `<div class="row"><button class="ib" style="margin-left:-10px" data-act="leavecart" aria-label="뒤로">${icon('back')}</button><h1 class="grow">장바구니</h1>${actions()}</div>
  ${list.length ? `${adNote()}<div class="row sp"><span class="sub">담은 물건 ${list.length}개</span><button class="txt" data-act="clearcart">모두 비우기</button></div>
    <div class="prods" style="margin-top:4px">${list.map(p => `<article class="prod"><div class="row" style="gap:13px;align-items:flex-start">${artBox(p)}<div class="grow"><h3><button data-act="item" data-id="${p.id}">${esc(p.name)}</button></h3><p class="sub">${esc(p.age)}</p><p class="sub">${esc(p.why)}</p></div><button class="ib" style="margin:-8px -8px 0 0" data-act="cartout" data-id="${p.id}" aria-label="${esc(p.name)} 빼기">${icon('close', 's')}</button></div><div class="btns">${buyBtns(p)}</div></article>`).join('')}</div>
    <p class="sub" style="margin-top:14px">살 물건을 모아 두는 곳이에요. 가격 확인과 결제는 각 쇼핑몰에서 해요.</p><button class="btn line wide" style="margin-top:14px" data-act="toshop">꿀템 더 보기</button>`
    : `<div class="empty">${icon('cart')}<h2>장바구니가 비어 있어요</h2><p class="sub">꿀템에서 살 물건을 담아 두세요.</p><button class="btn" data-act="toshop">꿀템 보러 가기</button></div>`}`;
}
function setCart(id, on) { state.cart = state.cart.filter(x => x !== id); if (on) state.cart.push(id); persist(); render(); }
function renderShop() {
  ui.shopSeen = true;
  view.innerHTML = `<div class="row sp"><h1>부모들의 꿀템</h1>${actions()}</div><div style="margin-top:14px">${seg('shoptab', PRODUCT_TABS.map(t => [t.id, t.name]), ui.shop)}</div>
  ${adNote()}
  <div class="prods">${PRODUCTS.filter(p => p.tab === ui.shop).map(p => `<article class="prod"><div class="row" style="gap:13px">${artBox(p)}<div class="grow"><h3>${esc(p.name)}</h3><p class="sub">${esc(p.age)}</p><p class="sub">${esc(p.why)}</p></div></div>
  <div class="btns">${buyBtns(p)}<button class="btn line sm" style="margin-left:auto" data-act="cartput" data-id="${p.id}" aria-label="${esc(p.name)} 장바구니에 ${inCart(p.id) ? '담김, 빼기' : '담기'}" ${pressed(inCart(p.id))}>${icon('cart', 's')}${inCart(p.id) ? '담김' : '담기'}</button></div></article>`).join('')}</div>
  <p class="sub" style="margin-top:14px">버튼을 누르면 각 쇼핑몰의 검색 결과로 이동해요. 먹거리는 알레르기와 월령 표시를 꼭 확인하세요.</p>`;
}

/* ---------- 내 정보 ---------- */
function renderMe() {
  const perm = !('Notification' in window) ? '이 브라우저는 지원하지 않아요' : { granted: '허용됨', denied: '차단됨. 브라우저 설정에서 바꿀 수 있어요', default: '아직 허용하지 않았어요' }[Notification.permission];
  view.innerHTML = `<div class="row sp"><h1>${esc(state.user.name)}</h1>${actions()}</div><p class="sub">${state.user.trial ? '체험 모드예요. 저장 내용은 이 기기에만 남아요.' : `${state.user.provider === 'kakao' ? '카카오' : '구글'} 계정으로 로그인했어요. 저장 내용은 아직 이 기기에만 남아요.`}</p>
  <section class="setting"><div><span class="grow">아이 나이<br><span class="sub">필터에 기본으로 적용해요</span></span><select class="field" data-change="age" aria-label="아이 나이"><option value="">선택 안 함</option>${AGES.map(a => `<option value="${a[0]}" ${state.age === a[0] ? 'selected' : ''}>${a[1]}</option>`).join('')}</select></div>
  <div><span class="grow">알림<br><span class="sub">${perm}</span></span>${'Notification' in window && Notification.permission === 'default' ? '<button class="btn line sm" data-act="allownoti">허용하기</button>' : ''}</div>
  <div><span class="grow">현재 위치<br><span class="sub">${state.base.mine ? '내 위치를 기준으로 찾는 중이에요' : `${esc(state.base.name)} 기준으로 찾는 중이에요`}</span></span><button class="btn line sm" data-act="locate">내 위치로</button></div></section>
  <section class="setting"><div><button class="txt" data-act="logout">로그아웃</button></div><div><button class="txt" data-act="wipe">이 기기의 저장 내용 모두 지우기</button></div></section>`;
}

/* ---------- 지도 ---------- */
const pin = p => ({ ...p, html: `<div class="pin c-${p.cat}">${p.no || icon(p.cat)}</div>`, click: () => { pickOnMap(null); choose(p.id); } });
const wide = () => matchMedia('(min-width:960px)').matches;
const inline = () => ui.tab === 'find' && !ui.map && !wide(); // 휴대폰 찾기 탭 위쪽의 작은 지도
function choose(id) { ui.pick = id; paintCard(); if (wide() || inline()) openPlace(id); }
function tapMap(f) { // 지도 위 가게 이름이나 빈 곳을 누름
  if (inline() && !f.name) return; // 작은 지도에서는 빈 곳을 잘못 누르기 쉬워 이름 있는 곳만 받음
  const p = addMapPlace(f);
  pickOnMap({ ...p, html: `<div class="pin picked">${icon('pin')}</div>` }); choose(p.id);
}
const mapVisible = () => ui.map || wide() || inline();
async function paintMap() {
  if (!mapVisible() || shell.hidden) return;
  const basePin = { ...state.base, html: `<div class="pin base">${icon('pin')}</div>` };
  const course = ui.tab === 'course', items = course ? stops().map((s, i) => ({ ...s, no: i + 1 })) : ui.list;
  try { await drawMap($('#map'), [basePin, ...items.map(pin)], course && items.length ? [state.base, ...items] : null, tapMap, ui.tab === 'find' || ui.tab === 'search'); $('#maperr').hidden = true; }
  catch { $('#maperr').textContent = '지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'; $('#maperr').hidden = false; }
  paintCard();
}
function paintCard() {
  const p = ui.pick && getPlace(ui.pick);
  $('#mapcard').innerHTML = `<button class="btn maptoggle" data-act="map">${ui.map ? `${icon('list', 's')}목록 보기` : `${icon('map', 's')}지도 크게`}</button>${p && ui.map ? `<div class="mapsel">${card(withDist(p))}<div class="row"><button class="btn line sm grow" data-act="add" data-id="${esc(p.id)}">코스에 담기</button><button class="btn sun sm grow" data-act="navto" data-id="${esc(p.id)}">길안내</button></div></div>` : ui.map ? '<p class="maphint">가게 이름이나 원하는 곳을 눌러 보세요</p>' : ''}`;
}

/* ---------- 시트 ---------- */
function openSheet(title, body, foot = '', opt = {}) {
  sheet.innerHTML = `<div class="sh">${opt.back ? `<button class="ib" style="margin-left:-12px" data-act="sheetback" aria-label="뒤로">${icon('back')}</button>` : ''}<h2>${title}</h2>${opt.lock ? '' : `<button class="ib" data-act="close" aria-label="닫기">${icon('close')}</button>`}</div><div class="sb ${opt.cls || ''}">${body}</div>${foot ? `<div class="sf">${foot}</div>` : ''}`;
  ui.over = true; sync();
  if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; sheet.append(toastEl);
}
function closeSheet() { ui.stack = []; ui.over = false; if (sheet.open) sheet.close(); sync(); }

/* ---------- 휴대폰 뒤로 가기 ----------
   화면이 한 단계 깊어질 때마다(탭 이동, 큰 지도, 아래 창) 브라우저 기록을 하나씩 맞춰 두고,
   뒤로 가기가 눌리면 그만큼 되돌립니다. 홈에서 누르면 앱을 나갑니다. */
const sid = String(Date.now());
let depth = 0, going = 0, syncT;
history.scrollRestoration = 'manual'; history.replaceState({ sid, depth }, '');
const level = () => shell.hidden ? 0 : ui.trail.length + (ui.map ? 1 : 0) + (sheet.open && state.prompted ? Math.max(1, ui.stack.length + (ui.over ? 1 : 0)) : 0);
function sync() {
  clearTimeout(syncT);
  syncT = setTimeout(() => {
    if (going) return;
    const want = level();
    while (depth < want) history.pushState({ sid, depth: ++depth }, '');
    if (want < depth) { going = setTimeout(() => { going = 0; }, 1000); history.go(want - depth); }
  });
}
function stepBack() {
  if (sheet.open && state.prompted) {
    const t = ui.stack.at(-1);
    if (ui.over && t) openPlace(t.id, t.near, false); else if (ui.stack.length > 1) act.sheetback(); else closeSheet();
  } else if (ui.map) act.map();
  else if (ui.trail.length) { const t = ui.trail.pop(); show(t); scrollBack(ui.y[t]); }
  else return false;
  sync(); return true;
}
addEventListener('popstate', e => {
  const mine = e.state?.sid === sid; depth = mine ? e.state.depth : 0;
  if (!mine) history.replaceState({ sid, depth }, '');
  if (going) { clearTimeout(going); going = 0; } else while (level() > depth && stepBack());
  sync();
});
function scrollBack(y) { // 목록이 다시 채워지면 보던 자리로
  const t = ui.tab; let n = 0; if (!y) return;
  const f = () => { if (ui.tab !== t || scrollY > 5) return; if (document.documentElement.scrollHeight - innerHeight >= y || ++n > 40) scrollTo(0, y); else setTimeout(f, 100); };
  f();
}

let nearSeq = 0;
function openPlace(id, near = 'food', push = true) {
  const p = getPlace(id); if (!p) return toast('장소 정보를 찾을 수 없어요');
  if (push && ui.stack.at(-1)?.id !== id) ui.stack.push({ id, near });
  if (!p.from) countOpen(p.tour || id); // 축제는 인기 순위에 넣지 않음
  const s = state.saved[id], inC = state.course.stops.some(x => x.id === id);
  if (!isCarStop(p.cat) && p.parking === false) near = ui.stack.at(-1).seen ? near : 'parking';
  ui.stack.at(-1).seen = true;
  const yn = v => v == null ? '<dd class="q">확인 전</dd>' : `<dd>${v ? '있음' : '없음'}</dd>`;
  const park = p.parking == null ? '<dd class="q">확인 전</dd>' : `<dd>${p.parking ? '가능' : '주차장 없음'}</dd>`;
  const known = v => v ? `<dd>${v}</dd>` : '<dd class="q">확인 전</dd>';
  openSheet(esc(p.name), `
    <div><p>${esc(p.desc || CATS[p.cat].name)}${p.from ? `, ${period(p)}` : ''}</p><p class="sub">${esc(p.area || '')}${p.area ? ', ' : ''}${esc(state.base.name)}에서 ${fmtDist(dist(state.base, p))}</p>
    <div class="row" style="flex-wrap:wrap;margin-top:4px;column-gap:16px">${safeUrl(p.url) ? `<a class="txt row" target="_blank" rel="noopener" href="${safeUrl(p.url)}">${p.source === 'kakao' ? '카카오맵에서 보기' : '홈페이지'}</a>` : ''}${p.phone ? `<a class="txt row" href="tel:${esc(p.phone)}">${esc(p.phone)}</a>` : ''}</div></div>
    ${isCarStop(p.cat) ? `<div>${tags(p)}${p.cat === 'ev' ? '<p class="sub" style="margin-top:8px">' + (p.hours ? esc(p.hours) + '. ' : '') + '빈자리는 바뀔 수 있으니 출발 전에 확인하세요.</p>' : ''}</div>` : `<div><dl class="facts"><div><dt>추천 나이</dt>${p.ages ? `<dd>${p.ages[0]}~${p.ages[1]}세</dd>` : '<dd class="q">확인 전</dd>'}</div><div><dt>주차</dt>${park}</div>${p.parking === false ? '' : `<div><dt>주차 혼잡도</dt>${known(CROWD[p.crowd])}</div><div><dt>주차 공간</dt>${known(SPACE[p.space])}</div>`}<div><dt>아이의자</dt>${yn(p.chair)}</div><div><dt>수유실</dt>${yn(p.nursing)}</div><div><dt>유모차</dt>${p.rent ? '<dd>대여 가능</dd>' : p.stroller == null ? '<dd class="q">확인 전</dd>' : `<dd>${p.stroller ? '편해요' : '어려워요'}</dd>`}</div><div><dt>공간</dt>${p.indoor == null ? '<dd class="q">확인 전</dd>' : `<dd>${p.indoor ? '실내' : '야외'}</dd>`}</div><div><dt>반려동물</dt>${p.pet == null ? '<dd class="q">확인 전</dd>' : `<dd>${p.pet ? p.petType || '가능' : '함께 못 가요'}</dd>`}</div></dl>
    ${p.kidsNote ? `<p class="sub">아이 편의: ${esc(p.kidsNote)}</p>` : ''}${p.pet && p.petNote ? `<p class="sub">반려동물 안내: ${esc(p.petNote)}</p>` : ''}${p.parkNote ? `<p class="sub">주차 안내: ${esc(p.parkNote)}</p>` : ''}
    <div class="row sp"><span class="sub">${p.reported ? '내가 고친 정보가 들어 있어요' : p.source === 'sample' ? '한국관광공사 자료예요. 추천 나이는 참고용이에요' : p.source === 'public' && FACTS.some(k => p[k]) ? '한국관광공사 자료예요. 가기 전에 한 번 더 확인하세요' : '아직 모인 정보가 없어요'}</span><button class="txt" data-act="report" data-id="${esc(id)}">정보 고치기</button></div></div>`}
    <div>${seg('status', [['wish', '가고 싶어요'], ['been', '가봤어요']], s?.status).replaceAll('<button', `<button data-id="${esc(id)}"`)}
    ${s?.status === 'been' ? `<div class="search" style="margin:10px 0 0"><input data-change="memo" data-id="${esc(id)}" maxlength="80" aria-label="메모" placeholder="다음을 위한 메모 (예: 물놀이 옷 챙기기)" value="${esc(s.memo)}"></div>` : ''}</div>
    <div><h2>이 근처</h2><div class="chips wrap" style="margin-top:10px">${NEAR.map(k => `<button class="chip" data-act="near" data-id="${esc(id)}" data-v="${k}" ${pressed(near === k)}>${k === 'ev' && state.ev === 'tesla' ? '슈퍼차저' : CATS[k].name}</button>`).join('')}</div><div id="near" style="margin-top:8px"></div></div>
    ${p.cat === 'play' ? `<button class="btn line wide" data-act="autofrom" data-id="${esc(id)}">여기서 밥, 카페까지 코스 짜기</button>` : ''}`,
    `<button class="btn line grow" data-act="add" data-id="${esc(id)}" ${inC ? 'disabled' : ''}>${inC ? '코스에 있음' : '코스에 담기'}</button><button class="btn sun grow" data-act="navto" data-id="${esc(id)}">길안내</button>`, { back: ui.stack.length > 1 });
  ui.over = false;
  fillNear(p, near);
}
async function fillNear(p, cat) {
  const seq = ++nearSeq; ui.stack.at(-1).near = cat;
  const box = $('#near'); box.innerHTML = '<p class="sub">찾는 중이에요</p>';
  let list; try { list = await nearby(p, cat); } catch { if (seq === nearSeq) box.innerHTML = '<p class="sub">불러오지 못했어요. 잠시 후 다시 눌러 주세요.</p>'; return; }
  if (seq !== nearSeq) return;
  const parkUrl = `https://map.kakao.com/link/search/${encodeURIComponent(p.name + ' ' + (cat === 'parking' ? '공영주차장' : cat === 'ev' ? '전기차충전소' : CATS[cat].name))}`;
  box.innerHTML = (cat === 'parking' && p.parking === false ? '<p class="note">주차장이 없는 곳이에요. 가까운 주차장에 세우고 걸어가세요.</p>' : '') +
    (list.slice(0, 6).map(n => `<div class="mini">${tile(n.cat)}<button class="grow" data-act="open" data-id="${esc(n.id)}">${esc(n.name)}${isCarStop(n.cat) && (n.cat !== 'parking' || n.source === 'public') ? tags(n) : ''}${n.cat === 'parking' && !n.open && /공영/.test(n.name) ? ' <span class="tag ok">공영</span>' : ''}<small>${fmtDist(n.d)}, ${n.cat === 'ev' || n.cat === 'fuel' ? `차로 약 ${fmtMin(travelMin(n.d, 'car'))}` : `걸어서 약 ${fmtMin(travelMin(n.d, 'walk'))}`}</small></button><button class="ib" data-act="add" data-id="${esc(n.id)}" aria-label="${esc(n.name)} 코스에 담기">${icon('plus')}</button></div>`).join('') || `<p class="sub">가까이에 등록된 ${CATS[cat].name}${cat === 'food' ? '집' : ''} 정보가 없어요.</p>`) +
    `<a class="txt row" target="_blank" rel="noopener" href="${esc(parkUrl)}">카카오맵에서 더 찾기</a>`;
}

function openFilter() {
  const f = ui.filter, ch = (k, v, n) => `<button class="chip" data-act="f" data-k="${k}" data-v="${v}" ${pressed(String(f[k]) === String(v))}>${n}</button>`;
  openSheet('필터', `
    <fieldset class="fg"><legend>아이 나이</legend><div class="chips wrap">${AGES.map(a => ch('age', a[0], a[1])).join('')}</div></fieldset>
    <fieldset class="fg"><legend>주차</legend><div class="chips wrap">${ch('parking', true, '주차 가능')}</div></fieldset>
    <fieldset class="fg"><legend>주차 혼잡도</legend><div class="chips wrap">${ch('crowd', 1, '여유 있는 곳만')}${ch('crowd', 2, '보통까지')}</div></fieldset>
    <fieldset class="fg"><legend>주차 공간</legend><div class="chips wrap">${ch('space', 'wide', '넓은 곳만')}</div></fieldset>
    <fieldset class="fg"><legend>편의</legend><div class="chips wrap">${ch('chair', true, '아이의자')}${ch('nursing', true, '수유실')}${ch('stroller', true, '유모차 대여·편한 곳')}</div></fieldset>
    <fieldset class="fg"><legend>반려동물</legend><div class="chips wrap">${ch('pet', true, '함께 갈 수 있는 곳')}</div></fieldset>
    <fieldset class="fg"><legend>공간</legend><div class="chips wrap">${ch('place', 'in', '실내')}${ch('place', 'out', '야외')}</div></fieldset>
    <label class="check"><input type="checkbox" data-change="unknown" ${f.unknown ? 'checked' : ''}>정보가 없는 곳도 따로 보여 주기</label>`,
    `<button class="btn line" data-act="resetfilter">지우기</button><button class="btn grow" data-act="close">결과 보기</button>`);
}
function openReport(id) {
  const p = getPlace(id), sel = (k, n, opts) => `<label class="row sp"><span>${n}</span><select class="field" name="${k}">${opts.map(([v, t]) => `<option value="${v}" ${String(p[k] ?? '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const yn = [['', '모름'], ['true', '있음'], ['false', '없음']];
  openSheet('정보 고치기', `<p class="sub">직접 확인한 내용을 골라 주세요. 지금은 이 기기에서만 보이고 필터에 바로 반영돼요.</p><form data-form="report" data-id="${esc(id)}" style="display:grid;gap:10px">
    ${sel('chair', '아이의자', yn)}${sel('parking', '주차장', yn)}${sel('crowd', '주차 혼잡도 (자리 찾기)', [['', '모름'], ['1', '여유'], ['2', '보통'], ['3', '혼잡']])}${sel('space', '주차 공간', [['', '모름'], ['wide', '넓음'], ['narrow', '좁음']])}${sel('nursing', '수유실', yn)}${sel('stroller', '유모차 이동', [['', '모름'], ['true', '편해요'], ['false', '어려워요']])}${sel('pet', '반려동물', [['', '모름'], ['true', '함께 갈 수 있어요'], ['false', '함께 못 가요']])}
    <button class="btn wide">저장</button></form>`);
}
function openBase() {
  const spots = [['서울시청', 37.5663, 126.9779], ['잠실역', 37.5133, 127.1001], ['마곡나루역', 37.5667, 126.8274], ['정부과천청사역', 37.4265, 126.9898], ['용인시청', 37.2411, 127.1776]];
  openSheet('어디를 기준으로 찾을까요?', `<button class="btn sun wide" data-act="locate">${icon('pin', 's')}내 위치 사용</button><div class="chips wrap">${spots.map(s => `<button class="chip" data-act="setbase" data-v="${s.join('|')}">${s[0]}</button>`).join('')}</div>`);
}
/* 길안내 */
let navJob;
function openNav(from, list, mode = state.mode) {
  navJob = { from, list, mode };
  const d = list.at(-1), m = mode, pc = device() === 'pc', many = list.length > 1, share = canShare(list);
  const phone = '휴대폰에서 열 수 있어요', only = '카카오에서 찾은 곳은 넘길 수 없어요';
  const start = { car: '바로 안내 시작', transit: '대중교통 길찾기', walk: '도보 길찾기' }[m], last = many ? '마지막 장소까지만 안내해요' : '';
  const google = m === 'transit' || CONFIG.GOOGLE_DRIVING_KR;
  const app = (k, n, sub, color, off) => `<button class="app" data-act="launch" data-v="${k}" ${off ? 'disabled' : ''}><b style="background:${color}">${icon('go', 's')}</b><span>${n}<small>${sub}</small></span></button>`;
  openSheet(`${esc(d.name)}${many ? '까지 전체 코스' : ''}`, `${seg('navmode', Object.entries(MODES).map(([k, n]) => [k, n, k]), m)}
    ${many && m === 'transit' ? '<p class="note">대중교통은 들르는 곳을 한 번에 안내할 수 없어요. 코스에서 구간마다 길안내를 눌러 주세요.</p>' : ''}
    <div style="display:grid;gap:8px">
    ${m === 'car' ? app('kakaonavi', '카카오내비', !kakaoReady ? '카카오 키를 연결하면 열려요' : pc ? phone : last || start, '#ffd84d', !kakaoReady || pc) : ''}
    ${app('kakaomap', '카카오맵', many && m !== 'transit' ? '들르는 곳까지 한 번에' : `${MODES[m]} 길찾기`, '#fee500')}
    ${app('naver', '네이버지도', !share ? only : pc ? 'PC에서는 목적지 검색으로 열려요' : many && m === 'car' ? '들르는 곳까지 바로 안내' : last || start, '#7be0a0', !share)}
    ${m === 'car' ? app('tmap', 'T맵', !share ? only : pc ? phone : last || start, '#9cc3ff', !share || pc) : ''}
    ${app('google', '구글지도', !share ? only : google ? last || start : '한국에서는 아직 대중교통만 안내해요', '#f5b5ac', !share || !google)}</div>
    ${share ? '' : '<p class="sub">카카오 검색 정보는 카카오 앱에서만 길안내에 쓸 수 있어요.</p>'}`);
}
async function launch(k) {
  const { from, list, mode } = navJob, d = list.at(-1), pc = device() === 'pc';
  if (!['kakaomap', 'kakaonavi'].includes(k) && !canShare(list)) return;
  state.heading = pack(list[0]); persist();
  if (k === 'kakaonavi') { try { await startKakaoNavi(d); } catch { return toast('카카오내비를 열지 못했어요. 다른 앱을 골라 주세요'); } }
  else if (k === 'google') window.open(googleUrl(list, mode), '_blank', 'noopener');
  else if (pc) window.open(k === 'naver' ? naverUrl(list, mode) : kakaoMapUrl(from, list, mode), '_blank', 'noopener');
  else {
    const t = setTimeout(() => { if (!document.hidden && confirm('앱이 열리지 않았나요? 설치 화면으로 이동할까요?')) location.href = storeUrl(k); }, 2500);
    document.addEventListener('visibilitychange', () => clearTimeout(t), { once: true });
    location.href = k === 'naver' ? naverUrl(list, mode) : k === 'tmap' ? tmapUrl(d) : kakaoMapUrl(from, list, mode);
  }
  closeSheet(); render();
}

/* ---------- 위치·알림·로그인 ---------- */
function locate() {
  return new Promise(done => {
    if (!navigator.geolocation) { toast('이 브라우저는 위치를 지원하지 않아요'); return done(false); }
    navigator.geolocation.getCurrentPosition(p => {
      state.base = { name: '내 위치', lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), mine: true }; persist(); done(true);
    }, e => { toast(e.code === 1 ? '위치가 차단되어 있어요. 브라우저 설정에서 허용해 주세요' : '위치를 찾지 못했어요. 기준 위치를 직접 골라 주세요'); done(false); }, { timeout: 10000, maximumAge: 60000 });
  });
}
const askNoti = () => openSheet('', `<span class="tile">${icon('bell')}</span><h1>나드리 소식을 알려 드릴까요?</h1><p class="sub">새로운 가볼 곳과 저장한 장소 소식을 보내 드려요. 언제든 끌 수 있어요.</p><button class="btn wide" data-act="noti-yes">알림 받기</button><button class="txt" data-act="noti-no">나중에</button>`, '', { cls: 'ask', lock: true });
const askLoc = () => openSheet('', `<span class="tile">${icon('pin')}</span><h1>지금 계신 곳 근처를 찾아 드릴까요?</h1><p class="sub">현재 위치는 가까운 장소와 거리를 보여 줄 때만 쓰고, 이 기기에만 저장해요.</p><button class="btn wide" data-act="loc-yes">현재 위치 사용</button><button class="txt" data-act="loc-no">직접 고를게요</button>`, '', { cls: 'ask', lock: true });
function finishPrompts() { state.prompted = true; persist(); closeSheet(); render(); }
function showLogin() {
  shell.hidden = true; $('#login').hidden = false;
  $('#login').innerHTML = `<div class="hero"><svg class="road" viewBox="0 0 340 130" aria-hidden="true"><path d="M20 112C95 112 72 40 150 40s52 66 112 66c40 0 48-34 58-62" fill="none" stroke="#1d2b45" stroke-width="20" stroke-linecap="round"/><path d="M20 112C95 112 72 40 150 40s52 66 112 66c40 0 48-34 58-62" fill="none" stroke="#fff" stroke-width="2.500" stroke-dasharray="9 10"/><g stroke="#1d2b45" stroke-width="3"><circle cx="20" cy="112" r="13" fill="#fff"/><circle cx="150" cy="40" r="16" fill="#ff9d7a"/><circle cx="262" cy="106" r="14" fill="#8cc4f5"/><circle cx="320" cy="40" r="17" fill="#fff"/></g></svg>
    <h1>아이와 갈 곳,<br>길안내까지 한 번에</h1><p>놀 곳과 밥집, 주차까지 부모 눈높이로 골라 드려요.</p></div>
    <div class="lb"><button class="btn kko" data-act="login" data-v="kakao">카카오로 시작하기</button><button class="btn line" data-act="login" data-v="google">구글로 시작하기</button>${authReady ? '' : '<p class="sub" style="text-align:center">아직 계정이 연결되지 않아 체험 모드로 들어가요.</p>'}</div>`;
}
async function login(v) {
  if (authReady) { try { await signIn(v); } catch { toast('로그인하지 못했어요. 잠시 후 다시 시도해 주세요'); } return; }
  state.user = { name: '체험 중', trial: true }; persist(); enter();
}
async function load() {
  ui.failed = false; if (['course', 'saved'].includes(ui.tab)) render();
  try {
    await hydrate();
    const lost = state.course.stops.filter(s => !getPlace(s.id)).length;
    if (lost) { state.course.stops = state.course.stops.filter(s => getPlace(s.id)); persist(); toast(`다시 찾지 못한 ${lost}곳을 코스에서 뺐어요`); }
  } catch { ui.failed = true; }
  render();
}
function enter() {
  $('#login').hidden = true; shell.hidden = false; render(); load();
  if (!state.prompted) coverDone.then(askNoti); // 허용 안내가 커버를 가리지 않게
}

/* ---------- 공통 ---------- */
function renderTabs() {
  const n = state.course.stops.length;
  $('#tabs').innerHTML = TABS.map(([k, t, i]) => `<button data-act="tab" data-v="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${icon(i)}<span>${t}</span>${k === 'course' && n ? `<i class="num2">${n}</i>` : ''}${k === 'shop' && ui.tab === 'home' && !ui.shopSeen ? `<i class="bubble">${icon('flame', 's')}</i>` : ''}</button>`).join('');
}
function render() {
  shell.classList.add('split'); shell.classList.toggle('mapmode', ui.map); shell.classList.toggle('findmap', ui.tab === 'find');
  renderTabs(); ({ home: renderHome, search: renderSearch, find: renderFind, course: renderCourse, saved: renderSaved, shop: renderShop, cart: renderCart, me: renderMe })[ui.tab]();
}
function go(tab) {
  ui.y[ui.tab] = scrollY;
  if (tab === 'home') ui.trail = []; else if (tab !== ui.tab) ui.trail = [...ui.trail.filter(t => t !== tab && t !== ui.tab), ui.tab]; // 같은 탭은 한 번만 기억
  show(tab);
}
function show(tab) { ui.tab = tab; ui.map = false; ui.pick = null; render(); scrollTo(0, 0); sync(); }
const reopen = () => { const t = ui.stack.at(-1); if (sheet.open && t) openPlace(t.id, t.near, false); };
function setStatus(id, status) {
  const cur = state.saved[id];
  if (cur?.status === status) delete state.saved[id];
  else state.saved[id] = { memo: '', ...cur, status, date: status === 'been' ? new Date().toLocaleDateString('sv') : '', place: pack(getPlace(id)) };
  persist(); toast(!state.saved[id] ? '저장을 취소했어요' : status === 'been' ? '가본 곳에 남겼어요' : '가고 싶은 곳에 저장했어요');
}

const act = {
  tab: d => go(d.v), rehydrate: () => load(), map: () => { if (!ui.map) ui.y[ui.tab] = scrollY; ui.map = !ui.map; shell.classList.toggle('mapmode', ui.map); paintMap(); if (!ui.map) scrollBack(ui.y[ui.tab]); sync(); },
  cat: d => { ui.cat = d.v; ui.pick = null; keepFilter(); renderFind(); },
  homescope: d => { ui.scope = d.v; renderHome(); }, hottab: d => { ui.hot = d.v; renderHome(); }, homeretry: () => { ui.feed = null; renderHome(); },
  homecat: d => { ui.cat = d.v; keepFilter(); go('find'); }, quick: d => startSearch(d.q), gosearch: () => startSearch(''),
  item: d => openItem(d.id), cart: () => { if (ui.tab === 'cart') return; go('cart'); }, leavecart: () => stepBack(),
  clearcart: () => { if (confirm('장바구니를 모두 비울까요?')) { state.cart = []; persist(); render(); } }, cartput: d => { const on = !inCart(d.id); if (on) countOpen(d.id); setCart(d.id, on); if (sheet.open) openItem(d.id); toast(on ? '장바구니에 담았어요' : '장바구니에서 뺐어요'); },
  cartout: d => { setCart(d.id, false); toast('장바구니에서 뺐어요'); }, toshop: () => { closeSheet(); go('shop'); },
  evkind: d => { state.ev = d.v; persist(); renderFind(); }, fuelkind: d => { state.fuel = d.v; persist(); renderFind(); }, fuelsort: d => { state.fuelSort = d.v; persist(); renderFind(); }, clearq: () => startSearch(''), exactq: () => { ui.exact = true; renderSearch(); }, leavesearch: () => stepBack(), morefound: d => { ui.more[d.v] = true; renderSearch(); }, retry: () => renderFind(),
  open: d => { openPlace(d.id, d.near); }, near: d => { const s = sheet.scrollTop; openPlace(d.id, d.v, false); sheet.scrollTop = s; },
  close: closeSheet, sheetback: () => { ui.stack.pop(); const t = ui.stack.at(-1); openPlace(t.id, t.near, false); },
  bookmark: d => { const s = state.saved[d.id]; if (s?.status === 'been' && !confirm('가본 곳 기록과 메모를 지울까요?')) return; setStatus(d.id, s ? s.status : 'wish'); ui.map ? paintCard() : render(); },
  status: d => { const s = state.saved[d.id]; if (s?.status === 'been' && s.memo && d.v === 'been' && !confirm('가본 곳 기록과 메모를 지울까요?')) return; const y = sheet.scrollTop; setStatus(d.id, d.v); render(); reopen(); sheet.scrollTop = y; },
  filter: openFilter, f: d => { const cur = ui.filter[d.k], v = d.v === 'true' ? true : d.k === 'crowd' ? +d.v : d.v; ui.filter[d.k] = cur === v ? emptyFilter()[d.k] : v; const y = sheet.scrollTop; openFilter(); sheet.scrollTop = y; keepFilter(); renderFind(); },
  resetfilter: () => { ui.filter = emptyFilter(); keepFilter(); if (sheet.open) openFilter(); renderFind(); },
  base: openBase, locate: async () => { if (await locate()) { closeSheet(); render(); toast('내 위치를 기준으로 찾을게요'); } },
  setbase: d => { const [name, lat, lng] = d.v.split('|'); state.base = { name, lat: +lat, lng: +lng, mine: false }; persist(); closeSheet(); render(); },
  arrived: () => { state.heading = null; persist(); renderFind(); }, report: d => openReport(d.id),
  add: d => { if (addStop(getPlace(d.id))) { const y = sheet.scrollTop; if (ui.tab === 'course') renderCourse(); reopen(); sheet.scrollTop = y; } },
  mode: d => { state.mode = d.v; persist(); renderCourse(); }, navmode: d => openNav(navJob.from, navJob.list, d.v),
  navto: d => openNav(state.base, [getPlace(d.id)]), legnav: d => { const s = stops(), i = +d.i; const from = i ? s[i - 1] : state.base; openNav(from, [s[i]], legMode(dist(from, s[i]), state.mode)); }, allnav: () => openNav(state.base, stops()), launch: d => launch(d.v),
  move: d => { const a = state.course.stops, i = +d.i, j = i + +d.v; [a[i], a[j]] = [a[j], a[i]]; persist(); renderCourse(); },
  remove: d => { state.course.stops.splice(+d.i, 1); persist(); render(); },
  clearcourse: () => { if (confirm('담은 장소를 모두 뺄까요?')) { state.course.stops = []; persist(); render(); } },
  optimize: () => { const o = bestOrder(state.base, stops()); state.course.stops = o.map(s => state.course.stops.find(x => x.id === s.id)); persist(); renderCourse(); toast('이동이 가장 짧은 순서로 바꿨어요'); },
  autocourse: () => autoCourse(), autofrom: d => autoCourse(getPlace(d.id)),
  addmeal: () => { const s = stops().find(x => x.cat === 'play') || stops()[0]; openPlace(s.id, 'food'); },
  savedtab: d => { ui.saved = d.v; renderSaved(); }, shoptab: d => { ui.shop = d.v; renderShop(); },
  login: d => login(d.v), logout: async () => { try { await signOut(); } catch { return toast('로그아웃하지 못했어요'); } state.user = null; persist(); ui.tab = 'home'; ui.trail = []; showLogin(); sync(); },
  wipe: () => { if (confirm('저장한 곳, 메모, 코스를 모두 지울까요? 되돌릴 수 없어요.')) { const u = state.user; reset(); state.user = u; state.prompted = true; persist(); ui.filter = emptyFilter(); ui.cat = 'play'; render(); toast('모두 지웠어요'); } },
  allownoti: async () => { await Notification.requestPermission(); renderMe(); },
  'noti-yes': async () => { if ('Notification' in window) { try { await Notification.requestPermission(); } catch {} } askLoc(); }, 'noti-no': askLoc,
  'loc-yes': async () => { await locate(); finishPrompts(); }, 'loc-no': finishPrompts,
};
document.addEventListener('click', e => {
  if (e.target === sheet && state.prompted) return closeSheet();
  const b = e.target.closest('[data-act]'); if (b && !b.disabled) act[b.dataset.act](b.dataset);
});
document.addEventListener('click', e => { const a = e.target.closest('[data-buy]'); if (a) countOpen(a.dataset.buy); });
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.remove(); }, true); // 사진이 없으면 아이콘만
sheet.addEventListener('cancel', e => { if (!state.prompted) e.preventDefault(); else if (ui.stack.length + (ui.over ? 1 : 0) > 1) { e.preventDefault(); stepBack(); } });
sheet.addEventListener('close', () => { if (sheet.open) return; ui.stack = []; ui.over = false; sync(); document.body.append(toastEl); });
document.addEventListener('change', e => {
  const { change: k, i, id } = e.target.dataset, v = e.target.value;
  if (k === 'start' && v) { state.course.start = v; persist(); renderCourse(); }
  if (k === 'stay') { state.course.stops[+i].stayMin = +v; persist(); renderCourse(); }
  if (k === 'age') { state.age = v; ui.filter.age = v; keepFilter(); }
  if (k === 'unknown') { ui.filter.unknown = e.target.checked; keepFilter(); renderFind(); }
  if (k === 'memo' && state.saved[id]) { state.saved[id].memo = v.trim(); persist(); toast('메모를 저장했어요'); if (ui.tab === 'saved') renderSaved(); }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, data = new FormData(f);
  if (f.dataset.form === 'search') startSearch(data.get('q').trim());
  if (f.dataset.form === 'report') {
    const parse = v => v === '' ? null : v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? +v : v, r = {};
    for (const [k, v] of data) r[k] = parse(v);
    if (r.parking === false) r.crowd = r.space = null;
    else if (r.crowd || r.space) r.parking = true; // 혼잡도나 공간을 안다면 주차장이 있는 곳
    state.reports[f.dataset.id] = r; persist(); render(); reopen(); toast('고친 정보를 저장했어요');
  }
});
matchMedia('(min-width:960px)').addEventListener('change', () => paintMap());

(async () => {
  if (authReady) { try { state.user = await currentUser(); persist(); } catch { state.user = null; } }
  if (state.user) enter(); else showLogin();
})();
