const KEY = 'ajang:v1';
const init = () => ({
  user: null, prompted: false, age: '', filter: null, cat: 'play', cart: [],
  base: { name: '서울시청', lat: 37.5663, lng: 126.9779, mine: false },
  mode: 'car', ev: 'all', fuel: 'gas', fuelSort: 'near', heading: null, saved: {}, reports: {},
  course: { start: '10:00', stops: [] },
});
function load() {
  try { return { ...init(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return init(); }
}
export const state = load();
Object.values(state.reports).forEach(r => { delete r.level; }); // 예전 '주차 난이도'는 뜻이 모호해 쓰지 않음
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
export function reset() { Object.assign(state, init()); save(); }
