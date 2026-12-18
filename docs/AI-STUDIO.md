# AI Studio 작업 기록
2026-12-18 Google AI Studio Gemini 4 Hydrogen, 초기 앱 STAIRS 생성.
프로젝트: https://aistudio.google.com/apps/3f90e9d5-0460-4dda-8421-e51131b2f1f8
실제 프롬프트:
STAIRS라는 PC 브라우저용 1인칭 3D 생존 공포 웹게임의 기본 프로젝트를 제작해 주세요. Vite, Three.js, TypeScript, 정적 웹사이트 빌드. 밤 11시 초대형 크루즈선 100층 타워에서 정전이 발생하고 거미 괴물을 피해 80층까지 실제 계단으로 내려갑니다. 이번 단계는 한국어 메인 메뉴(게임 시작, 조작법, 설정), 일반 WASD/간편 방향키 기본 선택과 추격 자동 달리기, HUD(좌상단 층수, 좌하단 체력·스태미나, 중앙 하단 4칸 인벤토리, 우하단 손전등 배터리, 중앙 조준점 및 상호작용 안내), 일시정지/설정(감도, 소리, 모드), 사망/엔딩(도달 층, 생존 시간, 획득 아이템, 탈출 횟수) 구현에 집중합니다. 어두운 네이비, 아이보리, 금색, 반투명 검정. 게임 상태 단일 GameState(phase,floor,hp,stamina,battery,inventory,selectedSlot,spiderState,settings), UI 입력 START,PAUSE,RESUME,INTERACT,USE,DROP,RESIST,RESTART 이벤트. UI와 Three.js 게임 로직을 모듈 분리하고 UI는 상태를 구독하며 실제 상태와 연결. 손전등 기본 지급, 건전지 최대4개 +25%p, 붕대 최대3개 +30HP, 열쇠 1개. 외부 에셋 경로 public/assets. 게임 화면은 한국어, 제목만 STAIRS. 기본 99층의 렌더링 테스트 환경도 넣고 앱 GPT(Codex)가 이후 기존 에셋, 실제 100~80층 맵 및 충돌 AI를 통합할 수 있게 해주세요. 실행 중 AI API나 서버, 인증, DB가 필요 없는 정적 웹앱이어야 합니다.

Codex 통합: 다운로드한 AI Studio의 UIManager, 타입과 상태 스토어 및 CSS를 가져와 데이터 모델을 연결했다. 기존 입력 코드와 메시를 적용하고, 실제 계단·물리 위치·충돌·인벤토리·추격·엔딩을 구현했다.
검증: 최초 추격 테스트에서 시작 위치가 가구와 가까워 실패했고 출현 위치를 안전한 공간으로 변경한 후 통과했다. 계단의 두 이동 방향을 층별로 동일한 위치로 조정하여 20회 연속 통과를 검증했다.
