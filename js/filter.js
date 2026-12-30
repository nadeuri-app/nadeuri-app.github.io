export const AGES = [['0', '0~1세', 0, 1], ['2', '2~3세', 2, 3], ['4', '4~6세', 4, 6], ['7', '7~9세', 7, 9], ['10', '10세 이상', 10, 13]];
export const emptyFilter = () => ({ age: '', chair: false, parking: false, crowd: 0, space: '', nursing: false, stroller: false, pet: false, place: '', unknown: true });
export const countFilter = f => ['age', 'chair', 'parking', 'crowd', 'space', 'nursing', 'stroller', 'pet', 'place'].filter(k => f[k]).length;
// 'yes' 조건 확인됨 · 'unknown' 정보가 없어 모름 · 'no' 조건에 맞지 않음
export function check(p, f) {
  const r = [];
  const need = v => r.push(v == null ? 'unknown' : v ? 'yes' : 'no');
  if (f.age) { const a = AGES.find(x => x[0] === f.age); need(p.ages && (p.ages[0] <= a[3] && p.ages[1] >= a[2])); }
  for (const k of ['chair', 'nursing', 'pet']) if (f[k]) need(p[k]);
  if (f.stroller) need(p.rent || p.stroller);
  if (f.parking) need(p.parking);
  if (f.crowd) need(p.parking === false ? false : p.crowd == null ? null : p.crowd <= f.crowd);
  if (f.space) need(p.parking === false ? false : p.space == null ? null : p.space === f.space);
  if (f.place) need(p.indoor == null ? null : p.indoor === (f.place === 'in'));
  return r.includes('no') ? 'no' : r.includes('unknown') ? 'unknown' : 'yes';
}
