import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const LEVELS = {100:'계약실',99:'전망 라운지',98:'휴게실',97:'객실',96:'전망 라운지',95:'라운지',94:'객실',93:'라운지',92:'복합 휴게실',91:'라운지',90:'식당',89:'휴게실',88:'객실',87:'라운지',86:'복합 휴게실',85:'상영관',84:'라운지',83:'객실',82:'라운지',81:'복합 휴게실',80:'구조 방송'};
export const HEIGHT=4.8;
export const base = n => (n-80)*HEIGHT;
export const downX=n=>-9.8;
export const upX=n=>-5.4;
const boxGeo=new THREE.BoxGeometry(1,1,1), rounded=new RoundedBoxGeometry(1,1,1,2,.07);
const loader=new THREE.TextureLoader();
const texture=(name,repeatX=1,repeatY=1)=>{
 const t=loader.load('/assets/textures/'+name+'.png');t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeatX,repeatY);t.anisotropy=4;return t;
};
const mat=(color, map=null, roughness=.7, metalness=0)=>new THREE.MeshStandardMaterial({color,map,roughness,metalness});
const M={
 floor:mat(0xbba99d,texture('floor_dark_wood',9,6),.65),
 wall:mat(0xdad2be,texture('wallpaper',3,2),.95),
 ceiling:mat(0xc5c3bd,texture('ceiling',8,6),.95),
 wood:mat(0xa08262,texture('walnut'),.6),
 brass:mat(0xb28c49,texture('brass'),.4,.65),
 steel:mat(0x777e83,texture('steel'),.7,.25),
 cloth:mat(0xcac0a8,null,.91), dark:mat(0x17202a), carpet:mat(0x716755,texture('carpet',3,2),.87),
 leaf:mat(0x43573d), frame:mat(0x44352a), painting:mat(0x7c8b86),
 lamp:new THREE.MeshStandardMaterial({color:0xffd6a0,emissive:0x9f5524,emissiveIntensity:1.1}),
 exit:new THREE.MeshStandardMaterial({color:0x6effa1,emissive:0x28bd6b,emissiveIntensity:1.5}),
 red:new THREE.MeshStandardMaterial({color:0xff3030,emissive:0xc00000,emissiveIntensity:.8})
};
const ocean=loader.load('/assets/backgrounds/ocean.png');ocean.colorSpace=THREE.SRGBColorSpace;
const seaMat=new THREE.MeshBasicMaterial({map:ocean,color:0x7b9ab9});
const textCache=new Map();
function sign(text,color='#c5b88e',bg='#18282c'){
 const id=text+'|'+color+'|'+bg;if(textCache.has(id))return textCache.get(id);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const ctx=canvas.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);ctx.fillStyle=color;ctx.font='bold 52px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,64);
 const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;const material=new THREE.MeshBasicMaterial({map:t});textCache.set(id,material);return material;
}
export class Floor {
 constructor(n,scene,record){
  this.n=n;this.group=new THREE.Group();this.group.position.y=base(n);this.colliders=[];this.interactions=[];this.record=record;this.lights=[];
  scene.add(this.group);this.build();
 }
 b(x,y,z,w,h,d,m,solid=false,soft=false,parent=this.group){
  const mesh=new THREE.Mesh(soft?rounded:boxGeo,m);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.receiveShadow=true;mesh.castShadow=solid;parent.add(mesh);
  if(solid)this.colliders.push({x,z,w,d,mesh});return mesh;
 }
 cylinder(x,y,z,r,h,m,parent=this.group){
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,24),m);mesh.position.set(x,y,z);mesh.receiveShadow=true;parent.add(mesh);return mesh;
 }
 label(text,x,y,z,w=2.4,h=.55,rot=0,col='#c5b88e',bg='#18282c'){
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),sign(text,col,bg));mesh.position.set(x,y,z);mesh.rotation.y=rot;this.group.add(mesh);return mesh;
 }
 light(x,y,z,color,power,distance=15){
  const light=new THREE.PointLight(color,power,distance,2);light.position.set(x,y,z);this.group.add(light);this.lights.push(light);
 }
 wall(x,z,w,d){
  this.b(x,2.25,z,w,4.5,d,M.wall,true);
  this.b(x,.19,z,w+.03,.38,d+.06,M.wood);
  this.b(x,1.17,z,w+.04,.12,d+.065,M.wood);
  this.b(x,4.37,z,w+.04,.18,d+.04,M.wood);
 }
 sofa(x,z,rot=0){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot;this.group.add(g);
  this.b(0,.31,0,3.15,.35,1.2,M.wood,false,true,g);
  for(const side of [-1,1])this.b(side*1.37,.64,0,.34,.64,1.18,M.cloth,false,true,g);
  this.b(0,.88,-.45,2.55,.95,.31,M.cloth,false,true,g);
  for(const side of [-1,1])this.b(side*.63,.57,.05,1.22,.26,.87,M.cloth,false,true,g);
  this.colliders.push({x,z,w:rot?1.3:3.2,d:rot?3.2:1.3});
 }
 table(x,z,r=.75){
  this.cylinder(x,.65,z,r,.13,M.wood);this.cylinder(x,.31,z,.17,.6,M.brass);this.cylinder(x,.07,z,.46,.14,M.wood);
  this.colliders.push({x,z,w:r*2,d:r*2});
 }
 dresser(x,z,id,type='drawer'){
  const h=type==='wardrobe'?2.7:1.15,w=type==='wardrobe'?1.8:1.9,d=.78;
  this.b(x,h/2,z,w,h,d,M.wood,true,true);
  const group=new THREE.Group();group.position.set(x,0,z+d/2);this.group.add(group);
  if(type==='wardrobe'){
    for(const a of [-1,1]){this.b(a*.43,1.35,.04,.82,2.53,.09,M.wood,false,true,group);this.b(a*.1,1.35,.11,.045,.26,.06,M.brass,false,false,group);}
  }else{
    for(let i=0;i<3;i++){this.b(0,.25+i*.32,.06,w-.12,.28,.12,M.wood,false,true,group);this.b(0,.25+i*.32,.16,.36,.06,.08,M.brass,false,true,group);}
  }
  const obj={type,id,x,z:z+.77,group,open:!!this.record.opened[id]};if(type==='drawer'&&obj.open)group.position.z+=.38;this.interactions.push(obj);
 }
 plants(x,z){
  this.cylinder(x,.34,z,.48,.68,M.frame);this.cylinder(x,.71,z,.42,.09,M.dark);
  for(let i=0;i<7;i++){const stem=new THREE.Mesh(new THREE.CylinderGeometry(.025,.04,1.1,5),M.leaf);stem.position.set(x,.98,z);stem.rotation.z=(i-3)*.16;this.group.add(stem);const frond=new THREE.Mesh(new THREE.SphereGeometry(.4,8,6),M.leaf);frond.scale.set(.4,1.15,.24);frond.position.set(x+Math.sin(i*2.4)*.4,1.55+i%2*.22,z+Math.cos(i*2.4)*.4);frond.rotation.z=(i-3)*.3;this.group.add(frond);}
 }
 build(){
  const n=this.n;
  this.b(0,-.13,0,36,.26,26,M.floor);
  this.b(0,4.64,0,36,.28,26,M.ceiling); for(let x=-15;x<=15;x+=6){this.b(x,4.41,0,.09,.12,26,M.wood);for(let z=-10;z<=10;z+=5){this.b(x,4.37,z,1.3,.06,.39,M.steel);}} for(let z=-10;z<=10;z+=5)this.b(0,4.41,z,36,.12,.08,M.wood);
  this.wall(-18,0,.28,26);
  this.wall(18,0,.28,26);
  // Continuous hull with panoramic night-sea windows.
  for(let i=0;i<6;i++){const x=-15+i*6;this.wall(x-2.9,-13,.28,.3);this.b(x,.55,-13,5.72,1.1,.3,M.wall,true);this.b(x,4.15,-13,5.72,.7,.3,M.wall);this.b(x,2.45,-13.12,5.65,2.75,.07,seaMat,true);this.b(x,1.12,-12.9,5.7,.11,.17,M.brass);this.b(x,3.8,-12.9,5.7,.11,.17,M.wood);}
  this.wall(5,-10.6,.28,4.8);this.wall(5,0,.28,9);this.wall(5,10.6,.28,4.8);
  for(const z of [-6.7,6.7]){this.b(5,3.95,z,.36,1.05,3.7,M.wood);this.b(5,.07,z,.65,.14,3.7,M.brass);}
  this.wall(-15,13,6,.28);this.wall(7.1,13,21.8,.28);
  for(const x of [-11.95,-7.6,-3.2])this.b(x,2.25,13,.40,4.5,.32,M.wood,true);
  for(const x of [downX(n),upX(n)]){
   this.b(x,3.85,13,3.65,1.3,.25,M.wall);
   this.label(x===downX(n)?'↓ 비상계단':'↑ 비상계단',x,3.4,12.8,2.7,.55,Math.PI,'#8fffba','#174335');
   const isDown=x===downX(n);
   if((isDown&&n===80)||(!isDown&&n===100))this.b(x,1.65,13,3.65,3.3,.28,M.steel,true);
   else{
    const locked=isDown&&(this.record.locked||this.record.switches>0)&&!this.record.unlocked;
    const door=locked?this.b(x,1.65,13,3.6,3.3,.18,M.steel,true):null;
    if(door){this.interactions.push({type:'door',x,z:12.35,id:'door',mesh:door});}
    this.b(x-1.83,1.7,12.86,.09,3.4,.15,M.steel);this.b(x+1.83,1.7,12.86,.09,3.4,.15,M.steel);this.b(x,3.34,12.85,3.75,.1,.15,M.brass);
   }
  }
  this.label(String(n)+'층',-14.5,2.9,12.8,1.9,.63,Math.PI);
  this.b(-16,1.65,12.5,3.2,3.3,.42,M.steel,true);this.b(-16,1.65,12.25,.045,3.2,.05,M.dark);this.label('엘리베이터 · 운행 중지',-16,3.48,12.23,3,.42,Math.PI);
  const kind=LEVELS[n]; if(n===90||n===85){for(let i=0;i<(n===90?2:1);i++){const x=13,z=-2+i*6;this.b(x,1.35,z,.48,.65,.18,M.steel);this.b(x,1.45,z+.11,.14,.25,.17,M.red);this.label("비상 전원",x,1.94,z+.14,1.5,.35);if(!this.record.opened["switch"+i])this.interactions.push({type:"switch",id:"switch"+i,x,z:z+.6});}}
  if(kind==='식당'){
    for(const x of [-11,-4,11])for(const z of [-7,1,8]){this.table(x,z,1.25);for(const d of [-1,1])this.sofa(x,z+d*2);}
  }else if(kind==='상영관'){
    this.b(13,2.6,-10.5,8,3.6,.15,M.dark,true);
    for(let i=0;i<4;i++)for(const x of [8,11,14,17]){this.b(x,.45,-4+i*2.4,1.05,.8,1.05,M.cloth,true,true);this.b(x,.93,-4+i*2.4+.4,1.05,.9,.18,M.frame);}
    this.b(13,.1,-8,9,.2,2,M.wood);
  }else{
   for(const x of [-13,-3,12]){this.sofa(x,-8);this.table(x,-5.7);}
   if(kind==='객실'){for(const x of [-12,0,12]){this.b(x,.46,2,2.5,.8,3.8,M.wood,true,true);this.b(x,.94,2,2.38,.22,3.55,M.cloth,false,true);}}
   else{this.sofa(-11,3,Math.PI/2);this.table(-8.8,3);this.b(10,.75,1,3.6,1.5,1.2,M.wood,true,true);}
  }
  for(const [i,x,z] of [[0,-16,-3],[1,-2,10],[2,15,-5],[3,14,10]])this.dresser(x,z,'drawer'+i);
  this.dresser(-16,5,'wardrobe0','wardrobe');this.dresser(16,5,'wardrobe1','wardrobe');
  for(const x of [-16,3,16])this.plants(x,-10.8);
  for(const x of [-13,-2,9,15]){
   this.b(x,4.4,-2,.32,.16,3.4,M.steel);this.b(x,4.29,-2,.22,.06,3.0,M.lamp);
   this.b(x,2.7,12.72,.24,.48,.18,M.brass);this.b(x,2.85,12.55,.26,.28,.18,M.lamp);this.light(x,2.7,11.8,0xffad65,n<90?25:45,10);
  }
  for(const z of [-5,6])for(const x of [-11,1,12])this.light(x,3.7,z,0x9db8e2,n<88?15:30,16);
  for(const x of [-10,0,10])this.light(x,2.9,-11.4,0x78abf0,90,17);
  this.label(kind,0,3.6,-12.8,4,.75,0); for(const z of [-6,2,10]){this.b(-17.72,2.6,z,.08,.95,1.55,M.brass);this.b(-17.65,2.6,z,.08,.81,1.4,M.painting);} for(const x of [-12,-2,10]){this.b(x,.015,-6,4.25,.03,3.1,M.carpet);}
  // U-shaped stairs: two sloped lanes and a common intermediate landing.
  if(n>80){
   for(let i=0;i<14;i++){
    const z=14.4+i*.3;
    const y=-i*HEIGHT/28;
    this.b(downX(n),y-.09,z,3.65,.18,.31,M.wood);
    this.b(downX(n),y+.015,z+.14,3.64,.035,.038,M.brass);
    const y2=-HEIGHT/2-i*HEIGHT/28;
    this.b(upX(n),y2-.09,18.3-i*.3,3.65,.18,.31,M.wood);
    this.b(upX(n),y2+.015,18.3-i*.3-.14,3.64,.035,.038,M.brass);
   }
   this.b(-7.6,-HEIGHT/2-.12,20.4,8.2,.24,3.8,M.floor);
   for(const side of [-12.1,-7.6,-3.1]){
    for(let k=0;k<7;k++){
     const z=14.4+k*.6;
     const lane=side===-3.1?upX(n):downX(n);
     const yy=(side===-3.1?-HEIGHT+((z-14.4)/4.2)*HEIGHT/2:-(z-14.4)/4.2*HEIGHT/2);
     this.b(side,yy+.55,z,.08,1.1,.08,M.steel);
    }
   }
   this.b(-12.2,-2,19,.3,5.6,11,M.wall);this.b(-3,-2,19,.3,5.6,11,M.wall);this.b(-7.6,-2,24.1,9.2,5.6,.28,M.wall);
   this.light(-7.6,-1.9,20.2,0xffa35c,70,10);
  }
 }
 dispose(){this.group.removeFromParent();}
}
export const initialRecord=n=>({opened:{},loot:{drawer0:n%3===0?'bandage':'battery',drawer1:n%5===0?'battery':null,drawer2:n%4===0?'bandage':null,drawer3:null},locked:[97,92,88,86,81].includes(n),switches:n===90?2:n===85?1:0,unlocked:false,dropped:[]});
export function surface(n,x,z){
 if(z>=-12.85&&z<=12.85&&x>=-17.85&&x<=17.85)return base(n);
 if(x< -11.95||x> -3.2||z>23.8||z<12.85)return null;
 // A floor has two doors: one to the descending flight, the other to the ascending flight.
 if(z<14.4)return base(n);
 if(n>80){
  if(Math.abs(x-downX(n))<1.9&&z<=18.6)return base(n)-Math.max(0,z-14.4)/4.2*HEIGHT/2;
  if(z>=18.6)return base(n)-HEIGHT/2;
  if(Math.abs(x-upX(n))<1.9&&z<=18.6)return base(n)-HEIGHT+Math.max(0,z-14.4)/4.2*HEIGHT/2;
 }
 return null;
}


