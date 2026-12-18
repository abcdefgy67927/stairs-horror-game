(function(root){
const keys={
 ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',
 KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',
 ShiftLeft:'sprint',ShiftRight:'sprint',ControlLeft:'crouch',ControlRight:'crouch',
 KeyE:'interact',Enter:'interact',NumpadEnter:'interact',KeyF:'flash',Space:'flash',
 Digit1:'slot1',Digit2:'slot2',Digit3:'slot3',Digit4:'slot4',Backspace:'drop',Escape:'pause'
};
function create(){
 const held=new Set();
 let mode='easy',auto=true;
 try{mode=localStorage.getItem('stairs.mode')==='standard'?'standard':'easy';auto=localStorage.getItem('stairs.auto')!=='off'}catch{}
 function configure(m,a=auto){
  held.clear();mode=m==='standard'?'standard':'easy';auto=!!a;
  try{localStorage.setItem('stairs.mode',mode);localStorage.setItem('stairs.auto',auto?'on':'off')}catch{}
 }
 function key(e,grabbed=false){
  const action=keys[e.code];
  if(!action)return;
  if(e.type==='keyup'){held.delete(e.code);return}
  if(e.metaKey||e.altKey)return;
  e.preventDefault();
  if(e.repeat||held.has(e.code))return;
  held.add(e.code);
  if(grabbed)return action==='flash'?'resist':action==='pause'?'pause':undefined;
  return action;
 }
 function frame({chasing=false,stamina=100,blocked=false}={}){
  const down=a=>Array.from(held).some(c=>keys[c]===a);
  const x=blocked?0:+down('right')-down('left'),forward=blocked?0:+down('up')-down('down');
  const len=Math.hypot(x,forward),crouch=!blocked&&down('crouch');
  const can=len>0&&!crouch&&stamina>0;
  const automatic=can&&mode==='easy'&&auto&&chasing;
  return {x:x/(len||1),forward:forward/(len||1),crouch,automatic,running:automatic||(can&&down('sprint'))};
 }
 return {key,frame,configure,reset:()=>held.clear(),get mode(){return mode},get auto(){return auto},
 get hints(){return mode==='easy'?{move:'방향키',interact:'Enter',flash:'Space'}:{move:'WASD',interact:'E',flash:'F'}}};
}
root.StairsInput=create;
})(globalThis);
