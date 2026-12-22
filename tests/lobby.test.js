import {test} from 'node:test';
import assert from 'node:assert/strict';
import {navigateLoadout} from '../src/lobby.js';
import {emptyInput} from '../src/engine.js';
const players=()=>[{row:1,colorIndex:0,loadout:['sword','shield','wind','mace'],ready:false},{row:3,colorIndex:1,loadout:['spear','axe','bow','trident'],ready:false}];
test('both players cycle different slots in the same frame without sharing focus',()=>{
  const p=players(),f=emptyInput();f.menuX=1;const first=[...p[0].loadout],second=[...p[1].loadout];
  navigateLoadout(p,0,f);navigateLoadout(p,1,f);
  assert.notEqual(p[0].loadout[0],first[0]);assert.notEqual(p[1].loadout[2],second[2]);assert.deepEqual(p[0].loadout.slice(1),first.slice(1));assert.equal(p[1].loadout[0],second[0]);assert.equal(p[0].row,1);assert.equal(p[1].row,3);
});
test('one player selecting a face-button slot never changes the other players row',()=>{
  const p=players(),f=emptyInput();f.pressed[3]=true;navigateLoadout(p,0,f);assert.equal(p[0].row,4);assert.equal(p[1].row,3);
});
test('a ready player does not prevent the opponent from customizing',()=>{
  const p=players();p[0].ready=true;const f=emptyInput();f.menuX=-1;navigateLoadout(p,1,f);assert.equal(p[0].ready,true);assert.equal(p[1].ready,false);assert.equal(new Set(p[1].loadout).size,4);
});
test('simultaneous color changes preserve unique colors',()=>{
  const p=players();p.forEach(x=>x.row=0);const f=emptyInput();f.menuX=1;navigateLoadout(p,0,f);navigateLoadout(p,1,f);assert.notEqual(p[0].colorIndex,p[1].colorIndex);
});
