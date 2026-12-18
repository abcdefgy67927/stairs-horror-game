export type GamePhase = 'menu' | 'playing' | 'paused' | 'dead' | 'ending';

export type SpiderState = 'patrol' | 'alert' | 'chase' | 'attack' | 'stunned';

export type ControlMode = 'standard' | 'simple';

export type ItemId = 'flashlight' | 'battery' | 'bandage' | 'key';

export interface InventorySlot {
  id: ItemId;
  name: string;
  count: number;
  maxCount: number;
  description: string;
}

export interface GameSettings {
  controlMode: ControlMode;
  sensitivity: number; // 0.3 ~ 2.5
  volume: number; // 0 ~ 1
  autoSprintOnChase: boolean;
}

export interface GameStats {
  reachedFloor: number;
  survivalTimeSec: number;
  itemsCollected: number;
  escapeCount: number;
}

export interface InteractPrompt {
  id: string;
  label: string;
  subLabel?: string;
  actionType: 'pickup' | 'door' | 'stairs' | 'inspect';
}

export interface GameState {
  phase: GamePhase;
  floor: number;
  targetFloor: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  battery: number;
  maxBattery: number;
  flashlightOn: boolean;
  inventory: (InventorySlot | null)[];
  selectedSlot: number; // 0..3
  spiderState: SpiderState;
  spiderDistance: number;
  resistProgress: number; // 0..100 during spider attack
  interactPrompt: InteractPrompt | null;
  statusMessage: string | null;
  settings: GameSettings;
  stats: GameStats;
  isPointerLocked: boolean;
  mouseFallback?: boolean;
  testRenderMode: boolean;
}

export type GameEventType =
  | 'START'
  | 'PAUSE'
  | 'RESUME'
  | 'INTERACT'
  | 'USE'
  | 'DROP'
  | 'RESIST'
  | 'RESTART'
  | 'SELECT_SLOT'
  | 'UPDATE_SETTINGS'
  | 'RETURN_MENU';

export type GameEvent =
  | { type: 'START' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'INTERACT' }
  | { type: 'USE'; slotIndex?: number }
  | { type: 'DROP'; slotIndex?: number }
  | { type: 'RESIST' }
  | { type: 'RESTART' }
  | { type: 'SELECT_SLOT'; slotIndex: number }
  | { type: 'UPDATE_SETTINGS'; settings: Partial<GameSettings> }
  | { type: 'RETURN_MENU' };

export const ITEM_DEFINITIONS: Record<
  ItemId,
  { name: string; maxCount: number; description: string }
> = {
  flashlight: {
    name: '손전등',
    maxCount: 1,
    description: '전방 시야를 밝히는 기본 장비 (F 또는 사용)',
  },
  battery: {
    name: '건전지',
    maxCount: 4,
    description: '사용 시 손전등 배터리 +25%p 충전',
  },
  bandage: {
    name: '붕대',
    maxCount: 3,
    description: '사용 시 체력 +30 회복',
  },
  key: {
    name: '비상구 열쇠',
    maxCount: 1,
    description: '잠긴 계단실 비상문을 여는 황동 열쇠',
  },
};

