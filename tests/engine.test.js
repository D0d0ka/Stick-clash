import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../src/balance.js';
import { createMatch, emptyInput, hit, step, toolStatus } from '../src/engine.js';
const setup = (one=['sword','shield','wind','mace'],two=['axe','shield','bow','trident']) => createMatch([{color:'#f36942',loadout:one},{color:'#47c9b0',loadout:two}]);
function advance(m,seconds,frames=[emptyInput(),emptyInput()]) {
  for(let n=0;n<Math.ceil(seconds*120);n++) {
    step(m,frames,1/120);
    frames=frames.map(f=>({...f,jump:false,pressed:[false,false,false,false],released:[false,false,false,false]}));
  }
}
function press(slot,hold=true) {const f=emptyInput();f.held[slot]=hold;f.pressed[slot]=true;return f;}
function release(slot) {const f=emptyInput();f.released[slot]=true;return f;}
test('matches start with equal health, independent fighters and copied loadouts',()=>{
  const m=setup();assert.equal(m.fighters[0].hp,m.fighters[1].hp);m.fighters[0].loadout[0]='bow';assert.equal(m.fighters[1].loadout[0],'axe');
});
test('sword attacks only in front, with a cooldown',()=>{
  const m=setup(),[a,b]=m.fighters;a.x=600;b.x=660;
  advance(m,.1,[press(0),emptyInput()]);assert.equal(b.hp,88);
  advance(m,.05,[press(0),emptyInput()]);assert.equal(b.hp,88);
  a.facing=-1;advance(m,.4,[press(0),emptyInput()]);assert.equal(b.hp,88);
});
test('shield blocks five hits from both sides, breaks, and fully recovers',()=>{
  const m=setup(),b=m.fighters[1];b.guarding=true;b.facing=-1;
  for(let i=0;i<5;i++)hit(m,b,10,b.x+(i%2?50:-50));
  assert.equal(b.hp,100);assert.equal(b.shieldHits,0);assert.equal(b.shieldRecovery,B.shield.recovery);
  advance(m,B.shield.recovery+.1);assert.equal(b.shieldHits,5);assert.equal(b.shieldRecovery,0);
  b.guarding=true;hit(m,b,10,b.x+50);assert.equal(b.hp,100);assert.equal(b.shieldHits,4);
  b.guarding=false;hit(m,b,10,b.x+50);assert.equal(b.hp,90);
});
test('axe immediately destroys an active shield',()=>{
  for(const side of [-1,1]){const m=setup(),b=m.fighters[1];b.guarding=true;b.facing=-1;hit(m,b,23,b.x+side*50,'axe');assert.equal(b.shieldHits,0);assert.equal(b.shieldRecovery,6);assert.equal(b.hp,100);}
});
test('simultaneous guard input protects player two before its update',()=>{
  const m=setup(),[a,b]=m.fighters;a.x=600;b.x=660;
  step(m,[press(0),press(1)],1/120);assert.equal(b.hp,100);assert.equal(b.shieldHits,4);
});
test('up edge jumps only once, lands on one-way platforms and does not auto-jump',()=>{
  const m=setup();m.fighters[0].x=440;const f=emptyInput();f.jump=true;
  advance(m,1.3,[f,emptyInput()]);assert.equal(m.fighters[0].grounded,true);assert.equal(m.fighters[0].y,620);
  const jump=emptyInput();jump.jump=true;advance(m,.5,[jump,emptyInput()]);assert.ok(m.fighters[0].y<620);
  const p=setup();p.fighters[0].x=200;const up=emptyInput();up.jump=true;advance(p,1,[up,emptyInput()]);assert.equal(p.fighters[0].y,465);assert.equal(p.fighters[0].grounded,true);
});
test('spear dash stays horizontal and damages each opponent only once',()=>{
  const m=setup(['spear','sword','bow','wind']),[a,b]=m.fighters;a.x=600;b.x=690;
  advance(m,.26,[press(0),emptyInput()]);assert.equal(b.hp,83);assert.ok(a.x>b.x);assert.equal(a.y,620);
});
test('wind charge launches and respects its recovery',()=>{
  const m=setup(),a=m.fighters[0];advance(m,.15,[press(2),emptyInput()]);assert.ok(a.y<500);assert.ok(a.cooldowns.wind>4);
  const cd=a.cooldowns.wind;step(m,[press(2),emptyInput()],1/120);assert.ok(a.cooldowns.wind<cd);
});
test('a successful aerial mace strike scales with height and bounces; a miss lands',()=>{
  function plunge(apex,x=440){const m=setup(),[a,b]=m.fighters;a.x=x;a.y=apex;a.apex=apex;a.grounded=false;a.vy=1;b.x=440;advance(m,.45,[press(3),emptyInput()]);return m;}
  const low=plunge(480),high=plunge(180);assert.ok(high.fighters[1].hp<low.fighters[1].hp);assert.ok(high.fighters[0].vy<0);assert.ok(high.fighters[0].y<500);
  const miss=plunge(180,500);advance(miss,1);assert.equal(miss.fighters[0].grounded,true);assert.equal(miss.fighters[1].hp,100);
});
test('bow charges while held, shoots only on release, and full charge is stronger and faster',()=>{
  function fire(seconds){const m=setup(['bow','shield','wind','mace']);advance(m,seconds,[press(0),emptyInput()]);assert.equal(m.projectiles.length,0);step(m,[release(0),emptyInput()],1/120);return m;}
  const early=fire(.1),full=fire(1.5);assert.equal(early.projectiles.length,1);assert.ok(full.projectiles[0].damage>early.projectiles[0].damage);assert.ok(full.projectiles[0].vx>early.projectiles[0].vx);assert.equal(full.fighters[0].charging,null);
});
test('crossbow is persistent: first press loads, next fires, then requires reloading',()=>{
  const m=setup(['crossbow','shield','wind','mace']),a=m.fighters[0];
  advance(m,.5,[press(0),emptyInput()]);assert.equal(a.crossbow,'loading');assert.equal(m.projectiles.length,0);
  advance(m,1.3);assert.equal(a.crossbow,'ready');advance(m,2);assert.equal(a.crossbow,'ready');
  step(m,[press(0),emptyInput()],1/120);assert.equal(a.crossbow,'empty');assert.equal(m.projectiles.length,1);
  step(m,[press(0),emptyInput()],1/120);assert.equal(a.crossbow,'empty');
  advance(m,.23);step(m,[press(0),emptyInput()],1/120);assert.equal(a.crossbow,'loading');
});
test('trident remains in arena, cannot be rethrown, and only its owner can retrieve it',()=>{
  const m=setup(['trident','shield','wind','mace']),[a,b]=m.fighters;a.x=400;
  advance(m,.4,[press(0),emptyInput()]);step(m,[release(0),emptyInput()],1/120);assert.equal(a.tridentOut,true);
  advance(m,2);const shot=m.projectiles[0];assert.equal(shot.state,'dropped');assert.equal(toolStatus(a,'trident').ready,false);
  advance(m,.2,[press(0),emptyInput()]);step(m,[release(0),emptyInput()],1/120);assert.equal(m.projectiles.length,1);
  b.x=shot.x;b.y=shot.y+20;advance(m,.1);assert.equal(a.tridentOut,true);
  a.x=shot.x;a.y=shot.y+20;advance(m,.1);assert.equal(a.tridentOut,false);assert.equal(m.projectiles.length,0);
});
test('swept projectiles cannot tunnel through a fighter',()=>{
  const m=setup(),[a,b]=m.fighters;a.x=500;b.x=550;
  m.projectiles.push({id:1,kind:'crossbow',owner:0,x:500,y:580,vx:1100,vy:0,damage:21,life:0,state:'flying'});
  step(m,[emptyInput(),emptyInput()],.1);assert.equal(b.hp,79);
});
test('zero HP declares the opponent winner and freezes simulation',()=>{
  const m=setup(),b=m.fighters[1];hit(m,b,100,0);assert.equal(m.winner,0);assert.equal(m.finished,true);const time=m.time;advance(m,2);assert.equal(m.time,time);
});
test('changing direction and dashing in the same tick uses the new direction',()=>{
  const m=setup(['spear','sword','bow','wind']),a=m.fighters[0],f=press(0);a.facing=1;f.move=-1;step(m,[f,emptyInput()],1/120);assert.equal(a.facing,-1);assert.ok(a.vx<0);
});
test('a wall-stopped trident falls onto the floor and remains recoverable',()=>{
  const m=setup(['trident','shield','wind','mace']),a=m.fighters[0];a.tridentOut=true;
  m.projectiles.push({id:1,kind:'trident',owner:0,x:20,y:170,vx:-400,vy:0,damage:20,life:0,state:'flying'});
  advance(m,2);assert.equal(m.projectiles[0].state,'dropped');assert.equal(m.projectiles[0].y,B.world.floor-7);
});
test('holding shield excludes charging and attacks; releasing it permits a new action',()=>{
  const m=setup(['shield','trident','sword','wind']),a=m.fighters[0];
  step(m,[press(0),emptyInput()],1/120);
  const f=press(1);f.held[0]=true;f.held[2]=true;f.pressed[2]=true;f.pressed[3]=true;f.held[3]=true;
  step(m,[f,emptyInput()],1/120);assert.equal(a.guarding,true);assert.equal(a.charging,null);assert.equal(a.attack,null);assert.equal(a.cooldowns.wind,0);
  step(m,[press(1),emptyInput()],1/120);assert.equal(a.guarding,false);assert.equal(a.charging,'trident');
  const guard=press(0);guard.held[1]=true;step(m,[guard,emptyInput()],1/120);assert.equal(a.guarding,true);assert.equal(a.charging,null);assert.equal(a.charge,0);
  step(m,[release(1),emptyInput()],1/120);assert.equal(m.projectiles.length,0);
});
test('simultaneous face presses start only one action independent of weapon type',()=>{
  const m=setup(['sword','axe','spear','wind']),a=m.fighters[0];const f=emptyInput();f.held.fill(true);f.pressed.fill(true);
  step(m,[f,emptyInput()],1/120);assert.equal(a.attack.id,'sword');assert.equal(a.cooldowns.axe,0);assert.equal(a.dash,0);assert.equal(a.cooldowns.wind,0);
});
test('using another tool cancels crossbow loading and starts that action immediately',()=>{
  for(const id of ['shield','sword','axe','bow','trident','spear','wind','mace']){
    const extras=['shield','bow','sword'].filter(tool=>tool!==id).slice(0,2);
    const m=setup(['crossbow',id,...extras]),a=m.fighters[0];
    if(id==='mace'){a.grounded=false;a.y=a.apex=200;}
    advance(m,.1,[press(0),emptyInput()]);assert.ok(a.loadProgress>0);
    const f=press(1);f.pressed[0]=true;f.held[0]=true;
    step(m,[f,emptyInput()],1/120);
    assert.equal(a.crossbow,'empty',id);assert.equal(a.loadProgress,0,id);assert.equal(a.activeTool,id);
    if(id==='shield')assert.equal(a.guarding,true);
    else if(['bow','trident'].includes(id))assert.equal(a.charging,id);
    else assert.equal(a.attack?.id,id);
    advance(m,B.crossbow.loadTime+.1);assert.equal(a.crossbow,'empty',id);
  }
});
test('cancelled crossbow loading restarts from zero; a loaded crossbow stays loaded',()=>{
  const m=setup(['crossbow','shield','bow','sword']),a=m.fighters[0];
  advance(m,.8,[press(0),emptyInput()]);step(m,[press(1),emptyInput()],1/120);
  step(m,[press(0),emptyInput()],1/120);assert.equal(a.crossbow,'loading');assert.equal(a.loadProgress,0);
  advance(m,B.crossbow.loadTime+.1);step(m,[press(1),emptyInput()],1/120);
  assert.equal(a.crossbow,'ready');assert.equal(a.guarding,true);
});
test('bow and trident charging can switch immediately to every other tool without firing',()=>{
  for(const source of ['bow','trident'])for(const id of ['shield','sword','axe','bow','trident','crossbow','spear','wind','mace'].filter(id=>id!==source)){
    const extras=['shield','sword','wind'].filter(tool=>tool!==id).slice(0,2);
    const m=setup([source,id,...extras]),a=m.fighters[0];
    if(id==='mace'){a.grounded=false;a.y=a.apex=200;}
    advance(m,.1,[press(0),emptyInput()]);assert.equal(a.charging,source);assert.ok(a.charge>0);
    const f=press(1);f.released[0]=true;
    step(m,[f,emptyInput()],1/120);
    assert.equal(a.activeTool,id);assert.equal(m.projectiles.length,0);assert.equal(a.tridentOut,false);
    assert.equal(a.cooldowns[source],0);
    if(['bow','trident'].includes(id)){assert.equal(a.charging,id);assert.equal(a.charge,1/120);}
    else {
      assert.equal(a.charging,null);assert.equal(a.charge,0);
      if(id==='shield')assert.equal(a.guarding,true);
      else if(id==='crossbow')assert.equal(a.crossbow,'loading');
      else assert.equal(a.attack?.id,id);
    }
    step(m,[release(0),emptyInput()],1/120);assert.equal(m.projectiles.length,0);
  }
});
test('full bow and trident charges can be cancelled and restarted from zero',()=>{
  for(const source of ['bow','trident']){
    const m=setup([source,'shield','crossbow','wind']),a=m.fighters[0];
    advance(m,B[source].maxCharge+.1,[press(0),emptyInput()]);assert.equal(a.charge,B[source].maxCharge);
    const f=press(1);f.held[0]=true;step(m,[f,emptyInput()],1/120);
    assert.equal(a.charging,null);assert.equal(a.charge,0);assert.equal(a.guarding,true);
    step(m,[press(0),emptyInput()],1/120);assert.equal(a.charging,source);assert.equal(a.charge,1/120);
    step(m,[release(0),emptyInput()],1/120);assert.equal(m.projectiles.length,1);
    assert.ok(m.projectiles[0].damage<B[source].maxDamage);
  }
});
test('unavailable tools and movement do not interrupt bow or trident charging',()=>{
  for(const source of ['bow','trident']){
    const m=setup([source,'shield','wind','mace']),a=m.fighters[0];
    a.shieldRecovery=2;a.cooldowns.wind=2;
    step(m,[press(0),emptyInput()],1/120);const charge=a.charge;
    const f=press(1);f.held[0]=true;f.pressed[2]=true;f.pressed[3]=true;f.move=1;f.jump=true;
    step(m,[f,emptyInput()],1/120);assert.equal(a.charging,source);assert.ok(a.charge>charge);assert.ok(a.vy<0);
  }
});
test('unavailable tools and movement do not interrupt crossbow loading',()=>{
  const m=setup(['crossbow','wind','mace','trident']),a=m.fighters[0];
  a.cooldowns.wind=2;a.tridentOut=true;
  step(m,[press(0),emptyInput()],1/120);
  const f=press(1);f.pressed[2]=true;f.pressed[3]=true;f.move=1;f.jump=true;
  step(m,[f,emptyInput()],1/120);assert.equal(a.crossbow,'loading');assert.ok(a.loadProgress>0);assert.ok(a.vy<0);
});
test('interrupting crossbow loading with shield protects either player in the same tick',()=>{
  for(const defender of [0,1]){
    const m=setup(['crossbow','shield','sword','bow'],['crossbow','shield','sword','bow']);
    m.fighters[0].x=600;m.fighters[1].x=660;
    const inputs=[emptyInput(),emptyInput()];inputs[defender]=press(0);step(m,inputs,1/120);
    inputs[defender]=press(1);inputs[1-defender]=press(2);step(m,inputs,1/120);
    const p=m.fighters[defender];assert.equal(p.crossbow,'empty');assert.equal(p.guarding,true);assert.equal(p.hp,100);assert.equal(p.shieldHits,B.shield.hits-1);
  }
});
test('spear dash and mace plunge cannot be combined with wind or shield',()=>{
  for(const id of ['spear','mace']){
    const m=setup([id,'shield','wind','bow']),a=m.fighters[0];a.grounded=false;a.y=a.apex=200;
    step(m,[press(0),emptyInput()],1/120);const f=press(2);f.held[1]=true;
    step(m,[f,emptyInput()],1/120);assert.equal(a.guarding,false);assert.equal(a.cooldowns.wind,0);assert.equal(id==='spear'?a.dash>0:a.mace,true);
  }
});
test('spear concurrency defaults off and is enabled equally for both fighters',()=>{
  const configs=[{loadout:['spear','shield','sword','bow']},{loadout:['spear','shield','sword','bow']}];
  assert.ok(createMatch(configs).fighters.every(p=>p.spearDuringActions===false));
  assert.ok(createMatch(configs,{spearDuringActions:true}).fighters.every(p=>p.spearDuringActions===true));
});
test('enabled spear keeps charging, loading, guarding and attacks running',()=>{
  for(const id of ['shield','sword','axe','bow','trident','crossbow','wind','mace'])for(const spearSlot of [0,1]){
    const loadout=spearSlot===0?['spear',id]:[id,'spear'];
    const extras=['shield','bow','sword'].filter(tool=>!loadout.includes(tool)).slice(0,2);
    const m=setup([...loadout,...extras]),a=m.fighters[0];a.spearDuringActions=true;
    if(id==='mace'){a.grounded=false;a.y=a.apex=200;}
    const actionSlot=1-spearSlot;
    step(m,[press(actionSlot),emptyInput()],1/120);
    const previousAttack=a.attack,charge=a.charge,progress=a.loadProgress;
    const f=press(spearSlot);f.held[actionSlot]=true;
    step(m,[f,emptyInput()],1/120);assert.ok(a.dash>0,id);assert.ok(a.cooldowns.spear>0,id);
    if(id==='shield')assert.equal(a.guarding,true);
    else if(['bow','trident'].includes(id)){assert.equal(a.charging,id);assert.ok(a.charge>charge);}
    else if(id==='crossbow'){assert.equal(a.crossbow,'loading');assert.ok(a.loadProgress>progress);}
    else {assert.equal(a.attack,previousAttack);if(id==='mace')assert.equal(a.mace,true);}
    const cooldown=a.cooldowns.spear;step(m,[f,emptyInput()],1/120);
    assert.ok(a.cooldowns.spear<cooldown);assert.ok(a.dash<B.spear.duration-1/120);
    if(['bow','trident'].includes(id)){
      step(m,[release(actionSlot),emptyInput()],1/120);assert.equal(m.projectiles.length,1);assert.equal(a.charging,null);
    }
  }
});
test('simultaneous spear and shield protect either player and dash damage occurs only once',()=>{
  for(const defender of [0,1]){
    const m=setup(['spear','shield','sword','bow'],['spear','shield','sword','bow']);
    const p=m.fighters[defender],other=m.fighters[1-defender];
    p.spearDuringActions=true;m.fighters[0].x=600;m.fighters[1].x=660;
    const f=press(0);f.held[1]=true;f.pressed[1]=true;
    const inputs=[emptyInput(),emptyInput()];inputs[defender]=f;inputs[1-defender]=press(2);
    step(m,inputs,1/120);assert.equal(p.hp,100);assert.equal(p.shieldHits,B.shield.hits-1);assert.equal(p.guarding,true);
    const guard=emptyInput();guard.held[1]=true;const rest=[emptyInput(),emptyInput()];rest[defender]=guard;
    advance(m,.1,rest);assert.equal(other.hp,100-B.spear.damage);
    advance(m,.3,rest);assert.equal(other.hp,100-B.spear.damage);
  }
});
test('enabled spear is available in HUD during other actions and does not block them',()=>{
  const p=setup(['spear','shield','bow','crossbow']).fighters[0];p.spearDuringActions=true;
  p.guarding=true;assert.equal(toolStatus(p,'spear').ready,true);assert.equal(toolStatus(p,'spear').blocked,undefined);
  p.cooldowns.spear=.5;assert.equal(toolStatus(p,'spear').phase,'cooldown');assert.equal(toolStatus(p,'spear').ready,false);
  p.guarding=false;p.dash=.1;p.attack={id:'spear',time:.1,total:.23};
  assert.equal(toolStatus(p,'spear').phase,'active');assert.equal(toolStatus(p,'shield').ready,true);
});
test('HUD distinguishes unloaded, loading and loaded crossbows with clear progress',()=>{
  const m=setup(['crossbow','shield','bow','trident']),p=m.fighters[0];
  assert.equal(toolStatus(p,'crossbow').phase,'empty');
  p.crossbow='loading';p.loadProgress=.5;let status=toolStatus(p,'crossbow');assert.equal(status.phase,'loading');assert.match(status.text,/50%/);assert.equal(status.progress,.5);assert.match(status.detail,/remaining/);
  assert.equal(toolStatus(p,'shield').ready,true);assert.equal(toolStatus(p,'shield').blocked,undefined);
  p.crossbow='ready';status=toolStatus(p,'crossbow');assert.equal(status.phase,'loaded');assert.equal(status.text,'LOADED');assert.equal(status.ready,true);assert.match(status.detail,/fire/);
});
test('HUD separates charge, full charge, cooldown, retrieval and busy hands',()=>{
  const p=setup().fighters[0];p.charging='trident';p.charge=B.trident.maxCharge/2;assert.equal(toolStatus(p,'trident').phase,'charging');assert.match(toolStatus(p,'trident').text,/50%/);
  p.charge=B.trident.maxCharge;assert.equal(toolStatus(p,'trident').phase,'charged');assert.equal(toolStatus(p,'trident').text,'FULL CHARGE');
  assert.equal(toolStatus(p,'shield').blocked,undefined);assert.equal(toolStatus(p,'shield').ready,true);
  p.charging=null;p.tridentOut=true;assert.equal(toolStatus(p,'trident').phase,'missing');p.cooldowns.wind=2;assert.equal(toolStatus(p,'wind').phase,'cooldown');assert.match(toolStatus(p,'wind').detail,/2.0s/);
  p.attack={id:'sword',time:.2,total:.2};assert.equal(toolStatus(p,'shield').blocked,true);assert.equal(toolStatus(p,'shield').ready,false);
});
test('sword and axe knock targets away from the attacker in either direction',()=>{
  for(const kind of ['sword','axe'])for(const side of [-1,1]){
    const m=setup(),target=m.fighters[1];target.x=720;
    hit(m,target,10,target.x-side*40,kind);assert.equal(target.knockbackVx,side*B[kind].knockback);
    const before=target.x;advance(m,.1);assert.ok((target.x-before)*side>15);
  }
  assert.ok(B.axe.knockback>B.sword.knockback);
});
test('a blocked sword does not push through a shield',()=>{
  const m=setup(),p=m.fighters[1];p.guarding=true;hit(m,p,12,p.x-40,'sword');assert.equal(p.knockbackVx,0);assert.equal(p.hp,100);
});
test('a falling mace breaks a fresh shield with one impact from either side',()=>{
  for(const side of [-1,1]){
    const m=setup(['mace','sword','wind','bow']),[a,b]=m.fighters;a.x=440+side*15;a.y=a.apex=250;a.grounded=false;b.x=440;b.facing=side;
    advance(m,.6,[press(0),press(1)]);assert.equal(b.shieldHits,0);assert.ok(b.shieldRecovery>5);assert.equal(b.hp,100);assert.equal(a.grounded,true);
  }
});
