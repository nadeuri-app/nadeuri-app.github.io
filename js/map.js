// 앱 자체 지도. OpenStreetMap 자료를 앱 색상으로 그립니다. (vendor/app-map/style.json)
const POI = ['poi_r1', 'poi_r7', 'poi_r20', 'poi_transit'];
let impl, tapped, picked;
const kindOf = c => /restaurant|fast_food|food_court|bakery/.test(c) ? 'food' : /cafe|ice_cream/.test(c) ? 'cafe'
  : /lodging|hotel|campsite/.test(c) ? 'stay' : /parking/.test(c) ? 'parking' : /charging/.test(c) ? 'ev' : /fuel/.test(c) ? 'fuel'
  : /park|playground|museum|zoo|attraction|theme|aquarium|garden|swimming|library|gallery|stadium|castle/.test(c) ? 'play' : 'spot';

async function create(el) {
  if (!window.maplibregl) {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'vendor/maplibre/maplibre-gl.css' }));
    await new Promise((onload, onerror) => document.head.append(Object.assign(document.createElement('script'), { src: 'vendor/maplibre/maplibre-gl.js', onload, onerror })));
  }
  const m = new maplibregl.Map({ container: el, style: 'vendor/app-map/style.json', center: [126.9779, 37.5663], zoom: 12, minZoom: 5,
    dragRotate: false, pitchWithRotate: false, attributionControl: false, localIdeographFontFamily: '"Pretendard Variable","Apple SD Gothic Neo","Malgun Gothic",sans-serif',
    locale: { 'NavigationControl.ZoomIn': '확대', 'NavigationControl.ZoomOut': '축소' } });
  m.touchZoomRotate.disableRotation();
  m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  m.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-left');
  await new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('map')), 20000);
    m.once('load', () => { clearTimeout(t); ok(); });
  });
  m.addSource('course', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  m.addLayer({ id: 'course', type: 'line', source: 'course', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#1d2b45', 'line-width': 4, 'line-dasharray': [0.1, 2] } });
  const hits = p => m.queryRenderedFeatures([[p.x - 16, p.y - 16], [p.x + 16, p.y + 16]], { layers: POI }).filter(f => f.properties.name);
  m.on('click', e => {
    const far = f => { const q = m.project(f.geometry.coordinates); return Math.hypot(q.x - e.point.x, q.y - e.point.y); };
    const f = hits(e.point).filter(f => f.geometry.type === 'Point').sort((a, b) => far(a) - far(b))[0];
    const [lng, lat] = f ? f.geometry.coordinates : [e.lngLat.lng, e.lngLat.lat];
    tapped?.({ name: f ? f.properties['name:ko'] || f.properties.name : '', cat: f ? kindOf(`${f.properties.class} ${f.properties.subclass}`) : 'spot', lat: +lat.toFixed(6), lng: +lng.toFixed(6) });
  });
  m.on('mousemove', e => { m.getCanvas().style.cursor = hits(e.point).length ? 'pointer' : ''; });
  return { m, marks: [] };
}
const mark = (m, p) => {
  const box = document.createElement('div'); box.innerHTML = p.html; box.title = p.name;
  if (p.click) { box.tabIndex = 0; box.setAttribute('role', 'button'); box.setAttribute('aria-label', p.name); box.onclick = e => { e.stopPropagation(); p.click(); }; box.onkeydown = e => { if (e.key === 'Enter') p.click(); }; }
  return new maplibregl.Marker({ element: box }).setLngLat([p.lng, p.lat]).addTo(m);
};
export async function drawMap(el, pins, line, onTap, near = false) { // near: 가까운 곳 위주로 확대
  tapped = onTap;
  impl ??= create(el).catch(e => { impl = null; el.replaceChildren(); throw e; });
  const s = await impl, m = s.m;
  m.resize(); s.marks.forEach(x => x.remove()); s.marks = pins.map(p => mark(m, p));
  m.getSource('course').setData({ type: 'FeatureCollection', features: line ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line.map(p => [p.lng, p.lat]) } }] : [] });
  if (pins.length) {
    const b = new maplibregl.LngLatBounds(); pins.slice(0, near ? 9 : undefined).forEach(p => b.extend([p.lng, p.lat]));
    m.fitBounds(b, { padding: el.clientHeight < 420 ? { top: 48, bottom: 52, left: 40, right: 40 } : { top: 60, bottom: 150, left: 50, right: 50 }, maxZoom: 15.5, animate: false });
  }
}
export async function pickOnMap(p) { // 눌러서 고른 곳 표시
  if (!impl) return; const { m } = await impl;
  picked?.remove(); picked = p ? mark(m, p) : null;
}
