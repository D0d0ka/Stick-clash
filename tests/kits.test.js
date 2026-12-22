import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readKits,saveKit,applyKit} from '../src/kits.js';
import {COLORS} from '../src/balance.js';
const player=()=>({colorIndex:0,color:COLORS[0].hex,loadout:['sword','shield','bow','mace'],ready:true});
const storage=()=>{const items=new Map();return {getItem:k=>items.get(k)||null,setItem:(k,v)=>items.set(k,v)};};
test('kits survive a fresh read and are copied rather than sharing a loadout array',()=>{
  const s=storage(),p=player();saveKit(2,p,s);p.loadout[0]='axe';const kits=readKits(s);assert.equal(kits.length,6);assert.equal(kits[2].loadout[0],'sword');assert.equal(kits[2].colorIndex,0);
  const recipient=player();recipient.colorIndex=2;assert.equal(applyKit(recipient,{colorIndex:1},kits[2]),true);assert.equal(recipient.ready,false);assert.equal(recipient.colorIndex,0);recipient.loadout[0]='wind';assert.equal(kits[2].loadout[0],'sword');
});
test('loading a kit never duplicates the opponents color',()=>{
  const p=player();p.colorIndex=2;p.color=COLORS[2].hex;applyKit(p,{colorIndex:0},player());assert.equal(p.colorIndex,2);assert.equal(p.color,COLORS[2].hex);
});
test('corrupt saves and duplicate or unknown weapons cannot be loaded',()=>{
  const s=storage();s.setItem('stickclash.kits.v1','not json');assert.deepEqual(readKits(s),Array(6).fill(null));
  const invalid=player();invalid.loadout=['sword','sword','bow','mace'];assert.throws(()=>saveKit(0,invalid,s));assert.equal(applyKit(player(),{colorIndex:1},invalid),false);
  invalid.loadout=['unknown','shield','bow','mace'];assert.throws(()=>saveKit(0,invalid,s));
});
test('storage errors are surfaced to the caller and replacing a slot leaves the others intact',()=>{
  assert.throws(()=>saveKit(0,player(),{getItem:()=>null,setItem:()=>{throw new Error('full');}}));
  const s=storage(),p=player();saveKit(0,p,s);saveKit(1,p,s);p.loadout[0]='axe';saveKit(0,p,s);assert.equal(readKits(s)[0].loadout[0],'axe');assert.equal(readKits(s)[1].loadout[0],'sword');
});
test('kit names persist, rename preserves equipment, and deletion affects only the selected kit',async()=>{
  const {renameKit,deleteKit}=await import('../src/kits.js');const s=storage();saveKit(0,player(),s,'Air combo');saveKit(1,player(),s,'Defense');assert.equal(readKits(s)[0].name,'Air combo');renameKit(0,'Sky striker',s);assert.equal(readKits(s)[0].name,'Sky striker');assert.equal(readKits(s)[0].loadout[0],'sword');deleteKit(0,s);assert.equal(readKits(s)[0],null);assert.equal(readKits(s)[1].name,'Defense');
});
test('kit names are trimmed and bounded and old unnamed kits remain valid',async()=>{
  const {cleanName}=await import('../src/kits.js');assert.equal(cleanName('  hi  '),'hi');assert.equal(cleanName('  '),'Untitled kit');assert.equal(cleanName('x'.repeat(80)).length,32);const s=storage();s.setItem('stickclash.kits.v1',JSON.stringify([player()]));assert.ok(readKits(s)[0]);
});
