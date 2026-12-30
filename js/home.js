// 메인 탭 화면 조각. 자료가 없는 칸은 지어내지 않고 숨깁니다.
import { icon } from './icons.js';
import { fmtDist } from './geo.js';
import { CATS } from './places.js';
import { CONFIG } from './config.js';
import { PRODUCTS } from '../data/products.js';
import { DEALS, DEAL_PAGES, SEASON } from '../data/deals.js';
import { art, artBg } from '../data/art.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rel = CONFIG.AFFILIATE ? 'noopener sponsored' : 'noopener';
const md = s => { const [, m, d] = s.split('-'); return `${+m}월 ${+d}일`; };
const endOf = s => Date.parse(`${s}T23:59:59+09:00`);
export function left(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), two = n => String(n).padStart(2, '0');
  const d = Math.floor(s / 86400);
  return `${d ? `${d}일 ` : ''}${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}
export const period = p => p.from === p.to ? md(p.from) : `${md(p.from)} ~ ${md(p.to)}`;
const img = p => `<img src="${esc(p.img)}" alt="" loading="lazy" ${p.nd ? 'class="whole"' : ''}>`;
const count = until => `<span class="count">끝나기까지 <b data-until="${until}">${left(until - Date.now())}</b></span>`;

function festCard(p) {
  const end = endOf(p.to), started = Date.now() >= Date.parse(`${p.from}T00:00:00+09:00`);
  const when = !started ? `<span class="count">${md(p.from)} 시작</span>` : end - Date.now() < 14 * 864e5 ? count(end) : `<span class="count">${md(p.to)}까지</span>`;
  return `<button class="slide" data-act="open" data-id="${esc(p.id)}"><span class="shot">${img(p)}</span>
    <span class="cap"><span class="when"><b>${started ? '지금 열려요' : '곧 열려요'}</b>${when}</span><strong>${esc(p.name)}</strong><span>${esc((p.area || '').split(' ').slice(0, 2).join(' '))}, ${fmtDist(p.d)}</span></span></button>`;
}
const dealCard = d => `<a class="slide" target="_blank" rel="${rel}" href="${esc(d.url)}"><span class="shot" style="background:${artBg(d.art)}">${d.img ? `<img src="${esc(d.img)}" alt="">` : art(d.art)}</span>${d.badge ? `<span class="badge">${esc(d.badge)}</span>` : ''}
    <span class="cap">${d.until ? count(Date.parse(d.until)) : ''}<strong>${esc(d.title)}</strong><span>${esc(d.sub)}</span></span></a>`;

const placeRow = p => `<li><button class="rank" data-act="open" data-id="${esc(p.id)}"><span class="thumb c-${p.cat}">${icon(p.cat)}${p.img ? img(p) : ''}</span>
    <span class="grow"><strong>${esc(p.name)}</strong><small>${esc([p.desc, fmtDist(p.d)].filter(Boolean).join(', '))}</small><small>${esc((p.area || '').split(' ').slice(0, 3).join(' '))}</small></span></button></li>`;
const itemRow = p => `<li><button class="rank" data-act="item" data-id="${p.id}"><span class="thumb" style="background:${artBg(p.id)}">${art(p.id)}</span><span class="grow"><strong>${esc(p.name)}</strong><small>${esc(p.why)}</small><small>${esc(p.age)}</small></span></button></li>`;

export function homeView({ feed, failed, scope, hot, actions, baseName }) {
  const trip = scope !== 'item', item = scope !== 'trip';
  const pill = (v, n) => `<button data-act="homescope" data-v="${v}" aria-pressed="${scope === v}" ${v === 'all' ? 'aria-label="전체"' : ''}>${n}</button>`;
  const deals = DEALS.filter(d => !d.until || Date.parse(d.until) > Date.now());
  const slides = [...(item ? deals.map(dealCard) : []), ...(trip ? (feed?.festivals || []).map(festCard) : [])];
  const tab = scope === 'item' ? 'item' : scope === 'trip' && hot === 'item' ? 'play' : hot;
  const items = [...PRODUCTS].map(p => ({ ...p, hot: feed?.items?.[p.id] || 0 })).sort((a, b) => b.hot - a.hot);
  const rows = { stay: feed?.stays, play: feed?.places, item: items }[tab] || [];
  const tabs = [...(trip ? [['stay', '숙소'], ['play', '장소']] : []), ...(item ? [['item', '아이템']] : [])];
  const near = tab === 'item' ? '' : `${esc(baseName)} 주변에서 `, seen = rows.slice(0, 10).filter(p => p.hot).length, base = { item: '기본 순서로', stay: '편의 정보가 등록된 가까운 숙소로', play: '가까운 아이 시설로' }[tab];
  const rankNote = !CONFIG.SERVER ? (tab === 'item' ? '나이에 맞춰 고른 육아 꿀템이에요.' : `${near}${base.replace(/로$/, '')}부터 보여 드려요.`) : !seen && rows.length ? `아직 열어 본 기록이 없어 ${base.replace(/로$/, '부터')} 보여 드려요. 기록이 쌓이면 인기 순서로 바뀌어요.` : `${near}최근 7일 동안 많이 열어 본 순서예요.${seen && seen < Math.min(rows.length, 10) ? ` ${seen + 1}위부터는 ${base} 채웠어요.` : ''}`;
  const wait = !feed && !failed;
  return `<header class="top"><div class="scope">${pill('all', '<img src="icon.svg" alt="" width="30" height="30">')}${pill('trip', '여행')}${pill('item', '용품')}</div>${actions}</header>
    <h1 class="vh">나드리 메인</h1>
    ${trip ? `<div class="chips soft">${SEASON(new Date().getMonth() + 1).map(q => `<button class="chip" data-act="quick" data-q="${q}">${q}</button>`).join('')}</div>` : ''}
    ${slides.length ? `<div class="slides" tabindex="0" role="group" aria-label="${deals.length ? '특가와 축제' : '가까운 축제'}">${slides.join('')}</div>` : wait && trip ? '<div class="slides"><div class="slide wait"></div><div class="slide wait"></div></div>' : ''}
    ${trip ? `<div class="cats">${['play', 'food', 'cafe', 'stay', 'parking', 'ev', 'fuel'].map(k => `<button data-act="homecat" data-v="${k}"><span class="tile c-${k}">${icon(k)}</span>${{ ev: '충전소' }[k] || CATS[k].name}</button>`).join('')}</div>` : ''}
    ${item ? `<section class="sec"><h2>오늘의 특가</h2>${CONFIG.AFFILIATE ? '<p class="sub">이 링크로 구매하면 일정액의 수수료를 받을 수 있어요.</p>' : ''}<div class="deals">${DEAL_PAGES.map(d => `<a target="_blank" rel="${rel}" href="${esc(d.url)}"><span class="tile" style="background:${d.color}">${icon('flame')}</span><span><strong>${esc(d.name)}</strong><small>${esc(d.sub)}</small></span></a>`).join('')}</div></section>` : ''}
    <section class="sec"><h2>${CONFIG.SERVER ? '실시간 인기' : '추천'}</h2><p class="sub">${rankNote}</p>
      ${tabs.length > 1 ? `<div class="seg" style="margin-top:12px">${tabs.map(([v, n]) => `<button data-act="hottab" data-v="${v}" aria-pressed="${tab === v}">${n}</button>`).join('')}</div>` : ''}
      ${rows.length ? `<ol class="ranks">${rows.slice(0, 10).map(tab === 'item' ? itemRow : placeRow).join('')}</ol>`
      : wait ? '<p class="sub" style="padding:24px 0">불러오는 중이에요</p>' : `<div class="empty"><p class="sub">${failed ? '정보를 불러오지 못했어요.' : '주변 30~80km 안에 보여 줄 곳이 없어요.'}</p><button class="btn line sm" data-act="${failed ? 'homeretry' : 'base'}">${failed ? '다시 시도' : '기준 위치 바꾸기'}</button></div>`}</section>
    ${trip ? '<p class="sub sec">사진과 정보: 한국관광공사. 축제 일정은 바뀔 수 있으니 가기 전에 확인하세요.</p>' : ''}`;
}
