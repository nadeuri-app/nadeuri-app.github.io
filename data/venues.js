// 아이와 갈 만한 곳. 좌표와 홈페이지는 OpenStreetMap, 편의 정보는 한국관광공사 자료(2026-12-30 조회)입니다.
// ages(추천 나이)와 stay(머무는 시간)는 참고용으로 정한 값입니다. 적지 않은 편의 정보는 '모름'입니다.
const v = (id, name, lat, lng, area, ages, indoor, stay, a, desc, url) => ({
  id, name, cat: 'play', lat, lng, area, ages, indoor, stay, desc, url, source: 'sample', checked: null,
  chair: null, parking: null, crowd: null, space: null, nursing: null, stroller: null, rent: null, ...a,
});
export const VENUES = [
  v('sangsang', '서울상상나라', 37.550664, 127.077524, '서울 광진구', [1, 9], true, 120, { parking: true, nursing: true, rent: true }, '만지고 뛰면서 노는 체험형 어린이 박물관', 'https://seoulchildrensmuseum.org/'),
  v('childrenpark', '서울어린이대공원', 37.548942, 127.082015, '서울 광진구', [0, 12], false, 150, { parking: true, nursing: true, rent: true }, '동물원과 놀이터, 넓은 잔디밭이 한곳에', 'https://www.sisul.or.kr/open_content/childrenpark/'),
  v('kidscience', '국립어린이과학관', 37.581947, 126.997368, '서울 종로구', [3, 10], true, 120, { parking: true, nursing: true, rent: true }, '창경궁 옆, 몸으로 배우는 과학 놀이터'),
  v('museum', '국립중앙박물관', 37.523967, 126.980325, '서울 용산구', [3, 13], true, 120, { parking: true, nursing: true, rent: true }, '어린이박물관과 거울못 산책을 함께', 'https://www.museum.go.kr/'),
  v('folkmuseum', '국립민속박물관', 37.581588, 126.979058, '서울 종로구', [3, 11], true, 90, {}, '옛이야기를 따라가는 어린이박물관', 'https://www.nfm.go.kr/'),
  v('lotteworld', '롯데월드 어드벤처', 37.511077, 127.098191, '서울 송파구', [3, 13], true, 240, { parking: true, rent: true }, '비 오는 날도 괜찮은 실내 놀이공원'),
  v('aquarium', '롯데월드 아쿠아리움', 37.513647, 127.105149, '서울 송파구', [0, 10], true, 90, { parking: true, nursing: true }, '벨루가와 펭귄을 가까이에서'),
  v('dreamforest', '북서울꿈의숲', 37.6205, 127.042, '서울 강북구', [0, 12], false, 120, { parking: true, rent: true }, '언덕 잔디밭과 사슴 구경, 여름엔 물놀이'),
  v('seoulforest', '서울숲', 37.54463, 127.037377, '서울 성동구', [0, 12], false, 120, { parking: true, rent: true }, '유모차 밀기 좋은 길과 큰 놀이터'),
  v('botanic', '서울식물원', 37.571066, 126.832783, '서울 강서구', [0, 12], true, 100, { parking: true, nursing: true, rent: true }, '겨울에도 따뜻한 온실 산책'),
  v('aviation', '국립항공박물관', 37.556647, 126.808464, '서울 강서구', [4, 13], true, 100, { parking: true, nursing: true, rent: true }, '비행기 좋아하는 아이라면', 'https://www.aviation.or.kr'),
  v('seoulscience', '서울시립과학관', 37.64205, 127.077329, '서울 노원구', [6, 13], true, 120, {}, '직접 돌려 보고 만드는 과학 전시', 'https://science.seoul.go.kr/'),
  v('gwacheon', '국립과천과학관', 37.43853, 127.005541, '경기 과천시', [3, 13], true, 180, { parking: true, nursing: true, rent: true }, '하루가 모자란 큰 과학관, 유아 공간도 따로', 'http://www.sciencecenter.go.kr/'),
  v('grandpark', '서울대공원', 37.433935, 127.011384, '경기 과천시', [0, 13], false, 180, { parking: true, nursing: true, rent: true }, '코끼리열차 타고 동물원까지'),
  v('everland', '에버랜드', 37.292009, 127.203544, '경기 용인시', [2, 13], false, 300, { parking: true, nursing: true, rent: true }, '놀이기구와 동물, 계절 꽃 축제', 'https://www.everland.com/web/everland/main.html'),
  v('folkvillage', '한국민속촌', 37.259587, 127.120569, '경기 용인시', [2, 13], false, 180, { parking: true, nursing: true, rent: true }, '전통 놀이와 공연을 보며 천천히 걷기'),
];
