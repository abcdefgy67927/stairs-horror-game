# STAIRS

PC 브라우저용 한국어 1인칭 3D 생존 공포 게임. 100층에서 80층까지 계단으로 내려가는 데모.

## 실행
Node.js 환경에서 `npm install` 후 `npm run dev`. 정적 배포는 `npm run build` 후 dist 폴더 사용.

방향키 또는 WASD 이동, 마우스 시점, Shift 달리기, Ctrl 웅크리기, Enter/E 상호작용, Space/F 손전등 및 저항, 숫자 1~4 선택, 좌클릭 사용, Backspace 버리기, Esc 일시정지.

Google AI Studio에서 초기 UI, 상태 타입, 이벤트 버스를 생성한 뒤 Codex에서 실제 Three.js 게임과 연결했다. Hunyuan3D 거미 모델, Blender의 보행·착지 애니메이션, 제공받은 배경·텍스처·UI 자료를 사용했다.

## 확인
브라우저 자체 테스트: 99층 이동·충돌·양쪽 계단 왕복, 자동 달리기, 아이템, 24/25% 저항, 거미 로딩·추격·계단 진입·3개 층 파괴 및 매복, 재시작, 100~80층 연속 계단 경로 및 엔딩.

