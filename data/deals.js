// 메인 탭의 특가. 실제로 확인한 특가만 넣으세요. until이 지나면 자동으로 사라집니다.
// 예) { title: '아기 과일 퓌레', sub: '세트 무료배송', badge: '1팩 2,300원', art: 'f2', img: '', url: 'https://...', until: '2027-01-05T23:59:59+09:00' }
export const DEALS = [];
// 쇼핑몰의 매일 특가 화면
export const DEAL_PAGES = [
  { name: '쿠팡 골드박스', sub: '오늘의 특가 보기', color: '#ffe1d6', url: 'https://pages.coupang.com/p/121237' },
  { name: '네이버 오늘끝딜', sub: '24시간 특가 보기', color: '#d9f3e2', url: 'https://shopping.naver.com/promotion' },
];
// 달마다 바뀌는 추천 검색어
export const SEASON = m => m === 12 || m <= 2 ? ['눈썰매', '온천', '어린이박물관', '아쿠아리움', '스케이트'] : m <= 5 ? ['동물원', '수목원', '체험농장', '어린이박물관', '목장']
  : m <= 8 ? ['워터파크', '물놀이', '계곡', '아쿠아리움', '해수욕장'] : ['휴양림', '목장', '수목원', '과학관', '체험마을'];
