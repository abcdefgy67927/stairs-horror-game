import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Floor, LEVELS, HEIGHT, base, downX, upX, initialRecord, surface } from './world.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const items=['flashlight','battery','bandage','key'];
const maxStack={flashlight:1,battery:4,bandage:3,key:1};
const names={flashlight:'손전등',battery:'건전지',bandage:'붕대',key:'열쇠'};
const broadcast='현재 선내에 생존해 계신 승객 여러분께 안내 말씀드립니다. 현재 구조 작업이 진행 중입니다. 생존하신 승객 여러분께서는 비상계단을 이용하여 1층으로 내려와 주시기 바랍니다.';
function createNight(scene){
 const moon=new THREE.Vector3(-.30,.24,-1).normalize();
 const sky=new THREE.Mesh(new THREE.SphereGeometry(400,40,24),new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{moon:{value:moon}},
  vertexShader:`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec3 moon;varying vec3 vDir;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  void main(){vec3 d=normalize(vDir);float h=max(d.y,0.);vec3 c=mix(vec3(.026,.045,.078),vec3(.002,.005,.015),pow(h,.55));
  float a=acos(clamp(dot(d,moon),-1.,1.));c+=vec3(.10,.18,.29)*exp(-a*16.);c+=vec3(.72,.80,.88)*(1.-smoothstep(.026,.031,a));
  vec2 uv=vec2(atan(d.z,d.x),asin(d.y))*160.;float star=step(.996,hash(floor(uv)))*(1.-smoothstep(.03,.22,length(fract(uv)-.5)))*smoothstep(.03,.2,h);c+=star*.5;
  gl_FragColor=vec4(c,1.);}`
 }));sky.renderOrder=-10;scene.add(sky);
 const water=new THREE.Mesh(new THREE.PlaneGeometry(730,730,1,1),new THREE.ShaderMaterial({uniforms:{time:{value:0},moon:{value:moon}},
  vertexShader:`varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
  fragmentShader:`uniform float time;uniform vec3 moon;varying vec3 world;void main(){
   vec2 p=world.xz;float w=sin(p.x*.65+p.y*.3+time*.8)+sin(p.y*1.3-p.x*.22-time*.7)+.4*sin(p.x*3.6+p.y*2.2+time*1.8);
   vec3 normal=normalize(vec3(.13*cos(p.x*.65+p.y*.3+time*.8),1.,.15*cos(p.y*1.3-p.x*.22-time*.7)));
   vec3 view=normalize(cameraPosition-world);float gleam=pow(max(dot(reflect(-moon,normal),view),0.),22.);
   vec3 c=vec3(.006,.015,.031)+vec3(.005,.009,.015)*w+vec3(.23,.34,.47)*gleam;
   gl_FragColor=vec4(c,1.);
  }`
 }));water.rotation.x=-Math.PI/2;water.position.y=-12;scene.add(water);return {sky,water};
}

export class Game {
 constructor(container,onChange){
  this.container=container;this.notify=onChange;this.input=globalThis.StairsInput();this.settings={mode:this.input.mode,auto:this.input.auto,sensitivity:1,volume:.65};
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x0b111c);this.scene.fog=new THREE.FogExp2(0x0d1521,.018);
  this.camera=new THREE.PerspectiveCamera(75,innerWidth/innerHeight,.06,850);
  this.renderer=new THREE.WebGLRenderer({antialias:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(innerWidth,innerHeight);this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=.79;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;container.appendChild(this.renderer.domElement);
  this.scene.add(new THREE.HemisphereLight(0x92abc9,0x564c3f,.16));this.night=createNight(this.scene);
  this.scene.add(new THREE.AmbientLight(0x8ba4c2,.04));
  this.moonlight=new THREE.DirectionalLight(0xa9c4ec,.24);this.moonlight.castShadow=true;this.moonlight.shadow.mapSize.set(1024,1024);Object.assign(this.moonlight.shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:.5,far:100});this.moonlight.shadow.bias=-.00015;this.scene.add(this.moonlight,this.moonlight.target);
  this.flash=new THREE.SpotLight(0xffedd3,225,30,.69,.62,1.75);this.flash.castShadow=true;this.flash.shadow.mapSize.set(768,768);this.flash.shadow.bias=-.0001;this.scene.add(this.flash,this.flash.target);
  this.flashSpill=new THREE.SpotLight(0xffedd3,47,17,.92,.85,2);this.scene.add(this.flashSpill,this.flashSpill.target);
  this.camera.rotation.order='YXZ';this.scene.add(this.camera);
  const torch=new THREE.Mesh(new THREE.CylinderGeometry(.065,.05,.25,16),new THREE.MeshBasicMaterial({color:0x15191b}));torch.rotation.x=Math.PI/2;torch.position.set(.32,-.26,-.61);this.camera.add(torch);this.torch=torch;
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(.085,.085,.05,16),new THREE.MeshBasicMaterial({color:0x313c45}));cap.rotation.x=Math.PI/2;cap.position.set(.32,-.26,-.75);this.camera.add(cap);this.torchCap=cap;
  this.records={};this.floors=new Map();this.pointer=false;this.mouseFallback=false;this.lockPending=false;this.last=performance.now();this.uiTimer=0;
  this.spider=new THREE.Group();this.scene.add(this.spider);this.spider.visible=false;
  this.modelReady=new GLTFLoader().loadAsync('/assets/models/spider.glb').then(gltf=>{
   this.model=gltf.scene;this.model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;const p=o.geometry.attributes.position;const colors=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const grain=.68+.23*Math.sin(x*29+Math.sin(y*17)*3)*Math.sin(z*23+Math.sin(x*9)*2)+.09*Math.sin((x+y+z)*93);const vein=Math.abs(Math.sin(x*11+Math.sin(y*8)*1.7+z*3))<.095?.56:1;const value=clamp(grain*vein,.24,1);colors.set([value,value*.93,value*.86],i*3);}o.geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats){m.color?.set(m.name.includes('keratin')?0x29201e:m.name.includes('chitin')?0x6d5c50:0x938276);m.roughness=.85;m.vertexColors=true;}}});
   this.spider.add(this.model);this.mixer=new THREE.AnimationMixer(this.model);this.clips=Object.fromEntries(gltf.animations.map(c=>[c.name,this.mixer.clipAction(c)]));this.crawl=Object.values(this.clips).find(a=>/crawl/i.test(a.getClip().name));this.land=Object.values(this.clips).find(a=>/drop/i.test(a.getClip().name));this.crawl?.play();return gltf.animations.map(a=>a.name);
  }).catch(e=>{this.modelError=String(e);console.error(e);});
  this.audio={};for(const name of ['Hull','Crawler','Breach','Landing','Step1','Step2','Step3']){const a=new Audio('/assets/audio/W_'+name+'.wav');a.preload='auto';this.audio[name]=a;}this.audio.Hull.loop=true;this.audio.Crawler.loop=true;
  this.reset(100);this.state.phase='menu';this.bind();this.loop();
 }
 reset(floor=100){
  for(const f of this.floors.values())f.dispose();this.floors.clear();this.records={};
  for(let n=80;n<=100;n++){this.records[n]=initialRecord(n);if(this.records[n].locked)this.records[n].loot.drawer0='key';}
  this.state={phase:'playing',floor,hp:100,stamina:100,battery:100,inventory:[1,0,0,0],selectedSlot:0,spiderState:'waiting',settings:this.settings,flashlight:false,elapsed:0,acquired:0,escapes:0,hint:'',notice:'',tutorial:floor===100?0:4};
  this.p=new THREE.Vector3(-10,base(floor),9);this.yaw=0;this.pitch=0;this.resetLook();this.recover=false;this.hidden=false;this.hiding=null;this.playerStair=null;this.grab=0;this.grace=0;this.ambushCooldown=0;this.lastSeen=null;this.everSeen=false;this.blockedRouteTime=0;this.spawnFloor=90+Math.floor(Math.random()*6);this.enemyFloor=null;this.enemyPos=null;this.waypoints=[];this.pathClock=0;this.lost=0;this.search=0;this.stuck=0;this.spider.visible=false;this.spider.scale.setScalar(1);this.stun=0;this.ambush=null;this.ambushHold=null;this.stairTravel=null;this.roam=null;this.mouseFallback=false;this.lockPending=false;this.input.reset();this.syncFloors();this.updateCamera(0);this.publish();
 }
 syncFloors(){
  for(let n=Math.max(80,this.state.floor-2);n<=Math.min(100,this.state.floor+2);n++){if(!this.floors.has(n))this.floors.set(n,new Floor(n,this.scene,this.records[n]));}
  for(const [n,f] of this.floors){if(Math.abs(n-this.state.floor)>2){f.dispose();this.floors.delete(n);}}
  for(const [n,f] of this.floors){f.group.visible=Math.abs(n-this.state.floor)<=1;f.stairCap.visible=n===Math.min(100,this.state.floor+1);for(const light of f.lights)light.visible=n===this.state.floor;}
 }
 start(floor=100){this.reset(floor);this.lock();this.play('Hull',.25);if(floor===100)this.message('갑작스러운 정전. 30분 후… 이대로 기다릴 순 없겠어.',5);this.publish();}
 lock(){const canvas=this.renderer.domElement;if(document.pointerLockElement===canvas){this.pointer=true;return;}if(this.lockPending)return;this.lockPending=true;canvas.focus();try{if(!canvas.requestPointerLock){this.enableMouseFallback();return;}const result=canvas.requestPointerLock();if(result?.catch)result.catch(()=>this.enableMouseFallback());setTimeout(()=>{if(this.lockPending&&document.pointerLockElement!==canvas)this.enableMouseFallback();},650);}catch{this.enableMouseFallback();}}
 enableMouseFallback(){if(document.pointerLockElement===this.renderer.domElement)return;this.lockPending=false;if(this.state.phase!=='playing')return;this.mouseFallback=true;this.resetLook();this.message('마우스 시점 모드 · 화면 안에서 마우스를 움직이세요. 우클릭 중 커서를 중앙으로 옮길 수 있습니다.',5);this.publish();}
 pause(){if(this.state.phase!=='playing')return;this.state.phase='paused';this.mouseFallback=false;this.lockPending=false;this.input.reset();document.exitPointerLock?.();this.publish();}
 resume(){if(this.state.phase==='paused'){this.state.phase='playing';this.lock();this.publish();}}
 menu(){this.state.phase='menu';this.mouseFallback=false;this.lockPending=false;this.input.reset();document.exitPointerLock?.();this.audio.Hull.pause();this.audio.Crawler.pause();this.publish();}
 configure(changes){Object.assign(this.settings,changes);this.input.configure(this.settings.mode,this.settings.auto);this.publish();}
 event(type,arg){switch(type){case 'START':this.start(arg??100);break;case 'PAUSE':this.pause();break;case 'RESUME':this.resume();break;case 'RESTART':this.start();break;case 'MENU':this.menu();break;case 'SETTINGS':this.configure(arg);break;case 'SELECT':this.state.selectedSlot=arg;break;case 'INTERACT':this.interact();break;case 'USE':if(this.pointer||this.mouseFallback)this.use();else this.lock();break;case 'DROP':this.drop();break;case 'RESIST':this.resist();break;case 'FLASH':this.toggle();break;}this.publish();}
 bind(){
  addEventListener('resize',()=>{this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);});
  const canvas=this.renderer.domElement;canvas.tabIndex=0;canvas.style.outline='none';document.addEventListener('pointerlockchange',()=>{const wasLocked=this.pointer;this.pointer=document.pointerLockElement===canvas;this.lockPending=false;this.resetLook();if(this.pointer){this.mouseFallback=false;this.publish();}else if(wasLocked){this.input.reset();this.pause();}});
  document.addEventListener('pointerlockerror',()=>this.enableMouseFallback());
  addEventListener('blur',()=>{this.input.reset();this.resetLook();});
  document.addEventListener('mousemove',e=>{
   if(this.state.phase!=='playing'){this.fallbackLast=null;return;}
   if(this.pointer){this.queueLook(e.movementX,e.movementY);return;}
   if(!this.mouseFallback||e.target!==canvas||(e.buttons&2)){this.fallbackLast=null;return;}
   const last=this.fallbackLast;this.fallbackLast={x:e.clientX,y:e.clientY};
   if(last)this.queueLook(e.clientX-last.x,e.clientY-last.y);
  });
  document.addEventListener('keydown',e=>{if(this.state.phase!=='playing')return;const a=this.input.key(e,this.grab>0);if(!a)return;if(a==='pause')this.pause();else if(a==='interact')this.interact();else if(a==='flash')this.toggle();else if(a==='resist')this.resist();else if(a==='drop')this.drop();else if(a.startsWith('slot'))this.state.selectedSlot=Number(a.at(-1))-1;});
  document.addEventListener('keyup',e=>this.input.key(e));canvas.addEventListener('pointerdown',e=>{if(e.button!==0||this.state.phase!=='playing')return;e.preventDefault();if(!this.pointer&&!this.mouseFallback){this.lock();return;}if(this.grab)this.resist();else this.use();});canvas.addEventListener('contextmenu',e=>e.preventDefault());
 }
 resetLook(){this.lookX=0;this.lookY=0;this.fallbackLast=null;this.lookResetUntil=performance.now()+90;}
 queueLook(dx,dy,now=performance.now()){
  if(now<(this.lookResetUntil??0)||!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)>180||Math.abs(dy)>180)return;
  this.lookX=clamp((this.lookX??0)+dx,-100,100);
  this.lookY=clamp((this.lookY??0)+dy,-100,100);
 }
 applyLook(){
  const dx=this.lookX??0,dy=this.lookY??0;this.lookX=0;this.lookY=0;
  const sensitivity=.0021*clamp(this.settings.sensitivity,.2,3);
  this.yaw-=clamp(dx*sensitivity,-.22,.22);this.pitch=clamp(this.pitch-clamp(dy*sensitivity,-.22,.22),-1.49,1.49);
  if(this.hidden){this.yaw=clamp(this.yaw,Math.PI-.42,Math.PI+.42);this.pitch=clamp(this.pitch,-.35,.35);}
  if(this.state.tutorial===1&&Math.abs(dx)+Math.abs(dy)>3)this.state.tutorial=2;
 }
 publish(){this.notify?.({...this.state,inventory:[...this.state.inventory],settings:{...this.settings}});}
 message(text,sec=2){this.state.notice=text;this.noticeTime=sec;}
 play(name,volume=1){const a=this.audio[name];if(!a)return;a.volume=clamp(volume*this.settings.volume,0,1);if(!a.loop)a.currentTime=0;a.play().catch(()=>{});}
 toggle(){if(this.hidden)return;if(this.state.battery<=0){this.message('배터리가 없습니다.');return;}this.state.flashlight=!this.state.flashlight;if(this.state.tutorial===3)this.state.tutorial=4;}
 use(){const i=this.state.selectedSlot;if(i===0){this.toggle();return;}if(!this.state.inventory[i])return;if(i===1&&this.state.battery<100){this.state.battery=Math.min(100,this.state.battery+25);this.state.inventory[i]--;this.message('건전지를 사용했습니다.');}if(i===2&&this.state.hp<100){this.state.hp=Math.min(100,this.state.hp+30);this.state.inventory[i]--;this.message('붕대를 사용했습니다.');}}
 collect(type){const i=items.indexOf(type);if(i<0)return false;if(this.state.inventory[i]>=maxStack[type]){this.message('소지품이 가득 찼습니다.');return false;}this.state.inventory[i]++;this.state.acquired++;this.message(names[type]+' 획득');return true;}
 drop(){if(this.hidden)return;const i=this.state.selectedSlot;if(i===0||!this.state.inventory[i])return;const d={type:items[i],x:this.p.x,z:this.p.z};this.records[this.state.floor].dropped.push(d);this.state.inventory[i]--;this.message(names[d.type]+'을(를) 버렸습니다.');}
 target(){
  if(this.hidden)return {type:'exitHiding'};
  const f=this.floors.get(this.state.floor);if(!f)return null;
  const forward=new THREE.Vector2(-Math.sin(this.yaw),-Math.cos(this.yaw));
  const candidates=[...f.interactions,...this.records[f.n].dropped.map((d,i)=>({...d,type:'pickup',item:d.type,idx:i}))];
  return candidates.filter(o=>{const v=new THREE.Vector2(o.x-this.p.x,o.z-this.p.z);if(o.type==="wardrobe"&&(this.p.z<o.frontZ+.15||Math.abs(this.pitch)>.8||v.length()>1.65))return false;return v.length()<2.6&&v.normalize().dot(forward)>.20;}).sort((a,b)=>dist(this.p,a)-dist(this.p,b))[0];
 }
 interact(){
  if(this.grab)return;const o=this.target();if(!o)return;const f=this.floors.get(this.state.floor);const r=this.records[this.state.floor];
  if(o.type==='exitHiding'){
   const hiding=this.hiding;if(!hiding)return;
   const exit=this.safePoint(this.state.floor,hiding.wardrobe.x,hiding.wardrobe.frontZ+.85);
   this.p.set(exit.x,base(this.state.floor),exit.z);this.yaw=hiding.yaw;this.pitch=hiding.pitch;this.resetLook();this.state.flashlight=hiding.flashlight&&this.state.battery>0;
   hiding.wardrobe.doorUntil=this.state.elapsed+.40;this.hidden=false;this.hiding=null;this.input.reset();this.message('옷장에서 나왔습니다.');return;
  }
  if(o.type==='wardrobe'){
   if(this.p.z<o.frontZ+.15||dist(this.p,o)>1.65){this.message('옷장 정면으로 다가가세요.');return;}
   o.doorUntil=this.state.elapsed+.40;this.hiding={wardrobe:o,yaw:this.yaw,pitch:this.pitch,flashlight:this.state.flashlight};
   this.p.set(o.x,base(this.state.floor),o.insideZ-.12);this.yaw=Math.PI;this.pitch=0;this.resetLook();this.state.flashlight=false;this.hidden=true;this.input.reset();this.message('옷장에 숨었습니다. E 키로 나가기');return;
  }
  if(o.type==="switch"){if(!r.opened[o.id]){r.opened[o.id]=true;r.switches=Math.max(0,r.switches-1);f.interactions=f.interactions.filter(q=>q!==o);this.message("비상 전원 작동 · 남은 장치 "+r.switches);if(r.switches===0){r.unlocked=true;this.unlockDoors(f);}}return;}if(o.type==='door'){if(r.switches>0){this.message("비상 전원 장치를 먼저 작동하세요.");return;}if(this.state.inventory[3]||r.unlocked){if(!r.unlocked)this.state.inventory[3]--;r.unlocked=true;this.unlockDoors(f);this.message('비상구 잠금 해제');}else this.message('열쇠가 필요합니다.');return;}
  if(o.type==='pickup'){if(this.collect(o.item))r.dropped.splice(o.idx,1);return;}
  if(o.type==='drawer'){
   if(!r.opened[o.id]){r.opened[o.id]=true;o.group.position.z+=.38;if(this.state.tutorial===2)this.state.tutorial=3;}
   const item=r.loot[o.id];if(item&&this.collect(item))r.loot[o.id]=null;else if(!item)this.message('빈 서랍입니다.');
   else return;
  }
 }
 unlockDoors(f){const doors=f.interactions.filter(o=>o.type==='door');for(const door of doors)door.mesh.visible=false;f.colliders=f.colliders.filter(c=>!doors.some(d=>d.mesh===c.mesh));f.interactions=f.interactions.filter(o=>o.type!=='door');}
 blocked(n,x,z,radius=.36){
  const f=this.floors.get(n);if(!f)return false;
  return f.colliders.some(o=>Math.abs(x-o.x)<o.w/2+radius&&Math.abs(z-o.z)<o.d/2+radius);
 }
 movePlayer(dx,dz){
  const p=this.p;let moved=false;if(this.hidden)return false;
  for(const [offsetX,offsetZ] of [[dx,0],[0,dz]]){const x=p.x+offsetX,z=p.z+offsetZ;
   const candidates=[];
   for(let n=Math.max(80,this.state.floor-2);n<=Math.min(100,this.state.floor+2);n++){const y=surface(n,x,z);if(y!==null&&Math.abs(y-p.y)<.38)candidates.push({n,y});}
   if(!candidates.length)continue;candidates.sort((a,b)=>Math.abs(a.y-p.y)-Math.abs(b.y-p.y));const q=candidates[0];
   const collisionFloor=clamp(Math.round(q.y/HEIGHT)+80,80,100);if(z<=13.2&&this.blocked(collisionFloor,x,z))continue;
   p.set(x,q.y,z);moved=true;
  }
  if(p.z>13.2&&!this.playerStair)this.playerStair={side:Math.sign(p.x),descending:Math.abs(p.x)>7.6,from:this.state.floor};
  if(p.z<12.7){this.playerStair=null;const n=clamp(Math.round(p.y/HEIGHT)+80,80,100);if(n!==this.state.floor){this.state.floor=n;this.syncFloors();this.message(LEVELS[n],2);if(n===80)this.end();}}
  return moved;
 }
 updateCamera(dt){const f=this.input.frame();const bob=(f.forward||f.x)?Math.sin(this.state.elapsed*(f.running?13:8))*.035:0;this.camera.position.set(this.p.x,this.p.y+(this.hidden?1.37:f.crouch?1.13:1.65)+bob,this.p.z);this.camera.rotation.set(this.pitch,this.yaw,0);this.torch.position.y=-.26+bob*.5;this.flash.position.copy(this.camera.position);this.flash.target.position.copy(this.camera.position).add(this.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(9));this.flash.visible=!this.hidden&&this.state.flashlight&&this.state.battery>0;this.flashSpill.position.copy(this.flash.position);this.flashSpill.target.position.copy(this.flash.target.position);this.flashSpill.visible=this.flash.visible;this.night.sky.position.copy(this.camera.position);this.moonlight.position.set(-15,this.p.y+12,-48);this.moonlight.target.position.set(0,this.p.y,0);this.night.water.material.uniforms.time.value=this.state.elapsed;this.torch.visible=this.state.phase==='playing'&&!this.hidden;this.torchCap.visible=this.torch.visible;}
 path(n,start,goal){
  const step=.75, originX=-17,originZ=-12,cols=46,rows=33;
  const encode=(x,z)=>z*cols+x;const decode=id=>[id%cols,Math.floor(id/cols)];const pos=id=>{const [x,z]=decode(id);return {x:originX+x*step,z:originZ+z*step};};
  const nearest=p=>{let best=-1,d=Infinity;for(let z=0;z<rows;z++)for(let x=0;x<cols;x++){const id=encode(x,z),q=pos(id);if(this.blocked(n,q.x,q.z,.5))continue;const v=dist(p,q);if(v<d){best=id;d=v;}}return best;};
  const a=nearest(start),b=nearest(goal);if(a<0||b<0)return [];
  const pending=[a],came=new Map(),g=new Map([[a,0]]),closed=new Set();
  while(pending.length){pending.sort((i,j)=>g.get(i)+dist(pos(i),pos(b))-g.get(j)-dist(pos(j),pos(b)));const id=pending.shift();if(id===b){const route=[];let q=id;while(q!==a){route.unshift(pos(q));q=came.get(q);}return [pos(a),...route];}if(closed.has(id))continue;closed.add(id);const [x,z]=decode(id);for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,nz=z+dz;if(nx<0||nx>=cols||nz<0||nz>=rows)continue;const k=encode(nx,nz),p=pos(k);if(closed.has(k)||this.blocked(n,p.x,p.z,.5)||!this.clearLine(n,pos(id),p,.48))continue;const v=g.get(id)+step;if(v<(g.get(k)??Infinity)){g.set(k,v);came.set(k,id);pending.push(k);}}}
  return [];
 }
 clearLine(n,a,b,radius=.22){const delta=dist(a,b),steps=Math.ceil(delta/.35);for(let i=1;i<steps;i++){const t=i/steps;if(this.blocked(n,a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,radius))return false;}return true;}
 spawnEnemy(){this.enemyFloor=this.state.floor;const spot=this.safePoint(this.enemyFloor,14,-2);this.enemyPos=new THREE.Vector3(spot.x,base(this.enemyFloor),spot.z);this.state.spiderState='roaming';this.spider.visible=true;this.spider.rotation.y=Math.PI;this.message('위쪽에서 기묘한 마찰음이 들린다…',3);}
 safePoint(n,x,z){for(let r=0;r<=8;r+=.5)for(let k=0;k<16;k++){const a=k*Math.PI/8,q={x:x+Math.cos(a)*r,z:z+Math.sin(a)*r};if(Math.abs(q.x)<17&&Math.abs(q.z)<12&&!this.blocked(n,q.x,q.z,.58))return q;}return {x:-3,z:0};}
  breachFloor(n){this.records[n].breached=true;this.records[n-1].ceilingBreached=true;this.floors.get(n)?.addBreach();this.floors.get(n-1)?.openCeiling();}
  updateEnemy(dt){
  const s=this.state;if(!this.enemyPos){if(s.floor<=this.spawnFloor&&s.floor>80)this.spawnEnemy();else return;}
  this.grace=Math.max(0,this.grace-dt);this.ambushCooldown=Math.max(0,this.ambushCooldown-dt);
  if(this.grab>0){this.grab-=dt;if(this.grab<=0)this.die();return;}
  if(this.stun>0){this.stun-=dt;s.spiderState='stunned';if(this.stun<=0)s.spiderState='search';this.crawl?.setEffectiveTimeScale(0);return;}
  const e=this.enemyPos, same=this.enemyFloor===s.floor, distance=dist(e,this.p);
  if(this.ambushHold){
   this.ambushHold.time-=dt;
   if(s.floor<=this.enemyFloor||s.floor>this.ambushHold.playerFloor||this.ambushHold.time<=0)this.ambushHold=null;
   else{this.spider.position.copy(e);this.spider.visible=Math.abs(this.enemyFloor-s.floor)<=1;s.spiderState='search';this.crawl?.setEffectiveTimeScale(.12);this.mixer?.update(dt);return;}
  }
  const playerOnStairs=this.p.z>13.2;
  const heardStairs=same&&playerOnStairs&&!this.hidden&&distance<32;
  const stairVisible=playerOnStairs&&e.z>13.2&&Math.sign(e.x)===Math.sign(this.p.x)&&Math.abs(e.y-this.p.y)<2.4;
  const visible=same&&!this.hidden&&distance<26&&((!playerOnStairs&&this.clearLine(s.floor,e,this.p))||stairVisible);
  if(visible||heardStairs){this.everSeen=true;s.spiderState='chasing';this.lastSeen={x:this.p.x,z:this.p.z};this.lost=0;this.search=0;}else if(s.spiderState==='chasing'){this.lost+=dt;if(this.lost>10){s.spiderState='search';this.search=15;}}else if(s.spiderState==='search'){this.search-=dt;if(this.search<=0){s.spiderState='roaming';this.roam=null;}}
  // Break a maximum of three decks, after reaching the breach location.
  if(!this.ambush&&this.enemyFloor-s.floor>=2&&this.ambushCooldown<=0&&s.floor>81&&!this.stairTravel){
   this.ambush={phase:'approach',timer:0,target:Math.max(81,s.floor-1,this.enemyFloor-3)};
   this.ambushCooldown=22;this.waypoints=[];this.pathClock=0;
  }
  if(!this.ambush&&!this.stairTravel&&s.floor>this.enemyFloor&&this.records[this.enemyFloor].ceilingBreached){this.ambush={phase:'climb',target:this.enemyFloor+1,timer:0};this.pathClock=0;}
  if(this.ambush?.phase==='climb'&&dist(e,{x:13,z:0})<2.2){this.ambush.phase='ascending';this.ambush.timer=1.1;this.play('Landing',.35);}
  if(this.ambush?.phase==='ascending'){this.ambush.timer-=dt;e.y=base(this.enemyFloor)+HEIGHT*(1-Math.max(0,this.ambush.timer)/1.1);this.spider.position.copy(e);if(this.ambush.timer<=0){this.enemyFloor++;const q=this.safePoint(this.enemyFloor,14.8,1.8);e.set(q.x,base(this.enemyFloor),q.z);this.ambush=null;this.pathClock=0;s.spiderState='search';this.search=10;}return;}
  if(this.ambush&&this.ambush.phase==='approach'&&dist(e,{x:13,z:0})<.75){
   this.ambush.phase='drop';this.ambush.timer=.75;s.spiderState='breach';
   this.message('위쪽 바닥이 무너지는 소리가 들린다!',3);this.play('Breach',.8);
  }
  if(this.ambush?.phase==='drop'){
   this.ambush.timer-=dt;s.spiderState='breach';
   if(this.ambush.timer<=0){
    this.breachFloor(this.enemyFloor);this.enemyFloor--;this.ambush.timer=.75;
    this.play('Landing',.6);
    if(this.enemyFloor<=this.ambush.target){
     const q=this.safePoint(this.enemyFloor,14.8,1.8);e.set(q.x,base(this.enemyFloor),q.z);this.ambushHold={playerFloor:s.floor,time:12};this.ambush=null;this.waypoints=[];this.pathClock=0;s.spiderState='search';this.search=12;this.lastSeen={x:this.p.x,z:this.p.z};
    }
   }
   e.y=THREE.MathUtils.lerp(e.y,base(this.enemyFloor),Math.min(1,dt*10));this.spider.position.copy(e);this.spider.visible=Math.abs(this.enemyFloor-s.floor)<=1;this.mixer?.update(dt);return;
  }
  this.pathClock-=dt;
  let goal;
  if(this.ambush?.phase==='approach'){goal={x:13,z:0};}
  else if(this.ambush?.phase==='climb'){goal=this.safePoint(this.enemyFloor,13,0);}
  else if(!same||this.stairTravel||heardStairs||(playerOnStairs&&this.everSeen)){
   if(!this.stairTravel){
    const descending=same?(this.playerStair?.descending??(this.p.y<base(s.floor)||Math.abs(this.p.x)>7.6)):this.enemyFloor>s.floor;
    const landingLevel=descending?this.enemyFloor:this.enemyFloor+1;
    const side=(playerOnStairs?this.p.x:e.x)>0?-1:1;
    const lane=side*(descending?downX(landingLevel):upX(landingLevel));
    const exitLane=side*(descending?upX(landingLevel):downX(landingLevel));
    this.stairTravel={descending,landingLevel,points:[{x:lane,z:11.8},{x:lane,z:13.5},{x:lane,z:20.2},{x:exitLane,z:20.2},{x:exitLane,z:12.1}],index:0};
   }
   const travel=this.stairTravel;
   goal=travel.points[travel.index];
   if(dist(e,goal)<.40){
    travel.index++;
    this.waypoints=[];this.pathClock=0;
    if(travel.index===1&&travel.descending){const floor=this.floors.get(this.enemyFloor);if(floor?.interactions.some(o=>o.type==='door')){this.records[this.enemyFloor].unlocked=true;this.unlockDoors(floor);}}
    if(travel.index>=travel.points.length){this.enemyFloor+=travel.descending?-1:1;e.y=base(this.enemyFloor);this.stairTravel=null;return;}
    goal=travel.points[travel.index];
   }  }else if(s.spiderState==='chasing')goal=visible?this.p:this.lastSeen;
  else if(s.spiderState==='search'&&this.lastSeen)goal=this.lastSeen;
  else{if(!this.roam||dist(e,this.roam)<1.5)this.roam={x:-13+Math.random()*27,z:-9+Math.random()*20};goal=this.roam;}
  if(!goal)return;
  if(this.pathClock<=0){this.pathClock=.55;const onStairs=this.stairTravel&&this.stairTravel.index>=1;this.waypoints=onStairs||this.clearLine(this.enemyFloor,e,goal,.50)?[goal]:this.path(this.enemyFloor,e,goal);if(!this.waypoints.length){this.blockedRouteTime+=.55;this.roam=null;}else this.blockedRouteTime=0;}
  const q=this.waypoints[0];if(q){const d=dist(e,q);if(d<.27)this.waypoints.shift();else{const speed=this.stairTravel?3.25:this.ambush?4.25:s.spiderState==='chasing'?4.9:2.15;const k=Math.min(1,speed*dt/d),nx=e.x+(q.x-e.x)*k,nz=e.z+(q.z-e.z)*k;if((this.stairTravel&&this.stairTravel.index>=1)||!this.blocked(this.enemyFloor,nx,nz,.49)){this.spider.rotation.y=Math.atan2(q.x-e.x,q.z-e.z)+Math.PI;e.x=nx;e.z=nz;this.stuck=0;}else if((this.stuck+=dt)>1.5){this.waypoints=[];this.pathClock=0;this.roam=null;}}}
  if(this.stairTravel&&this.stairTravel.index>=1){
   const upper=base(this.stairTravel.landingLevel),progress=clamp((e.z-14.4)/4.2,0,1);
   const firstFlight=Math.abs(Math.abs(e.x)-9.8)<Math.abs(Math.abs(e.x)-5.4);
   e.y=e.z>=18.6?upper-HEIGHT/2:firstFlight?upper-progress*HEIGHT/2:upper-HEIGHT+progress*HEIGHT/2;
  }else e.y=base(this.enemyFloor);
  this.spider.position.copy(e);this.spider.visible=Math.abs(this.enemyFloor-s.floor)<=1;
  const squeeze=e.z>12||Math.abs(e.x)<2;this.spider.scale.lerp(new THREE.Vector3(squeeze?.54:1,squeeze?.56:1,squeeze?.54:1),dt*5);
  this.crawl?.setEffectiveTimeScale(s.spiderState==='chasing'?1.5:.6);this.mixer?.update(dt);
  if(!this.hidden&&same&&dist(e,this.p)<1.7&&Math.abs(e.y-this.p.y)<1.2&&this.grace<=0&&visible){this.grab=2;this.message('붙잡혔습니다! '+this.input.hints.flash+' 저항 (배터리 25%)',2);}
  if(same&&distance<30){this.audio.Crawler.volume=clamp((1-distance/30)*this.settings.volume*.80,.02,.8);if(this.audio.Crawler.paused)this.play('Crawler',clamp(1-distance/30,.12,.9));}else this.audio.Crawler.pause();
 }
 resist(){if(this.grab<=0)return;if(this.state.battery<25){this.die();return;}this.state.battery-=25;this.state.hp-=30;if(this.state.hp<=0){this.die();return;}this.grab=0;this.stun=5;this.grace=7;this.state.escapes++;this.message('거미에게서 벗어났습니다!',2);}
 die(){this.state.phase='dead';this.input.reset();document.exitPointerLock?.();this.audio.Crawler.pause();this.audio.Hull.pause();this.publish();}
 end(){this.state.phase='ending';this.input.reset();document.exitPointerLock?.();this.audio.Crawler.pause();this.audio.Hull.pause();this.message(broadcast,20);if('speechSynthesis'in window){const u=new SpeechSynthesisUtterance(broadcast);u.lang='ko-KR';u.rate=.9;u.volume=this.settings.volume;window.speechSynthesis.speak(u);}this.publish();}
 loop(){requestAnimationFrame(()=>this.loop());const now=performance.now(),dt=Math.min(.05,(now-this.last)/1000);this.last=now;const s=this.state;
  if(s.phase==='playing'){
   this.applyLook();s.elapsed+=dt;this.noticeTime=(this.noticeTime??0)-dt;if(this.noticeTime<=0)s.notice='';
   const f=this.input.frame({chasing:s.spiderState==='chasing',stamina:this.recover?0:s.stamina,blocked:this.grab>0||this.hidden});
   if(f.running)s.stamina=Math.max(0,s.stamina-dt*12.5);else s.stamina=Math.min(100,s.stamina+dt*100/6);if(s.stamina<=0)this.recover=true;if(s.stamina>=25)this.recover=false;
   if(f.x||f.forward){const v=f.crouch?1.8:f.running?6.5:3.5;const dx=(Math.cos(this.yaw)*f.x-Math.sin(this.yaw)*f.forward)*v*dt,dz=(-Math.sin(this.yaw)*f.x-Math.cos(this.yaw)*f.forward)*v*dt;this.movePlayer(dx,dz);if(s.tutorial===0)s.tutorial=1;this.stepTime=(this.stepTime??0)-dt;if(this.stepTime<=0){this.play('Step'+(1+Math.floor(Math.random()*3)),f.running?.45:.2);this.stepTime=f.running?.28:.46;}}
   if(s.flashlight){s.battery=Math.max(0,s.battery-dt*100/180);if(!s.battery)s.flashlight=false;}
   if(s.phase==='playing')this.updateEnemy(dt);
   const target=this.target();s.hint=this.grab>0?'['+this.input.hints.flash+'] 저항':target?'['+this.input.hints.interact+'] '+({drawer:'서랍 열기',wardrobe:'숨기',door:'잠금 해제',switch:'비상 전원 작동',pickup:'아이템 줍기',exitHiding:'나가기'}[target.type]||'상호작용'):'';
   for(const f of this.floors.values())for(const o of f.interactions)if(o.type==="wardrobe")for(const door of o.doors){const angle=(o.doorUntil??0)>s.elapsed?door.side*1.35:0;door.pivot.rotation.y=THREE.MathUtils.lerp(door.pivot.rotation.y,angle,Math.min(1,dt*12));}this.updateCamera(dt);
  }
  this.renderer.render(this.scene,this.camera);this.uiTimer+=dt;if(this.uiTimer>.09){this.uiTimer=0;this.publish();}
 }
}
export { broadcast };





