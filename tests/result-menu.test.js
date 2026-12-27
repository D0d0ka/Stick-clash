import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyInput } from '../src/engine.js';
import { createResultGate, updateResultGate } from '../src/result-menu.js';
const neutral = () => [emptyInput(), emptyInput()];

test('victory menu stays locked for at least 1.5 seconds even with no input',()=>{
  const gate=createResultGate(10),frames=neutral();
  assert.equal(updateResultGate(gate,frames,10),false);
  assert.equal(updateResultGate(gate,frames,11.49),false);
  assert.equal(updateResultGate(gate,frames,11.5),true);
});
test('either player holding a combat button keeps the menu locked beyond the delay',()=>{
  for(const player of [0,1]){
    const gate=createResultGate(0),frames=neutral();frames[player].held[2]=true;
    assert.equal(updateResultGate(gate,frames,2),false);
    assert.equal(updateResultGate(gate,frames,10),false);
    frames[player].held[2]=false;frames[player].released[2]=true;
    assert.equal(updateResultGate(gate,frames,10.1),false);
    assert.equal(updateResultGate(gate,neutral(),10.2),false);
    assert.equal(updateResultGate(gate,neutral(),10.54),false);
    assert.equal(updateResultGate(gate,neutral(),10.56),true);
  }
});
test('repeated tapping resets the quiet period rather than unlocking between presses',()=>{
  const gate=createResultGate(0);
  for(let n=0;n<40;n++){
    const frames=neutral();frames[n%2].pressed[2]=true;
    assert.equal(updateResultGate(gate,frames,n*.2),false);
    assert.equal(updateResultGate(gate,neutral(),n*.2+.1),false);
  }
  assert.equal(updateResultGate(gate,neutral(),8.3),true);
});
test('held menu controls, movement, and Escape prevent unlocking',()=>{
  for(const field of ['menuHeld','start','back','menuX','menuY']){
    const gate=createResultGate(0),frames=neutral();frames[1][field]=true;
    updateResultGate(gate,neutral(),0);
    assert.equal(updateResultGate(gate,frames,2),false,field);
    assert.equal(updateResultGate(gate,neutral(),2.1),false);
    assert.equal(updateResultGate(gate,neutral(),2.5),true);
  }
  const gate=createResultGate(0);
  updateResultGate(gate,neutral(),0);
  assert.equal(updateResultGate(gate,neutral(),2,true),false);
});
test('a fresh confirmation is accepted after unlocking and every new round gets a new lock',()=>{
  const gate=createResultGate(0);
  updateResultGate(gate,neutral(),0);assert.equal(updateResultGate(gate,neutral(),2),true);
  const frames=neutral();frames[0].pressed[2]=true;
  assert.equal(updateResultGate(gate,frames,2.1),true);
  const next=createResultGate(3);assert.equal(next.ready,false);
  assert.equal(updateResultGate(next,frames,3.1),false);
});
