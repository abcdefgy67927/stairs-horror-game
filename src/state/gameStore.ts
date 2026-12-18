import {
  GameEvent,
  GameSettings,
  GameState,
  InventorySlot,
  ITEM_DEFINITIONS,
  ItemId,
} from '../types/game';

const SETTINGS_STORAGE_KEY = 'stairs_settings_v1';
const ESCAPE_TOTAL_STORAGE_KEY = 'stairs_escape_total_v1';

function loadSavedSettings(): GameSettings {
  const defaults: GameSettings = {
    controlMode: 'standard',
    sensitivity: 1.0,
    volume: 0.7,
    autoSprintOnChase: true,
  };
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      controlMode: parsed.controlMode === 'simple' ? 'simple' : 'standard',
      sensitivity:
        typeof parsed.sensitivity === 'number'
          ? Math.min(2.5, Math.max(0.3, parsed.sensitivity))
          : defaults.sensitivity,
      volume:
        typeof parsed.volume === 'number'
          ? Math.min(1, Math.max(0, parsed.volume))
          : defaults.volume,
      autoSprintOnChase:
        typeof parsed.autoSprintOnChase === 'boolean'
          ? parsed.autoSprintOnChase
          : defaults.autoSprintOnChase,
    };
  } catch {
    return defaults;
  }
}

function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function loadTotalEscapes(): number {
  try {
    const raw = localStorage.getItem(ESCAPE_TOTAL_STORAGE_KEY);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) && num >= 0 ? num : 0;
  } catch {
    return 0;
  }
}

function saveTotalEscapes(count: number): void {
  try {
    localStorage.setItem(ESCAPE_TOTAL_STORAGE_KEY, String(count));
  } catch {
    // Ignore
  }
}

export function createSlot(id: ItemId, count = 1): InventorySlot {
  const def = ITEM_DEFINITIONS[id];
  return {
    id,
    name: def.name,
    count: Math.min(def.maxCount, Math.max(1, count)),
    maxCount: def.maxCount,
    description: def.description,
  };
}

export function createInitialGameState(
  settingsOverride?: GameSettings,
): GameState {
  const settings = settingsOverride ?? loadSavedSettings();
  return {
    phase: 'menu',
    floor: 99, // 기본 99층 렌더링 테스트 환경 시작 층
    targetFloor: 80,
    hp: 100,
    maxHp: 100,
    stamina: 100,
    maxStamina: 100,
    battery: 100,
    maxBattery: 100,
    flashlightOn: true,
    // 손전등 기본 지급 (슬롯 1)
    inventory: [createSlot('flashlight', 1), null, null, null],
    selectedSlot: 0,
    spiderState: 'patrol',
    spiderDistance: 24,
    resistProgress: 0,
    interactPrompt: null,
    statusMessage: null,
    settings,
    stats: {
      reachedFloor: 99,
      survivalTimeSec: 0,
      itemsCollected: 0,
      escapeCount: 0,
    },
    isPointerLocked: false,
    testRenderMode: true,
  };
}

export type StateListener = (state: GameState) => void;
export type EventListener = (event: GameEvent, state: GameState) => void;

export class GameStore {
  private state: GameState;
  private listeners = new Set<StateListener>();
  private eventListeners = new Set<EventListener>();
  private statusTimer: number | null = null;

  constructor() {
    this.state = createInitialGameState();
  }

  public getState(): GameState {
    return this.state;
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public onEvent(listener: EventListener): () => void {
    this.eventListeners.add(listener);
    return () => {
      this.eventListeners.delete(listener);
    };
  }

  public setState(updater: (prev: GameState) => GameState): void {
    this.state = updater(this.state);
    this.emit();
  }

  public patch(partial: Partial<GameState>): void {
    this.state = { ...this.state, ...partial };
    this.emit();
  }

  public showStatusMessage(message: string, durationMs = 2400): void {
    if (this.statusTimer !== null) {
      window.clearTimeout(this.statusTimer);
      this.statusTimer = null;
    }
    this.patch({ statusMessage: message });
    this.statusTimer = window.setTimeout(() => {
      this.patch({ statusMessage: null });
      this.statusTimer = null;
    }, durationMs);
  }

  public addItem(id: ItemId, amount = 1): boolean {
    const def = ITEM_DEFINITIONS[id];
    const inv = [...this.state.inventory];

    // 1. Existing stack check
    const existingIdx = inv.findIndex((slot) => slot && slot.id === id);
    if (existingIdx !== -1) {
      const existing = inv[existingIdx]!;
      if (existing.count >= def.maxCount) {
        this.showStatusMessage(
          `${def.name}은(는) 최대 ${def.maxCount}개까지 소지할 수 있습니다.`,
        );
        return false;
      }
      const nextCount = Math.min(def.maxCount, existing.count + amount);
      inv[existingIdx] = { ...existing, count: nextCount };
      this.setState((prev) => ({
        ...prev,
        inventory: inv,
        stats: {
          ...prev.stats,
          itemsCollected: prev.stats.itemsCollected + 1,
        },
      }));
      this.showStatusMessage(`${def.name} 획득 (${nextCount}/${def.maxCount})`);
      return true;
    }

    // 2. Empty slot check
    const emptyIdx = inv.findIndex((slot) => slot === null);
    if (emptyIdx === -1) {
      this.showStatusMessage('인벤토리가 가득 찼습니다.');
      return false;
    }

    inv[emptyIdx] = createSlot(id, amount);
    this.setState((prev) => ({
      ...prev,
      inventory: inv,
      stats: {
        ...prev.stats,
        itemsCollected: prev.stats.itemsCollected + 1,
      },
    }));
    this.showStatusMessage(`${def.name} 획득`);
    return true;
  }

  public incrementEscapeCount(): void {
    const total = loadTotalEscapes() + 1;
    saveTotalEscapes(total);
    this.setState((prev) => ({
      ...prev,
      stats: {
        ...prev.stats,
        escapeCount: prev.stats.escapeCount + 1,
      },
    }));
  }

  public dispatch(event: GameEvent): void {
    for (const listener of this.eventListeners) {
      listener(event, this.state);
    }
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}

export const gameStore = new GameStore();

