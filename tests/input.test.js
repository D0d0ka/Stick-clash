import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { InputManager } from '../src/input.js';
let pads;
function pad(index,id){return {index,id,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};}
function key(type,code){const e=new Event(type,{cancelable:true});Object.defineProperty(e,'code',{value:code});window.dispatchEvent(e);}
beforeEach(()=>{
  globalThis.window=new EventTarget();pads=[];const saved=new Map();Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)}});Object.defineProperty(globalThis,'navigator',{configurable:true,value:{getGamepads:()=>pads}});
});
test('standard Xbox and PlayStation layouts remain standard until measured',()=>{
  pads=[pad(0,'054c Sony DualSense Wireless Controller'),pad(1,'Xbox 360 Controller')];const im=new InputManager();im.poll(0);
  assert.equal(im.devices[0].ps,true);assert.equal(im.devices[1].ps,false);
  pads[0].axes[0]=1;pads[1].axes[2]=-1;pads[0].buttons[3].pressed=true;pads[1].buttons[0].pressed=true;
  const [a,b]=im.poll(.1);assert.equal(a.move,1);assert.equal(b.move,-1);assert.deepEqual(a.pressed,[true,false,false,false]);assert.deepEqual(b.pressed,[false,false,true,false]);
});
test('either tilted stick and D-pad jump; held up does not repeat and stick clicks do nothing',()=>{
  pads=[pad(0,'Xbox')];const im=new InputManager();im.poll(0);
  pads[0].buttons[10].pressed=true;assert.equal(im.poll(.1)[0].jump,false);
  pads[0].axes[3]=-1;assert.equal(im.poll(.2)[0].jump,true);assert.equal(im.poll(.3)[0].jump,false);
  pads[0].axes[3]=0;im.poll(.4);pads[0].buttons[12].pressed=true;assert.equal(im.poll(.5)[0].jump,true);assert.equal(im.poll(.6)[0].jump,false);
  pads[0].buttons[12].pressed=false;pads[0].buttons[14].pressed=true;assert.equal(im.poll(.7)[0].move,-1);
});
test('disconnect preserves other pad ownership; reconnect restores the missing player',()=>{
  pads=[pad(0,'Sony DualSense'),pad(1,'Xbox')];const im=new InputManager();im.poll(0);let lost=-1;im.onDisconnect=i=>lost=i;
  pads[0]=null;pads[1].axes[0]=1;const frames=im.poll(.1);assert.equal(lost,0);assert.equal(im.devices[1].index,1);assert.equal(frames[0].move,0);assert.equal(frames[1].move,1);assert.equal(im.missing(),true);
  pads[3]=pad(3,'Sony DualSense');im.poll(.2);assert.equal(im.devices[0].index,3);assert.equal(im.missing(),false);
});
test('keyboard cannot control an assigned gamepad player',()=>{
  pads=[pad(0,'Xbox')];const im=new InputManager();im.poll(0);key('keydown','KeyD');key('keydown','Digit1');key('keydown','KeyW');
  const a=im.poll(.1)[0];assert.equal(a.move,0);assert.equal(a.jump,false);assert.equal(a.pressed[0],false);
});
test('quick keyboard taps and releases between frames are buffered',()=>{
  const im=new InputManager();key('keydown','Escape');key('keyup','Escape');key('keydown','Digit1');key('keyup','Digit1');key('keydown','Enter');key('keyup','Enter');key('keydown','KeyW');key('keyup','KeyW');
  const a=im.poll(.1)[0];assert.equal(im.escapePressed,true);assert.equal(a.pressed[0],true);assert.equal(a.held[0],true);assert.equal(a.released[0],true);assert.equal(a.start,true);assert.equal(a.jump,true);assert.equal(a.menuY,-1);
  const next=im.poll(.2)[0];assert.equal(im.escapePressed,false);assert.equal(next.start,false);assert.equal(next.jump,false);assert.equal(next.pressed[0],false);
});
test('both controllers can move their own menu focus simultaneously and ready with Start',()=>{
  pads=[pad(0,'Sony'),pad(1,'Xbox')];const im=new InputManager();im.poll(0);
  pads[0].buttons[13].pressed=true;pads[1].buttons[15].pressed=true;pads[0].buttons[9].pressed=true;
  const [a,b]=im.poll(.1);assert.equal(a.menuY,1);assert.equal(b.menuX,1);assert.equal(a.start,true);assert.equal(b.start,false);
  assert.equal(im.poll(.2)[0].menuY,0);assert.equal(im.poll(.5)[0].menuY,1);
});
test('menuHeld tracks held Start, Back, face buttons and directions between input edges',()=>{
  for(const buttonIndex of [9,8,0,13]){
    pads=[pad(0,'Xbox')];const im=new InputManager();im.poll(0);
    pads[0].buttons[buttonIndex].pressed=true;im.poll(.1);
    const held=im.poll(.2)[0];assert.equal(held.menuHeld,true);assert.equal(held.start,false);assert.equal(held.back,false);
    assert.equal(held.menuY,0);assert.ok(held.pressed.every(v=>!v));
    pads[0].buttons[buttonIndex].pressed=false;assert.equal(im.poll(.3)[0].menuHeld,false);
  }
  pads=[];const im=new InputManager();im.poll(0);key('keydown','Enter');im.poll(.1);
  assert.equal(im.poll(.2)[0].menuHeld,true);key('keyup','Enter');assert.equal(im.poll(.3)[0].menuHeld,false);
});
test('native PS3 face buttons and stick clicks are distinct',()=>{
  const p=pad(0,'Sony PLAYSTATION 3 0268');p.mapping='';pads=[p];const im=new InputManager();im.poll(0);
  for(const [slot,index] of [12,15,14,13].entries()) {p.buttons[index].pressed=true;assert.equal(im.poll(slot+1)[0].pressed[slot],true);p.buttons[index].pressed=false;im.poll(slot+1.1);}
  p.axes=[1,-1,-1,1];p.buttons[1].pressed=p.buttons[2].pressed=true;
  const f=im.poll(9)[0];assert.equal(f.jump,true);assert.ok(Math.abs(f.move)===1);assert.deepEqual(f.held,[false,false,false,false]);
});
test('native DualShock correction leaves stick axes separate from face buttons',()=>{
  const p=pad(0,'Sony Wireless Controller');p.mapping='';p.axes=[0,0,0,-1,-1,0,0,0,0,3.28];pads=[p];const im=new InputManager();im.poll(0);
  p.buttons[1].pressed=true;let f=im.poll(.1)[0];assert.deepEqual(f.pressed,[false,false,true,false]);assert.equal(f.jump,false);
  p.buttons[1].pressed=false;p.axes[2]=1;p.axes[5]=-1;f=im.poll(.2)[0];assert.equal(f.move,1);assert.equal(f.jump,true);assert.deepEqual(f.held,[false,false,false,false]);
});

function calibrate(im,p,digital=false){
  for(const b of [2,3,1,0,9,8]){im.poll(0);p.buttons[b].pressed=true;im.poll(1);p.buttons[b].pressed=false;}
  const directions=[[0,1],[0,-1],[1,-1],[1,1],[4,1],[4,-1],[5,-1],[5,1],[6,-1],[6,1],[7,-1],[7,1]];
  for(const [j,[axis,value]] of directions.entries()){
    im.poll(2);
    if(digital){p.buttons[18+j]={pressed:true};im.poll(3);p.buttons[18+j].pressed=false;}
    else{p.axes[axis]=value;im.poll(3);p.axes[axis]=0;}
  }
}
test('setup automatically replaces obsolete guessed profiles and measures every direction',()=>{
  const p=pad(0,'Sony DualSense');p.axes=Array(8).fill(0);pads=[p];
  localStorage.setItem('stickclash.controller.'+p.id,JSON.stringify({face:[0,3,2,1],faceRevision:2,sticks:[[0,1],[2,3]]}));
  const im=new InputManager({requireSetup:true});im.poll(0);assert.ok(im.calibration);
  calibrate(im,p);assert.equal(im.calibration,null);assert.equal(im.devices[0].profile.version,3);
  for(const [slot,raw] of [2,3,1,0].entries()){
    p.buttons[raw].pressed=true;const f=im.poll(slot+5)[0];assert.deepEqual(f.pressed,[0,1,2,3].map(i=>i===slot));p.buttons[raw].pressed=false;im.poll(slot+5.1);
  }
  p.axes[4]=1;assert.equal(im.poll(10)[0].move,1);p.axes[4]=0;p.axes[5]=-1;assert.equal(im.poll(11)[0].jump,true);assert.equal(im.poll(12)[0].jump,false);
  p.axes[5]=0;p.connected=false;im.poll(13);p.connected=true;im.poll(14);assert.equal(im.calibration,null);assert.equal(im.devices[0].profile.version,3);
});
test('sticks exposed as buttons move and jump without attacking',()=>{
  const p=pad(0,'USB Gamepad');pads=[p];const im=new InputManager({requireSetup:true});im.poll(0);calibrate(im,p,true);
  assert.equal(im.calibration,null);
  p.buttons[18].pressed=true;let f=im.poll(4)[0];assert.equal(f.move,1);assert.deepEqual(f.held,[false,false,false,false]);
  p.buttons[18].pressed=false;p.buttons[24].pressed=true;f=im.poll(5)[0];assert.equal(f.jump,true);assert.deepEqual(f.pressed,[false,false,false,false]);
});
test('setup identifies drivers that alias stick directions to face buttons',()=>{
  const p=pad(0,'USB Gamepad');pads=[p];const im=new InputManager({requireSetup:true});im.poll(0);
  for(const b of [2,3,1,0,9,8]){im.poll(0);p.buttons[b].pressed=true;im.poll(1);p.buttons[b].pressed=false;}
  im.poll(2);p.buttons[2].pressed=true;im.poll(3);assert.equal(im.calibration.step,6);assert.match(im.calibration.error,/Analog mode/);
});
test('blocked Gamepad API is reported without crashing the game',()=>{
  navigator.getGamepads=()=>{throw new Error('Permission denied');};const im=new InputManager();assert.doesNotThrow(()=>im.poll(1));assert.match(im.diagnostics.error,/Permission denied/);
});
test('raw diagnostics show axes and value-only button signals before calibration',()=>{
  const p=pad(0,'GXT USB Gamepad');pads=[p];p.buttons[3]={pressed:false,value:1};p.axes[0]=.8;const im=new InputManager();const f=im.poll(0)[0];assert.equal(f.pressed[0],true);assert.deepEqual(im.diagnostics.pads[0].buttons,[3]);assert.equal(im.diagnostics.pads[0].axes[0],.8);
});
test('Xbox resting stick drift never moves, jumps, or navigates menus',()=>{
  const p=pad(0,'Xbox Controller');pads=[p];const im=new InputManager();im.poll(0);
  for(const drift of [-.4,-.32,-.15,0,.15,.32,.4]){
    p.axes=[drift,drift,-drift,-drift];const f=im.poll(1)[0];assert.equal(f.move,0);assert.equal(f.jump,false);assert.equal(f.menuX,0);assert.equal(f.menuY,0);
  }
  p.axes=[1,0,0,0];assert.equal(im.poll(2)[0].move,1);p.axes=[-.2,0,-.3,0];assert.equal(im.poll(3)[0].move,0);
});
test('early calibration targets and biased centers cannot amplify Xbox drift',()=>{
  const p=pad(0,'Xbox Controller');pads=[p];
  const axis=(index,center,target)=>({type:'axis',index,center,target});
  const directions=[axis(0,-.12,.36),axis(0,.22,-.36),axis(1,0,-1),axis(1,0,1),axis(2,-.12,.36),axis(2,.22,-.36),axis(3,0,-1),axis(3,0,1),...[12,13,14,15].map(index=>({type:'button',index}))];
  localStorage.setItem('stickclash.controller.'+p.id,JSON.stringify({version:3,face:[3,2,0,1],start:9,back:8,dpad:[12,13,14,15],sticks:[[0,1],[2,3]],directions}));
  const im=new InputManager();im.poll(0);
  for(const drift of [0,-.12,-.2,.12,.2]){p.axes[0]=p.axes[2]=drift;const f=im.poll(1)[0];assert.equal(f.move,0);assert.equal(f.menuX,0);}
  p.axes[0]=1;assert.equal(im.poll(2)[0].move,1);p.axes[0]=-1;assert.equal(im.poll(3)[0].move,-1);
});
test('neutral input from an Xbox pad keeps the last facing direction after moving right',async()=>{
  const {createMatch,step,emptyInput}=await import('../src/engine.js');const p=pad(0,'Xbox Controller');pads=[p];const im=new InputManager();im.poll(0);
  const m=createMatch([{color:'red',loadout:['sword','shield','bow','mace']},{color:'blue',loadout:['sword','shield','bow','mace']}]);
  p.axes[0]=1;step(m,[im.poll(1)[0],emptyInput()],1/120);assert.equal(m.fighters[0].facing,1);
  p.axes[0]=-.3;p.axes[2]=-.2;
  for(let i=0;i<120;i++)step(m,[im.poll(2+i/120)[0],emptyInput()],1/120);
  const x=m.fighters[0].x;assert.equal(m.fighters[0].vx,0);assert.equal(m.fighters[0].facing,1);
  for(let i=0;i<120;i++)step(m,[im.poll(3+i/120)[0],emptyInput()],1/120);
  assert.equal(m.fighters[0].x,x);assert.equal(m.fighters[0].facing,1);
});
test('setup keeps the original neutral sample when a stick only partially returns',()=>{
  const p=pad(0,'Xbox');pads=[p];const im=new InputManager();im.poll(0);im.beginCalibration(0);
  for(const b of [3,2,0,1,9,8]){im.poll(0);p.buttons[b].pressed=true;im.poll(1);p.buttons[b].pressed=false;}
  im.poll(2);p.axes[0]=.5;im.poll(3);assert.equal(im.calibration.step,7);
  p.axes[0]=.2;im.poll(4);assert.equal(im.calibration.baseline[0],0);
  p.axes[0]=-.5;im.poll(5);assert.equal(im.calibration.profile.directions[1].center,0);
});
