import './index.css';
import { UIManager } from './ui/uiManager';
import { gameStore, createSlot } from './state/gameStore';
import { Game } from './game.js';
import type { ItemId, GameState } from './types/game';

const ids: ItemId[] = ['flashlight','battery','bandage','key'];
let engine: Game;
let reached=100;
const viewport=document.getElementById('viewport')!;
const update=(s:any)=>{
  if(s.phase==='menu')reached=100;
  reached=Math.min(reached,s.floor);
  const tutorial=['방향키로 이동하세요.','마우스로 주변을 둘러보세요.','서랍 가까이에서 상호작용하세요.','손전등을 켜세요.'][s.tutorial];
  gameStore.patch({
    phase:s.phase,floor:s.floor,targetFloor:80,hp:s.hp,stamina:s.stamina,battery:s.battery,
    flashlightOn:s.flashlight,inventory:s.inventory.map((count:number,i:number)=>count?createSlot(ids[i],count):null),
    selectedSlot:s.selectedSlot,spiderState:engine?.grab>0?'attack':s.spiderState==='chasing'?'chase':s.spiderState==='stunned'?'stunned':s.spiderState==='search'||s.spiderState==='breach'?'alert':'patrol',
    resistProgress:Math.max(0,(engine?.grab??0)*50),spiderDistance:0,
    interactPrompt:s.hint?{id:s.hint,label:s.hint.replace(/^\[[^\]]+\]\s*/,''),actionType:'inspect'}:null,
    statusMessage:s.notice||tutorial||null,
    settings:{controlMode:s.settings.mode==='easy'?'simple':'standard',autoSprintOnChase:s.settings.auto,sensitivity:s.settings.sensitivity,volume:s.settings.volume},
    stats:{reachedFloor:reached,survivalTimeSec:s.elapsed,itemsCollected:s.acquired,escapeCount:s.escapes},isPointerLocked:!!engine?.pointer, mouseFallback:!!engine?.mouseFallback,testRenderMode:false,
  });
};
engine=new Game(viewport,update);
const ui = new UIManager(document.getElementById('ui-root')!);
gameStore.onEvent(event=>{
  switch(event.type){
    case 'START':case 'RESTART': reached=100;engine.event(event.type);break;
    case 'RETURN_MENU':engine.event('MENU');break;
    case 'SELECT_SLOT':engine.event('SELECT',event.slotIndex);break;
    case 'UPDATE_SETTINGS':{
      const next=event.settings;
      engine.configure({...(next.controlMode?{mode:next.controlMode==='simple'?'easy':'standard'}:{}),...(next.autoSprintOnChase!==undefined?{auto:next.autoSprintOnChase}:{}),...(next.sensitivity!==undefined?{sensitivity:next.sensitivity}:{}),...(next.volume!==undefined?{volume:next.volume}:{})});
      break;
    }default:engine.event(event.type);
  }
});
if(location.search.includes('preview99'))engine.start(99);
(window as any).__stairs=engine;
if(location.search.includes("selftest"))import("./checks.js").then(m=>m.runChecks(engine));
if(location.search.includes("spiderpreview"))engine.modelReady.then(()=>{engine.reset(95);engine.spawnEnemy();engine.p.set(14,engine.enemyPos.y,6);engine.yaw=0;engine.pitch=0;engine.updateCamera(0);engine.state.phase="preview";engine.flash.visible=true;document.getElementById("ui-root")!.style.display="none";engine.spider.position.copy(engine.enemyPos);engine.spider.visible=true;engine.publish();});



