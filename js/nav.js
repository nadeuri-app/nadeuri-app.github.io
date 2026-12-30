// 길안내 앱 연결. 규격 출처: 카카오맵 URL Scheme, Kakao.Navi, 네이버지도 URL Scheme, Google Maps URLs
import { CONFIG } from './config.js';
const enc = s => encodeURIComponent(String(s).replace(/[,/]/g, ' '));
export const device = () => /Android/i.test(navigator.userAgent) ? 'android'
  : (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) ? 'ios' : 'pc';
const point = p => `${enc(p.name)},${p.lat},${p.lng}`, ll = p => `${p.lat},${p.lng}`;

// 카카오 검색으로 받은 이름·좌표는 카카오 정책상 다른 회사 지도에 넘길 수 없습니다.
// 근거: https://devtalk.kakao.com/t/152983 , https://devtalk.kakao.com/t/153866
export const canShare = list => list.every(p => p.source !== 'kakao');

export function kakaoMapUrl(from, stops, mode, dev = device()) {
  const list = mode === 'transit' ? stops.slice(-1) : stops; // 대중교통은 경유지 불가
  if (dev === 'pc') return `https://map.kakao.com/link/by/${{ car: 'car', transit: 'traffic', walk: 'walk' }[mode]}/${[from, ...list].map(point).join('/')}`;
  const via = list.slice(0, -1).slice(0, 5).map((p, i) => `vp${i ? i + 1 : ''}=${ll(p)}`);
  const q = [`sp=${ll(from)}`, ...via, `ep=${ll(list.at(-1))}`, `by=${{ car: 'car', transit: 'publictransit', walk: 'foot' }[mode]}`].join('&');
  return `kakaomap://route?${q}`;
}
export function naverUrl(stops, mode, dev = device()) { // 출발지를 빼면 현재 위치에서 시작
  const d = stops.at(-1), via = mode === 'car' ? stops.slice(0, -1).slice(0, 5) : [];
  if (dev === 'pc') return `https://map.naver.com/p/search/${enc(d.name)}`;
  const q = [...via.flatMap((v, i) => [`v${i + 1}lat=${v.lat}`, `v${i + 1}lng=${v.lng}`, `v${i + 1}name=${enc(v.name)}`]),
    `dlat=${d.lat}`, `dlng=${d.lng}`, `dname=${enc(d.name)}`, `appname=${encodeURIComponent(location.origin)}`].join('&');
  const path = `${{ car: 'navigation', transit: 'route/public', walk: 'route/walk' }[mode]}?${q}`;
  return dev === 'android'
    ? `intent://${path}#Intent;scheme=nmap;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;package=com.nhn.android.nmap;end`
    : `nmap://${path}`;
}
export const tmapUrl = d => `tmap://route?rGoName=${enc(d.name)}&rGoX=${d.lng}&rGoY=${d.lat}`;
export const googleUrl = (stops, mode) => {
  const via = mode === 'transit' ? [] : stops.slice(0, -1).slice(0, 3);
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(ll(stops.at(-1)))}${via.length ? `&waypoints=${encodeURIComponent(via.map(ll).join('|'))}` : ''}&travelmode=${{ car: 'driving', transit: 'transit', walk: 'walking' }[mode]}&dir_action=navigate`;
};

const STORE = {
  kakaomap: { ios: 'https://apps.apple.com/kr/app/id304608425', android: 'https://play.google.com/store/apps/details?id=net.daum.android.map' },
  naver: { ios: 'https://apps.apple.com/kr/app/id311867728', android: 'https://play.google.com/store/apps/details?id=com.nhn.android.nmap' },
  tmap: { ios: 'https://apps.apple.com/kr/app/id431589174', android: 'https://play.google.com/store/apps/details?id=com.skt.tmap.ku' },
};
export const storeUrl = app => STORE[app]?.[device()];

let sdk;
export async function startKakaoNavi(d) {
  sdk ??= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.8.0/kakao.min.js';
    s.onload = ok; s.onerror = () => { sdk = null; no(new Error('sdk')); };
    document.head.append(s);
  });
  await sdk;
  if (!window.Kakao.isInitialized()) window.Kakao.init(CONFIG.KAKAO_JS_KEY);
  window.Kakao.Navi.start({ name: d.name, x: d.lng, y: d.lat, coordType: 'wgs84' });
}
