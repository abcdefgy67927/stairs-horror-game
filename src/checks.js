import { base } from './world.js';
export async function runChecks(g){
 const result=[];const check=(name,fn)=>{try{if(!fn())throw Error('assertion failed');result.push('PASS '+name);}catch(e){result.push('FAIL '+name+' '+e.message);}};
 const follow=(x,z)=>{
  for(let i=0;i<1400;i++){const dx=x-g.p.x,dz=z-g.p.z,d=Math.hypot(dx,dz);if(d<.10)return true;g.movePlayer(dx*Math.min(1,.09/d),dz*Math.min(1,.09/d));}return false;
 };
 g.reset(99);
 check('99 floor initial state',()=>g.state.floor===99&&g.state.hp===100&&g.state.battery===100);
 check('pointer input easy + WASD',()=>{const i=g.input;for(const code of ['ArrowUp','KeyW']){i.key({type:'keydown',code,preventDefault(){}});if(i.frame().forward!==1)return false;i.key({type:'keyup',code});}return true;});
 check('mouse movement preserves direction and rejects warp spikes',()=>{g.resetLook();const now=performance.now()+100;g.yaw=0;g.pitch=0;g.queueLook(20,-10,now);g.applyLook();const yaw=g.yaw,pitch=g.pitch;if(!(yaw<0&&yaw>-.1&&pitch>0))return false;g.queueLook(1200,-900,now);g.applyLook();if(g.yaw!==yaw||g.pitch!==pitch)return false;for(let i=0;i<25;i++)g.queueLook(20,0,now);g.applyLook();return Math.abs(g.yaw-yaw)<=.221;});
 check('visible stair enclosure cap tracks upper deck',()=>g.floors.get(100).stairCap.visible&&!g.floors.get(99).stairCap.visible);
 check('auto sprint and crouch',()=>{const i=g.input;i.configure('easy',true);i.key({type:'keydown',code:'ArrowUp',preventDefault(){}});const ok=i.frame({chasing:true}).running;i.key({type:'keydown',code:'ControlRight',preventDefault(){}});const crouch=!i.frame({chasing:true}).running;i.reset();return ok&&crouch;});
 check('wall collision',()=>{g.p.set(-1.4,base(99),8);follow(3,8);return g.p.x<-.4;});
 g.p.set(-9.8,base(99),9);
 check('stair down 99 to 98',()=>follow(-9.8,20.2)&&follow(-5.4,20.2)&&follow(-5.4,12)&&g.state.floor===98);
 check('stair up 98 to 99',()=>follow(-5.4,20.2)&&follow(-9.8,20.2)&&follow(-9.8,12)&&g.state.floor===99);
 g.p.set(9.8,base(99),9);
 check('starboard staircase descent and return',()=>follow(9.8,20.2)&&follow(5.4,20.2)&&follow(5.4,12)&&g.state.floor===98&&follow(5.4,20.2)&&follow(9.8,20.2)&&follow(9.8,12)&&g.state.floor===99);
 g.reset(99);g.p.set(-9.8,base(99),12);
 check('stair divider blocks crossing before landing',()=>follow(-9.8,15.5)&&!follow(-5.4,15.5)&&g.p.x<-8.1);
 g.reset(99);
 check('wardrobe enter, immobilize and exit',()=>{const o=g.floors.get(99).interactions.find(x=>x.type==='wardrobe');g.p.set(o.x,base(99),o.frontZ+1.1);g.yaw=0;g.state.flashlight=true;g.interact();const entered=g.hidden&&Math.abs(g.p.z-o.insideZ)<.3&&!g.state.flashlight;const frozen=!g.movePlayer(1,0);g.interact();return entered&&frozen&&!g.hidden&&g.p.z>o.frontZ&&g.state.flashlight;});
 check('inventory and drop',()=>{g.state.selectedSlot=1;g.collect('battery');g.state.battery=40;g.use();g.collect('battery');g.drop();return g.state.battery===65&&g.state.inventory[1]===0&&g.records[g.state.floor].dropped.length===1;});
 check('25 percent resistance',()=>{g.state.battery=25;g.grab=2;g.resist();return g.state.hp===70&&g.state.battery===0&&g.grab===0;});
 g.reset(99);
 check('24 percent resistance fails',()=>{g.state.battery=24;g.grab=2;g.resist();return g.state.phase==='dead';});
 g.reset(99);
 await g.modelReady;
 check('AI spider model loaded with crawl and drop',()=>!!g.model&&!!g.crawl&&!!g.land);
 check('restart clears state',()=>g.state.hp===100&&g.state.battery===100&&g.state.inventory[1]===0&&g.enemyPos===null);
 g.reset(95);g.spawnEnemy();g.p.set(8,base(95),-2);
 check('spider pursues player',()=>{const old=g.enemyPos.clone();for(let i=0;i<18;i++)g.updateEnemy(.05);return g.enemyPos.distanceTo(old)>1&&g.state.spiderState==='chasing';});
 g.reset(99);g.spawnEnemy();g.enemyPos.set(-9.8,base(99),10.8);g.p.set(-9.8,base(99),13.5);g.everSeen=false;
 check('spider follows into stairs before floor changes',()=>{g.grace=10;g.updateEnemy(.05);if(!g.stairTravel?.descending)return false;g.p.set(-9.8,base(99)-1.8,17.55);for(let i=0;i<54;i++)g.updateEnemy(.05);return g.stairTravel?.descending&&g.enemyPos.z>14.4&&g.enemyPos.y<base(99);});
 g.reset(95);g.spawnEnemy();g.enemyPos.set(13,base(95),0);g.state.floor=93;g.p.set(-10,base(93),9);g.syncFloors();
 check('spider breaks three decks to intercept',()=>{for(let i=0;i<100;i++)g.updateEnemy(.05);return g.enemyFloor===92&&g.records[95].breached&&g.records[94].breached&&g.records[93].breached&&g.records[92].ceilingBreached;});
 g.reset(81);
 check('80 floor ending',()=>{g.p.set(-9.8,base(81),9);g.records[81].unlocked=true;const f=g.floors.get(81);const door=f.interactions.find(o=>o.type==='door');if(door)f.colliders=f.colliders.filter(c=>c.mesh!==door.mesh);return follow(-9.8,20.2)&&follow(-5.4,20.2)&&follow(-5.4,12)&&g.state.phase==='ending';});
 g.reset(100);
 check('100 to 80 continuous physical descent',()=>{
  for(let n=100;n>80;n--){
   const f=g.floors.get(n),r=g.records[n];
   if(r.switches){for(const o of [...f.interactions].filter(o=>o.type==='switch')){g.target=()=>o;g.interact();}}
   if(r.locked&&!r.unlocked){const drawer=f.interactions.find(o=>o.id==='drawer0');g.target=()=>drawer;g.interact();const door=f.interactions.find(o=>o.type==='door');g.target=()=>door;g.interact();}
   if(!follow(-9.8,12)||!follow(-9.8,20.2)||!follow(-5.4,20.2)||!follow(-5.4,12)||g.state.floor!==n-1){result.push('DETAIL failed floor '+n+' at '+g.p.toArray());return false;}
  }
  delete g.target;
  return g.state.phase==='ending';
 });
 g.menu();
 const node=document.createElement('pre');node.id='test-results';node.textContent=result.join('\n');Object.assign(node.style,{position:'fixed',inset:'10px',zIndex:9999,color:'white',background:'#111',font:'16px monospace',padding:'25px',overflow:'auto'});document.body.append(node);
 return result;
}

