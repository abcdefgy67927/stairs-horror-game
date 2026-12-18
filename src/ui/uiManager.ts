import { gameStore, loadTotalEscapes } from '../state/gameStore';
import { ControlMode, GameState, ItemId } from '../types/game';

type MenuSubView = 'main' | 'controls' | 'settings';

function formatTime(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getItemSvg(id: ItemId): string { return `<img class="w-8 h-8 object-contain" src="/assets/ui/${id === 'battery' ? 'cells' : id}.png" alt="" />`; }
function getSpiderStateLabel(state: GameState['spiderState']): {
  text: string;
  tone: string;
} {
  switch (state) {
    case 'chase':
      return { text: '추격 중', tone: 'text-[#ff7869]' };
    case 'attack':
      return { text: '습격 중', tone: 'text-[#ff5c4d]' };
    case 'alert':
      return { text: '주변 경계', tone: 'text-[#e0bc70]' };
    case 'stunned':
      return { text: '경직 상태', tone: 'text-[#b9b1a2]' };
    default:
      return { text: '배회 중', tone: 'text-[#b9b1a2]' };
  }
}

export class UIManager {
  private root: HTMLElement;
  private menuSubView: MenuSubView = 'main';
  private pauseShowSettings = false;
  private unsubscribe: () => void;
  private lastRenderKey = '';

  constructor(root: HTMLElement) {
    this.root = root;
    this.bindRootClicks();
    this.unsubscribe = gameStore.subscribe((state) => this.render(state));
  }

  private bindRootClicks(): void {
    this.root.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest<HTMLElement>('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;

      switch (action) {
        case 'start':
          this.menuSubView = 'main';
          this.pauseShowSettings = false;
          gameStore.dispatch({ type: 'START' });
          break;
        case 'open-controls':
          this.menuSubView = 'controls';
          this.forceRender();
          break;
        case 'open-settings':
          this.menuSubView = 'settings';
          this.forceRender();
          break;
        case 'back-menu-sub':
          this.menuSubView = 'main';
          this.forceRender();
          break;
        case 'pause':
          this.pauseShowSettings = false;
          gameStore.dispatch({ type: 'PAUSE' });
          break;
        case 'resume':
          this.pauseShowSettings = false;
          gameStore.dispatch({ type: 'RESUME' });
          break;
        case 'toggle-pause-settings':
          this.pauseShowSettings = !this.pauseShowSettings;
          this.forceRender();
          break;
        case 'restart':
          this.pauseShowSettings = false;
          gameStore.dispatch({ type: 'RESTART' });
          break;
        case 'return-menu':
          this.menuSubView = 'main';
          this.pauseShowSettings = false;
          gameStore.dispatch({ type: 'RETURN_MENU' });
          break;
        case 'interact':
          gameStore.dispatch({ type: 'INTERACT' });
          break;
        case 'use-selected':
          gameStore.dispatch({ type: 'USE' });
          break;
        case 'drop-selected':
          gameStore.dispatch({ type: 'DROP' });
          break;
        case 'resist':
          gameStore.dispatch({ type: 'RESIST' });
          break;
        case 'select-slot': {
          const idx = Number(btn.dataset.slot ?? 0);
          gameStore.dispatch({ type: 'SELECT_SLOT', slotIndex: idx });
          break;
        }
        case 'set-control-mode': {
          const mode = btn.dataset.mode as ControlMode;
          if (mode === 'standard' || mode === 'simple') {
            gameStore.dispatch({
              type: 'UPDATE_SETTINGS',
              settings: { controlMode: mode },
            });
          }
          break;
        }
        case 'toggle-auto-sprint': {
          const cur = gameStore.getState().settings.autoSprintOnChase;
          gameStore.dispatch({
            type: 'UPDATE_SETTINGS',
            settings: { autoSprintOnChase: !cur },
          });
          break;
        }
      }
    });

    this.root.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement | null;
      if (!target || !target.dataset.setting) return;
      const key = target.dataset.setting;
      if (key === 'sensitivity') {
        gameStore.dispatch({
          type: 'UPDATE_SETTINGS',
          settings: { sensitivity: Number(target.value) },
        });
      } else if (key === 'volume') {
        gameStore.dispatch({
          type: 'UPDATE_SETTINGS',
          settings: { volume: Number(target.value) },
        });
      }
    });
  }

  private forceRender(): void {
    this.lastRenderKey = '';
    this.render(gameStore.getState());
  }

  private buildSettingsMarkup(state: GameState): string {
    const { sensitivity, volume, controlMode, autoSprintOnChase } =
      state.settings;
    return `
      <div class="space-y-5">
        <div>
          <div class="flex items-center justify-between text-sm mb-2">
            <span class="text-[#f4efe6] font-medium">기본 조작 방식</span>
            <span class="text-xs text-[#b9b1a2]">${controlMode === 'standard' ? '일반 (WASD + 마우스)' : '간편 (방향키)'}</span>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-action="set-control-mode"
              data-mode="standard"
              class="px-3 py-2.5 text-sm font-medium rounded border transition-colors whitespace-nowrap ${
                controlMode === 'standard'
                  ? 'bg-[#c9a252] text-[#080e1a] border-[#e0bc70]'
                  : 'bg-[#080e1a]/70 text-[#f4efe6] border-[#c9a252]/25 hover:border-[#c9a252]/60'
              }"
            >
              일반 (WASD)
            </button>
            <button
              type="button"
              data-action="set-control-mode"
              data-mode="simple"
              class="px-3 py-2.5 text-sm font-medium rounded border transition-colors whitespace-nowrap ${
                controlMode === 'simple'
                  ? 'bg-[#c9a252] text-[#080e1a] border-[#e0bc70]'
                  : 'bg-[#080e1a]/70 text-[#f4efe6] border-[#c9a252]/25 hover:border-[#c9a252]/60'
              }"
            >
              간편 (방향키)
            </button>
          </div>
        </div>

        <div class="flex items-center justify-between py-2 border-y border-[#c9a252]/15">
          <div>
            <div class="text-sm font-medium text-[#f4efe6]">추격 시 자동 달리기</div>
            <div class="text-xs text-[#b9b1a2] mt-0.5">거미 괴물 추격 중 스태미나 소모 자동 질주</div>
          </div>
          <button
            type="button"
            data-action="toggle-auto-sprint"
            class="px-4 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
              autoSprintOnChase
                ? 'bg-[#c9a252] text-[#080e1a] border-[#e0bc70]'
                : 'bg-[#080e1a]/80 text-[#b9b1a2] border-[#c9a252]/25'
            }"
          >
            ${autoSprintOnChase ? '켜짐' : '꺼짐'}
          </button>
        </div>

        <div>
          <div class="flex items-center justify-between text-sm mb-1.5">
            <label for="setting-sensitivity" class="text-[#f4efe6] font-medium">시점 회전 감도</label>
            <span data-setting-value="sensitivity" class="font-num text-xs text-[#e0bc70]">${sensitivity.toFixed(1)}</span>
          </div>
          <input
            id="setting-sensitivity"
            data-setting="sensitivity"
            type="range"
            min="0.3"
            max="2.5"
            step="0.1"
            value="${sensitivity}"
            class="w-full gold-slider cursor-pointer"
          />
        </div>

        <div>
          <div class="flex items-center justify-between text-sm mb-1.5">
            <label for="setting-volume" class="text-[#f4efe6] font-medium">효과음 및 배경음 크기</label>
            <span data-setting-value="volume" class="font-num text-xs text-[#e0bc70]">${Math.round(volume * 100)}%</span>
          </div>
          <input
            id="setting-volume"
            data-setting="volume"
            type="range"
            min="0"
            max="1"
            step="0.05"
            value="${volume}"
            class="w-full gold-slider cursor-pointer"
          />
        </div>
      </div>
    `;
  }

  private renderMainMenu(state: GameState): string {
    const totalEscapes = loadTotalEscapes();

    if (this.menuSubView === 'controls') {
      return `
        <div class="absolute inset-0 pointer-events-auto flex items-center justify-center p-6" style="background: rgba(5, 8, 16, 0.72);">
          <div class="panel-surface w-full max-w-xl rounded-lg p-8">
            <div class="flex items-center justify-between border-b border-[#c9a252]/25 pb-4 mb-6">
              <h2 class="text-xl font-semibold text-[#f4efe6]">조작법 안내</h2>
              <button type="button" data-action="back-menu-sub" class="px-3 py-1.5 text-xs text-[#e0bc70] border border-[#c9a252]/30 rounded hover:bg-[#c9a252]/15">돌아가기</button>
            </div>
            <div class="space-y-4 text-sm">
              <div class="grid grid-cols-2 gap-4 pb-4 border-b border-[#c9a252]/15">
                <div>
                  <div class="text-xs text-[#e0bc70] mb-1">일반 조작 (기본)</div>
                  <p class="text-[#f4efe6]">이동: W, A, S, D</p>
                  <p class="text-[#b9b1a2]">시점: 화면 클릭 후 마우스 이동</p>
                  <p class="text-[#b9b1a2]">달리기: Shift</p>
                </div>
                <div>
                  <div class="text-xs text-[#e0bc70] mb-1">간편 조작</div>
                  <p class="text-[#f4efe6]">전후 이동: ↑ / ↓ 방향키</p>
                  <p class="text-[#b9b1a2]">좌우 회전: ← / → 방향키</p>
                  <p class="text-[#b9b1a2]">추격 시 자동 달리기 지원</p>
                </div>
              </div>
              <div class="grid grid-cols-2 gap-y-2.5 gap-x-4 text-[#f4efe6]">
                <div><span class="font-num text-[#e0bc70] mr-2">E</span> 아이템 줍기 / 문·계단 상호작용</div>
                <div><span class="font-num text-[#e0bc70] mr-2">F</span> 손전등 켜기 / 끄기</div>
                <div><span class="font-num text-[#e0bc70] mr-2">1 ~ 4</span> 인벤토리 슬롯 선택</div>
                <div><span class="font-num text-[#e0bc70] mr-2">마우스 좌클릭</span> 선택 아이템 사용</div>
                <div><span class="font-num text-[#e0bc70] mr-2">G</span> 선택 아이템 버리기</div>
                <div><span class="font-num text-[#e0bc70] mr-2">Space / 클릭</span> 습격 시 저항하기</div>
                <div><span class="font-num text-[#e0bc70] mr-2">ESC</span> 일시정지 및 설정</div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (this.menuSubView === 'settings') {
      return `
        <div class="absolute inset-0 pointer-events-auto flex items-center justify-center p-6" style="background: rgba(5, 8, 16, 0.72);">
          <div class="panel-surface w-full max-w-lg rounded-lg p-8">
            <div class="flex items-center justify-between border-b border-[#c9a252]/25 pb-4 mb-6">
              <h2 class="text-xl font-semibold text-[#f4efe6]">환경 설정</h2>
              <button type="button" data-action="back-menu-sub" class="px-3 py-1.5 text-xs text-[#e0bc70] border border-[#c9a252]/30 rounded hover:bg-[#c9a252]/15">저장 후 닫기</button>
            </div>
            ${this.buildSettingsMarkup(state)}
          </div>
        </div>
      `;
    }

    return `
      <div class="absolute inset-0 pointer-events-auto flex flex-col justify-between p-8 md:p-14" style="background: linear-gradient(90deg, rgba(5, 8, 16, 0.9) 0%, rgba(8, 14, 26, 0.68) 48%, rgba(8, 14, 26, 0.25) 100%), url('/assets/backgrounds/menu.png') center/cover;">
        <div class="flex items-center justify-between text-xs text-[#b9b1a2]">
          <span>밤 11:00 · 100층 크루즈선 타워 정전 구역</span>
          <span class="font-num">누적 탈출 횟수 ${totalEscapes}회</span>
        </div>

        <div class="max-w-lg my-auto">
          <div class="text-xs text-[#e0bc70] tracking-wide mb-2">1인칭 3D 생존 공포 · 크루즈선 생존 게임</div>
          <h1 class="font-title text-6xl md:text-7xl font-bold tracking-[0.14em] text-[#f4efe6] mb-5">STAIRS</h1>
          <p class="text-sm md:text-base text-[#d8d0c0] leading-relaxed mb-7">
            정전된 초대형 크루즈선 타워 100층. 어둠 속 거미 괴물의 추격을 피해
            건전지와 붕대, 비상구 열쇠를 확보하고 80층까지 실제 계단으로 내려가십시오.
          </p>

          <div class="panel-surface rounded-lg p-4 mb-6 space-y-3">
            <div class="flex items-center justify-between gap-3">
              <span class="text-xs text-[#b9b1a2]">기본 조작 선택</span>
              <div class="flex gap-1.5">
                <button
                  type="button"
                  data-action="set-control-mode"
                  data-mode="standard"
                  class="px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                    state.settings.controlMode === 'standard'
                      ? 'bg-[#c9a252] text-[#080e1a] border-[#e0bc70]'
                      : 'bg-[#080e1a]/70 text-[#f4efe6] border-[#c9a252]/25 hover:border-[#c9a252]/60'
                  }"
                >
                  일반 (WASD)
                </button>
                <button
                  type="button"
                  data-action="set-control-mode"
                  data-mode="simple"
                  class="px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                    state.settings.controlMode === 'simple'
                      ? 'bg-[#c9a252] text-[#080e1a] border-[#e0bc70]'
                      : 'bg-[#080e1a]/70 text-[#f4efe6] border-[#c9a252]/25 hover:border-[#c9a252]/60'
                  }"
                >
                  간편 (방향키)
                </button>
              </div>
            </div>
            <div class="flex items-center justify-between gap-3 pt-2 border-t border-[#c9a252]/15">
              <span class="text-xs text-[#b9b1a2]">추격 자동 달리기</span>
              <button
                type="button"
                data-action="toggle-auto-sprint"
                class="px-3 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                  state.settings.autoSprintOnChase
                    ? 'bg-[#c9a252]/20 text-[#e0bc70] border-[#c9a252]'
                    : 'bg-[#080e1a]/70 text-[#b9b1a2] border-[#c9a252]/25'
                }"
              >
                ${state.settings.autoSprintOnChase ? '사용함' : '사용 안 함'}
              </button>
            </div>
          </div>

          <div class="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              data-action="start"
              class="px-7 py-3.5 text-sm font-semibold rounded bg-[#c9a252] text-[#080e1a] hover:bg-[#e0bc70] transition-colors whitespace-nowrap cursor-pointer"
            >
              게임 시작
            </button>
            <button
              type="button"
              data-action="open-controls"
              class="px-5 py-3.5 text-sm font-medium rounded border border-[#c9a252]/40 bg-[#080e1a]/75 text-[#f4efe6] hover:border-[#e0bc70] transition-colors whitespace-nowrap cursor-pointer"
            >
              조작법
            </button>
            <button
              type="button"
              data-action="open-settings"
              class="px-5 py-3.5 text-sm font-medium rounded border border-[#c9a252]/40 bg-[#080e1a]/75 text-[#f4efe6] hover:border-[#e0bc70] transition-colors whitespace-nowrap cursor-pointer"
            >
              설정
            </button>
          </div>
        </div>

        <div class="flex items-center justify-between text-xs text-[#b9b1a2]">
          <span>손전등 기본 지급 · 건전지 최대 4개 · 붕대 최대 3개 · 열쇠 1개</span>
          <span class="font-num">100층 → 80층</span>
        </div>
      </div>
    `;
  }

  private renderHUD(state: GameState): string {
    const hpPct = Math.round((state.hp / state.maxHp) * 100);
    const staminaPct = Math.round((state.stamina / state.maxStamina) * 100);
    const batteryPct = Math.round((state.battery / state.maxBattery) * 100);
    const spiderMeta = getSpiderStateLabel(state.spiderState);
    const selectedItem = state.inventory[state.selectedSlot];

    const slotsHtml = state.inventory
      .map((slot, idx) => {
        const isSelected = idx === state.selectedSlot;
        const borderClass = isSelected
          ? 'border-[#e0bc70] bg-[#14223b]/95'
          : 'border-[#c9a252]/25 bg-[#050810]/80';

        if (!slot) {
          return `
            <button
              type="button"
              data-action="select-slot"
              data-slot="${idx}"
              class="pointer-events-auto relative w-20 h-20 rounded border ${borderClass} flex flex-col items-center justify-center text-[#b9b1a2]/45 hover:border-[#c9a252]/55 transition-colors cursor-pointer"
            >
              <span class="font-num text-[10px] absolute top-1.5 left-2">${idx + 1}</span>
              <span class="text-[11px]">비어 있음</span>
            </button>
          `;
        }

        return `
          <button
            type="button"
            data-action="select-slot"
            data-slot="${idx}"
            title="${slot.description}"
            class="pointer-events-auto relative w-20 h-20 rounded border ${borderClass} flex flex-col items-center justify-center gap-1 px-1.5 text-[#f4efe6] hover:border-[#e0bc70] transition-colors cursor-pointer"
          >
            <span class="font-num text-[10px] text-[#e0bc70] absolute top-1.5 left-2">${idx + 1}</span>
            <span class="font-num text-[10px] text-[#b9b1a2] absolute top-1.5 right-2">${slot.count}/${slot.maxCount}</span>
            <div class="text-[#e0bc70] mt-2">${getItemSvg(slot.id)}</div>
            <span class="text-[11px] font-medium truncate max-w-full">${slot.name}</span>
          </button>
        `;
      })
      .join('');

    const centerOverlay =
      state.spiderState === 'attack'
        ? `
          <div class="pointer-events-auto flex flex-col items-center gap-2.5 hud-surface rounded-lg px-6 py-4 border-[#ff5c4d]/70">
            <div class="text-sm font-semibold text-[#ff7869]">거미 괴물에게 붙잡혔습니다!</div>
            <div class="w-56 h-2.5 rounded-full bg-[#080e1a] overflow-hidden border border-[#ff5c4d]/40">
              <div class="h-full bg-[#e0bc70] transition-all duration-75" style="width: ${Math.round(state.resistProgress)}%"></div>
            </div>
            <button
              type="button"
              data-action="resist"
              class="px-4 py-1.5 text-xs font-semibold rounded bg-[#c9a252] text-[#080e1a] hover:bg-[#e0bc70] cursor-pointer"
            >
              [F / Space / 클릭] 저항하기 (${Math.round(state.resistProgress)}%)
            </button>
          </div>
        `
        : state.interactPrompt
          ? `
            <button
              type="button"
              data-action="interact"
              class="pointer-events-auto hud-surface rounded px-4 py-2 text-center hover:border-[#e0bc70] transition-colors cursor-pointer"
            >
              <div class="text-xs font-semibold text-[#f4efe6]">
                <span class="font-num text-[#e0bc70] mr-1.5">[${state.settings.controlMode === 'simple' ? 'Enter' : 'E'}]</span>${state.interactPrompt.label}
              </div>
              ${
                state.interactPrompt.subLabel
                  ? `<div class="text-[11px] text-[#b9b1a2] mt-0.5">${state.interactPrompt.subLabel}</div>`
                  : ''
              }
            </button>
          `
          : '';

    return `
      <div class="absolute inset-0 pointer-events-none">
        <!-- 좌상단: 현재 층수 & 생존 시간 / 괴물 상태 -->
        <div class="absolute top-5 left-5 hud-surface rounded-lg px-4 py-3 min-w-[190px]">
          <div class="flex items-baseline justify-between gap-4">
            <div>
              <div class="text-[11px] text-[#b9b1a2]">현재 위치</div>
              <div class="font-num text-2xl font-semibold text-[#f4efe6]">${state.floor}층</div>
            </div>
            <div class="text-right">
              <div class="text-[11px] text-[#b9b1a2]">목표</div>
              <div class="font-num text-sm font-medium text-[#e0bc70]">${state.targetFloor}층</div>
            </div>
          </div>
          <div class="mt-2 pt-2 border-t border-[#c9a252]/15 flex items-center justify-between text-xs">
            <span class="${spiderMeta.tone} font-medium">${spiderMeta.text}</span>
            <span class="font-num text-[#b9b1a2]">${formatTime(state.stats.survivalTimeSec)}</span>
          </div>
        </div>

        <!-- 우상단: 일시정지 & 조작 힌트 -->
        <div class="absolute top-5 right-5 flex items-center gap-2 pointer-events-auto">
          <div class="hud-surface rounded px-3 py-2 text-[11px] text-[#b9b1a2] hidden md:block">
            ${
              state.settings.controlMode === 'standard'
                ? state.isPointerLocked
                  ? '시점 잠금 활성 · ESC 일시정지'
                  : '화면 클릭 시 마우스 시점 잠금'
                : '간편 방향키 모드 · 방향키 이동 · 마우스 시점'
            }
          </div>
          <button
            type="button"
            data-action="pause"
            class="hud-surface rounded px-3.5 py-2 text-xs font-medium text-[#f4efe6] hover:border-[#e0bc70] cursor-pointer whitespace-nowrap"
          >
            일시정지 (ESC)
          </button>
        </div>

        <!-- 상단 중앙 알림 -->
        ${
          state.statusMessage
            ? `
              <div class="absolute top-20 left-1/2 -translate-x-1/2 hud-surface rounded px-4 py-2 text-xs text-[#f4efe6] text-center max-w-md">
                ${state.statusMessage}
              </div>
            `
            : ''
        }

        <!-- 중앙: 조준점 및 상호작용/저항 안내 -->
        <div class="absolute inset-0 flex flex-col items-center justify-center">
          <div class="w-2 h-2 rounded-full border border-[#f4efe6]/85 bg-[#e0bc70]/50"></div>
          <div class="mt-5 min-h-[54px] flex items-start justify-center">
            ${centerOverlay}
          </div>
        </div>

        <!-- 좌하단: 체력 및 스태미나 -->
        <div class="absolute bottom-5 left-5 hud-surface rounded-lg px-4 py-3 w-60 space-y-2.5">
          <div>
            <div class="flex items-center justify-between text-xs mb-1">
              <span class="text-[#f4efe6] font-medium">체력</span>
              <span class="font-num ${hpPct <= 30 ? 'text-[#ff7869]' : 'text-[#e0bc70]'}">${Math.round(state.hp)} / ${state.maxHp}</span>
            </div>
            <div class="w-full h-2 rounded-full bg-[#080e1a] overflow-hidden border border-[#c9a252]/20">
              <div class="h-full transition-all duration-100 ${hpPct <= 30 ? 'bg-[#d94436]' : 'bg-[#e0bc70]'}" style="width: ${hpPct}%"></div>
            </div>
          </div>
          <div>
            <div class="flex items-center justify-between text-xs mb-1">
              <span class="text-[#b9b1a2]">스태미나</span>
              <span class="font-num text-[#f4efe6]">${staminaPct}%</span>
            </div>
            <div class="w-full h-1.5 rounded-full bg-[#080e1a] overflow-hidden border border-[#c9a252]/15">
              <div class="h-full bg-[#f4efe6]/85 transition-all duration-75" style="width: ${staminaPct}%"></div>
            </div>
          </div>
        </div>

        <!-- 중앙 하단: 4칸 인벤토리 -->
        <div class="absolute bottom-5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
          <div class="flex items-center gap-2">
            ${slotsHtml}
          </div>
          <div class="hud-surface rounded px-3 py-1 flex items-center gap-3 text-[11px] text-[#b9b1a2]">
            <span>${selectedItem ? selectedItem.name : '빈 슬롯'}</span>
            <button type="button" data-action="use-selected" class="pointer-events-auto text-[#e0bc70] hover:underline cursor-pointer">[좌클릭] 사용</button>
            <button type="button" data-action="drop-selected" class="pointer-events-auto text-[#b9b1a2] hover:text-[#f4efe6] hover:underline cursor-pointer">[Backspace] 버리기</button>
          </div>
        </div>

        <!-- 우하단: 손전등 배터리 -->
        <div class="absolute bottom-5 right-5 hud-surface rounded-lg px-4 py-3 w-52">
          <div class="flex items-center justify-between text-xs mb-1.5">
            <span class="text-[#f4efe6] font-medium">손전등 배터리</span>
            <span class="font-num ${batteryPct <= 20 ? 'text-[#ff7869]' : 'text-[#e0bc70]'}">${batteryPct}%</span>
          </div>
          <div class="w-full h-2 rounded-full bg-[#080e1a] overflow-hidden border border-[#c9a252]/20 mb-2">
            <div class="h-full transition-all duration-100 ${batteryPct <= 20 ? 'bg-[#d94436]' : 'bg-[#c9a252]'}" style="width: ${batteryPct}%"></div>
          </div>
          <div class="flex items-center justify-between text-[11px] text-[#b9b1a2]">
            <span>상태: <strong class="${state.flashlightOn ? 'text-[#e0bc70]' : 'text-[#b9b1a2]'} font-medium">${state.flashlightOn ? '켜짐' : '꺼짐'}</strong></span>
            <span class="font-num">[F] 전환</span>
          </div>
        </div>
      </div>
    `;
  }

  private renderPauseOverlay(state: GameState): string {
    return `
      <div class="absolute inset-0 pointer-events-auto flex items-center justify-center p-6" style="background: rgba(5, 8, 16, 0.78);">
        <div class="panel-surface w-full max-w-md rounded-lg p-7">
          <div class="flex items-center justify-between border-b border-[#c9a252]/25 pb-4 mb-6">
            <div>
              <div class="text-xs text-[#e0bc70]">${state.floor}층 계단실</div>
              <h2 class="text-2xl font-semibold text-[#f4efe6]">${this.pauseShowSettings ? '설정' : '일시정지'}</h2>
            </div>
            ${
              this.pauseShowSettings
                ? `<button type="button" data-action="toggle-pause-settings" class="px-3 py-1.5 text-xs text-[#e0bc70] border border-[#c9a252]/30 rounded hover:bg-[#c9a252]/15 cursor-pointer">뒤로</button>`
                : ''
            }
          </div>

          ${
            this.pauseShowSettings
              ? `
                ${this.buildSettingsMarkup(state)}
                <div class="mt-6 pt-4 border-t border-[#c9a252]/20">
                  <button type="button" data-action="resume" class="w-full py-3 text-sm font-semibold rounded bg-[#c9a252] text-[#080e1a] hover:bg-[#e0bc70] cursor-pointer">게임으로 돌아가기</button>
                </div>
              `
              : `
                <div class="flex flex-col gap-3">
                  <button type="button" data-action="resume" class="w-full py-3 text-sm font-semibold rounded bg-[#c9a252] text-[#080e1a] hover:bg-[#e0bc70] cursor-pointer">계속하기</button>
                  <button type="button" data-action="toggle-pause-settings" class="w-full py-3 text-sm font-medium rounded border border-[#c9a252]/35 text-[#f4efe6] hover:border-[#e0bc70] cursor-pointer">설정 (감도 · 소리 · 모드)</button>
                  <button type="button" data-action="restart" class="w-full py-3 text-sm font-medium rounded border border-[#c9a252]/35 text-[#f4efe6] hover:border-[#e0bc70] cursor-pointer">다시 시작</button>
                  <button type="button" data-action="return-menu" class="w-full py-3 text-sm font-medium rounded border border-[#c9a252]/20 text-[#b9b1a2] hover:text-[#f4efe6] cursor-pointer">메인 메뉴로</button>
                </div>
              `
          }
        </div>
      </div>
    `;
  }

  private renderResultOverlay(state: GameState): string {
    const isEnding = state.phase === 'ending';
    const heading = isEnding
      ? '탈출 성공 — 80층 안전 구역 도달'
      : '사망 — 어둠 속으로 추락했습니다';
    const subtitle = isEnding
      ? '100층 타워 정전 구역을 벗어나 비상 구역으로 안전하게 대피했습니다.'
      : '거미 괴물의 습격을 버티지 못했습니다. 다시 계단에 도전하십시오.';

    return `
      <div class="absolute inset-0 pointer-events-auto flex items-center justify-center p-6" style="background: rgba(5, 8, 16, 0.86);">
        <div class="panel-surface w-full max-w-lg rounded-lg p-8">
          <div class="text-xs ${isEnding ? 'text-[#e0bc70]' : 'text-[#ff7869]'} mb-2">
            ${isEnding ? '생존 완료' : '작전 실패'}
          </div>
          <h2 class="text-2xl font-bold text-[#f4efe6] mb-2">${heading}</h2>
          <p class="text-sm text-[#b9b1a2] mb-6">${subtitle}</p>

          <div class="grid grid-cols-2 gap-3 mb-7">
            <div class="hud-surface rounded p-4">
              <div class="text-xs text-[#b9b1a2] mb-1">도달 층</div>
              <div class="font-num text-2xl font-semibold text-[#e0bc70]">${state.stats.reachedFloor}층</div>
            </div>
            <div class="hud-surface rounded p-4">
              <div class="text-xs text-[#b9b1a2] mb-1">생존 시간</div>
              <div class="font-num text-2xl font-semibold text-[#f4efe6]">${formatTime(state.stats.survivalTimeSec)}</div>
            </div>
            <div class="hud-surface rounded p-4">
              <div class="text-xs text-[#b9b1a2] mb-1">획득 아이템</div>
              <div class="font-num text-2xl font-semibold text-[#f4efe6]">${state.stats.itemsCollected}개</div>
            </div>
            <div class="hud-surface rounded p-4">
              <div class="text-xs text-[#b9b1a2] mb-1">탈출 횟수</div>
              <div class="font-num text-2xl font-semibold text-[#f4efe6]">${state.stats.escapeCount}회</div>
            </div>
          </div>

          <div class="flex flex-col sm:flex-row gap-3">
            <button type="button" data-action="restart" class="flex-1 py-3 text-sm font-semibold rounded bg-[#c9a252] text-[#080e1a] hover:bg-[#e0bc70] cursor-pointer">다시 시작</button>
            <button type="button" data-action="return-menu" class="flex-1 py-3 text-sm font-medium rounded border border-[#c9a252]/35 text-[#f4efe6] hover:border-[#e0bc70] cursor-pointer">메인 메뉴로</button>
          </div>
        </div>
      </div>
    `;
  }

  private render(state: GameState): void {
    const activeEl = document.activeElement;
    if (
      activeEl instanceof HTMLInputElement &&
      activeEl.type === 'range' &&
      this.root.contains(activeEl)
    ) {
      return;
    }

    // Avoid needless DOM churn if displayed values haven't changed meaningfully
    const renderKey = [
      state.phase,
      this.menuSubView,
      this.pauseShowSettings,
      state.floor,
      Math.round(state.hp),
      Math.round(state.stamina),
      Math.round(state.battery),
      state.flashlightOn,
      state.selectedSlot,
      state.spiderState,
      Math.round(state.resistProgress),
      state.interactPrompt?.id ?? '',
      state.interactPrompt?.subLabel ?? '',
      state.statusMessage ?? '',
      Math.floor(state.stats.survivalTimeSec),
      state.stats.itemsCollected,
      state.stats.escapeCount,
      state.isPointerLocked,
      state.settings.controlMode,
      state.settings.sensitivity.toFixed(1),
      state.settings.volume.toFixed(2),
      state.settings.autoSprintOnChase,
      state.inventory.map((s) => (s ? `${s.id}:${s.count}` : '_')).join(','),
    ].join('|');

    if (renderKey === this.lastRenderKey) return;
    this.lastRenderKey = renderKey;

    let html = '';
    if (state.phase === 'menu') {
      html = this.renderMainMenu(state);
    } else if (state.phase === 'playing') {
      html = this.renderHUD(state);
    } else if (state.phase === 'paused') {
      html = this.renderHUD(state) + this.renderPauseOverlay(state);
    } else {
      html = this.renderResultOverlay(state);
    }

    this.root.innerHTML = html;
  }

  public dispose(): void {
    this.unsubscribe();
    this.root.innerHTML = '';
  }
}



