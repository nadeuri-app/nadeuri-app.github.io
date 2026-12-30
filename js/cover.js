// 커버 화면: 로고는 index.html에 있어 바로 보이고, 여기서는 광고를 채우고 2.5초 뒤에 치웁니다.
import { AD as REAL } from '../data/cover.js';
import { CONFIG } from './config.js';
// 제휴 전 예시 광고(data/cover.local.js)는 내 컴퓨터에서만 보이고 GitHub에는 올라가지 않습니다.
const AD = REAL || (CONFIG.SERVER ? (await import('../data/cover.local.js').catch(() => null))?.AD : null);
const SHOW = 2500, FADE = 300, cover = document.querySelector('#cover'), box = document.querySelector('#coverad');
if (AD) {
  const a = document.createElement(AD.url ? 'a' : 'div'); a.className = 'ad'; a.style.background = AD.color || '';
  if (AD.url) Object.assign(a, { href: AD.url, target: '_blank', rel: 'noopener sponsored' });
  const put = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; a.append(e); return e; };
  put('span', 'adlabel', AD.label || '광고');
  if (AD.img) a.append(Object.assign(new Image(), { src: AD.img, alt: `${AD.partner} ${AD.title}` }));
  else {
    put('span', 'adwho', AD.partner); put('strong', '', AD.title);
    if (AD.photo) a.append(Object.assign(new Image(), { className: 'adphoto', src: AD.photo, alt: '', width: 940, height: 627 }));
    put('small', '', AD.credit || '');
  }
  box.append(a);
}
export const coverDone = new Promise(done => setTimeout(() => {
  cover.classList.add('off'); setTimeout(() => { cover.remove(); done(); }, FADE);
}, Math.max(0, SHOW - (performance.now() - (performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? performance.now())))));
