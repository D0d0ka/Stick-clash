import {test} from 'node:test';
import assert from 'node:assert/strict';
import {navigateKitMenu} from '../src/kit-menu.js';
import {navigateLoadout} from '../src/lobby.js';
import {emptyInput} from '../src/engine.js';
import {applyKit} from '../src/kits.js';
const options=[{action:'kit-home'},{action:'kit-load-0'},{action:'kit-load-1'},{action:'kit-close'}];
test('two kit menus navigate and confirm independently in the same frame',()=>{
  const a={mode:'load',index:0},b={mode:'load',index:2},one=emptyInput(),two=emptyInput();one.menuY=1;one.pressed[2]=true;two.menuY=-1;two.start=true;
  assert.equal(navigateKitMenu(a,one,options),'kit-load-0');assert.equal(navigateKitMenu(b,two,options),'kit-load-0');assert.equal(a.index,1);assert.equal(b.index,1);
});
test('closing one menu does not close or move the other',()=>{
  const a={mode:'home',index:0},b={mode:'load',index:2},f=emptyInput();f.back=true;assert.equal(navigateKitMenu(a,f,options),'kit-close');assert.equal(b.index,2);assert.equal(b.mode,'load');
});
test('one player can edit weapons while the opponent browses kits',()=>{
  const players=[{row:1,colorIndex:0,loadout:['sword','shield','wind','mace']},{row:1,colorIndex:1,loadout:['spear','axe','bow','trident']}];
  const menu={mode:'load',index:0},f=emptyInput();f.menuY=1;navigateKitMenu(menu,f,options);const other=emptyInput();other.menuX=1;navigateLoadout(players,1,other);assert.notEqual(players[1].loadout[0],'spear');assert.equal(players[0].loadout[0],'sword');assert.equal(menu.index,1);
});
test('typing and keyboard cursors stay independent',()=>{
  const a={mode:'name',index:0,draft:'Air'},b={mode:'name',index:7,draft:'Defense'},f=emptyInput();f.menuX=1;f.pressed[2]=true;assert.equal(navigateKitMenu(a,f,options),'kit-key-1');assert.equal(b.index,7);assert.equal(b.draft,'Defense');
});
test('two players can load the same kit while keeping distinct colors',()=>{
  const a={colorIndex:0},b={colorIndex:1},kit={colorIndex:2,loadout:['sword','shield','wind','mace']};assert.ok(applyKit(a,b,kit));assert.ok(applyKit(b,a,kit));assert.notEqual(a.colorIndex,b.colorIndex);assert.deepEqual(a.loadout,b.loadout);
});
test('shared slot deletion disables activation without corrupting another cursor',()=>{
  const a={mode:'load',index:1},b={mode:'load',index:2},f=emptyInput();f.start=true;assert.equal(navigateKitMenu(a,f,[options[0],{...options[1],disabled:true},options[2]]),null);assert.equal(b.index,2);
});
