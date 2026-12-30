// 외부 서비스 키를 넣는 곳입니다. 비어 있으면 체험 모드로 동작합니다.
// 아래 값은 브라우저에 공개되어도 되는 키만 넣으세요. (REST 키, service_role 키는 금지)
export const CONFIG = {
  APP_NAME: '나드리',
  // 서버(server.js)가 있으면 true. GitHub Pages에는 서버가 없어 open/ 자료 묶음을 씁니다. 주소 끝에 ?static 을 붙이면 내 컴퓨터에서도 시험할 수 있습니다.
  SERVER: ['localhost', '127.0.0.1'].includes(location.hostname) && !new URLSearchParams(location.search).has('static'),
  KAKAO_JS_KEY: '2d6a72e90ed85d237c76ec3c99c5cd5c',        // 카카오 개발자 콘솔 > JavaScript 키 (지도, 장소 검색, 카카오내비)
  GOOGLE_DRIVING_KR: false, // 구글지도가 한국 자동차·도보 길안내를 시작하면 true
  SUPABASE_URL: '',        // 구글·카카오 로그인
  SUPABASE_ANON_KEY: '',
  AFFILIATE: false,        // 쿠팡파트너스 등 수수료 링크를 쓰기 시작하면 true (대가성 문구 표시)
};
