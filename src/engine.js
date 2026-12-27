import { BALANCE as B, PLATFORMS } from './balance.js';
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const mix = (a, b, t) => a + (b - a) * t;
export const emptyInput = () => ({ move: 0, jump: false, held: [false, false, false, false], pressed: [false, false, false, false], released: [false, false, false, false] });
export function createFighter(config, i) {
  return { id: i, color: config.color, loadout: [...config.loadout], x: i ? 1110 : 330, y: B.world.floor,
    vx: 0, knockbackVx: 0, vy: 0, facing: i ? -1 : 1, hp: B.fighter.health, grounded: true,
    cooldowns: Object.fromEntries(config.loadout.map(id => [id, 0])), shieldHits: B.shield.hits, shieldRecovery: 0,
    guarding: false, charging: null, charge: 0, crossbow: 'empty', loadProgress: 0, tridentOut: false,
    dash: 0, dashHit: false, mace: false, apex: B.world.floor, attack: null, flash: 0, animTime: 0,
  };
}
export function createMatch(configs, settings = {}) {
  const fighters = configs.map(createFighter);
  for (const p of fighters) p.spearDuringActions = settings.spearDuringActions === true;
  return { fighters, projectiles: [], effects: [], events: [], time: 0, winner: null, finished: false, serial: 0 };
}
export function effect(match, x, y, kind, color, label = '') {
  match.effects.push({ x, y, kind, color, label, life: kind === 'text' ? 0.9 : 0.4, maxLife: kind === 'text' ? 0.9 : 0.4, seed: ++match.serial });
}
function shieldBreak(match, target) {
  target.shieldHits = 0; target.shieldRecovery = B.shield.recovery; target.guarding = false;
  effect(match, target.x, target.y - 36, 'break', target.color);
  effect(match, target.x, target.y - 92, 'text', '#edc44c', 'SHIELD BROKEN');
  match.events.push('break');
}
export function hit(match, target, damage, sourceX, kind = 'hit') {
  if (match.finished) return false;
  if (target.guarding && target.shieldRecovery <= 0) {
    if (kind === 'axe' || kind === 'mace') shieldBreak(match, target);
    else {
      target.shieldHits--;
      effect(match, target.x + (Math.sign(sourceX - target.x) || target.facing) * 28, target.y - 40, 'block', '#a8eddd');
      match.events.push('block');
      if (target.shieldHits <= 0) shieldBreak(match, target);
      else effect(match, target.x, target.y - 90, 'text', '#a8eddd', 'BLOCKED');
    }
    return false;
  }
  if (kind === 'sword' || kind === 'axe') target.knockbackVx = (Math.sign(target.x - sourceX) || -target.facing) * B[kind].knockback;
  damage = Math.round(damage);
  target.hp = Math.max(0, target.hp - damage); target.flash = 0.16;
  effect(match, target.x, target.y - 40, 'hit', target.color);
  effect(match, target.x, target.y - 90, 'text', '#fff5db', `−${damage}`);
  match.events.push('hit');
  if (target.hp <= 0) { match.finished = true; match.winner = 1 - target.id; }
  return true;
}
function melee(match, p, id) {
  const b = B[id], other = match.fighters[1 - p.id];
  p.cooldowns[id] = b.cooldown; p.attack = { id, time: b.animation, total: b.animation };
  const dx = (other.x - p.x) * p.facing;
  if (dx >= -8 && dx <= b.range && Math.abs((other.y - 34) - (p.y - 34)) < 66) hit(match, other, b.damage, p.x, id);
  match.events.push('swing');
}
function shoot(match, p, id, charge = 1) {
  const b = B[id], power = clamp(charge / (b.maxCharge || 1), 0, 1);
  match.projectiles.push({ id: ++match.serial, kind: id, owner: p.id,
    x: p.x + p.facing * 31, y: p.y - 40, vx: p.facing * (id === 'crossbow' ? b.speed : mix(b.minSpeed, b.maxSpeed, power)),
    vy: id === 'trident' ? -80 * power : -35 * power, damage: id === 'crossbow' ? b.damage : mix(b.minDamage, b.maxDamage, power),
    life: 0, state: 'flying', rotation: p.facing < 0 ? Math.PI : 0,
  });
  p.attack = { id, time: 0.22, total: 0.22 };
  if (id === 'trident') p.tridentOut = true;
  if (id === 'bow') p.cooldowns.bow = b.cooldown;
  match.events.push('shoot');
}
// Keep the current action until it finishes, except interruptible loading/charging.
// Resolve this for BOTH players before attacks, so guard arbitration is symmetric.
function exclusiveInput(p, input) {
  const requestedTool = () => p.loadout.find((id, slot) => {
    if (p.spearDuringActions && id === 'spear') return false;
    if (id === p.charging || (id === 'crossbow' && p.crossbow === 'loading')) return false;
    const wants = ['shield','sword','axe'].includes(id) ? input.held[slot] : input.pressed[slot];
    return wants && (p.cooldowns[id] || 0) <= 0 &&
      !(id === 'shield' && p.shieldRecovery > 0) &&
      !(id === 'mace' && p.grounded) && !(id === 'trident' && p.tridentOut);
  });
  let replacement;
  if ((p.charging || p.crossbow === 'loading') && (replacement = requestedTool())) {
    p.charging = null; p.charge = 0;
    if (p.crossbow === 'loading') { p.crossbow = 'empty'; p.loadProgress = 0; }
  }
  let owner = p.charging || (p.crossbow === 'loading' ? 'crossbow' : null) ||
    (p.dash > 0 && !p.spearDuringActions ? 'spear' : null) || (p.mace ? 'mace' : null) ||
    (p.spearDuringActions && p.attack?.id === 'spear' ? null : p.attack?.id);
  const shieldSlot = p.loadout.indexOf('shield');
  if (!owner && p.guarding && input.held[shieldSlot] && p.shieldRecovery <= 0) owner = 'shield';
  if (!owner) {
    owner = replacement || requestedTool();
  }
  p.activeTool = owner || null;
  return {...input, ...Object.fromEntries(['held','pressed','released'].map(key =>
    [key, input[key].map((value, slot) => value && (p.spearDuringActions && p.loadout[slot] === 'spear' ||
      p.loadout[slot] === owner && (key !== 'pressed' || !p.attack || p.spearDuringActions && p.attack.id === 'spear')))]))};
}
function updateTools(match, p, input, dt) {
  p.guarding = false;
  for (let slot = 0; slot < 4; slot++) {
    const id = p.loadout[slot], ready = (p.cooldowns[id] || 0) <= 0;
    if (id === 'shield') p.guarding = input.held[slot] && p.shieldRecovery <= 0 && (!p.dash || p.spearDuringActions) && !p.mace;
    if ((id === 'sword' || id === 'axe') && input.held[slot] && ready && (!p.dash || p.spearDuringActions) && !p.mace) melee(match, p, id);
    if (id === 'spear' && input.pressed[slot] && ready && (!p.mace || p.spearDuringActions)) {
      p.dash = B.spear.duration; p.dashHit = false; p.cooldowns.spear = B.spear.cooldown;
      if (!p.spearDuringActions || !p.attack) p.attack = { id, time: B.spear.duration, total: B.spear.duration };
      if (!p.spearDuringActions) p.guarding = false;
      match.events.push('dash');
    }
    if (id === 'wind' && input.pressed[slot] && ready) {
      p.vy = -B.wind.launch; p.grounded = false; p.mace = false; p.cooldowns.wind = B.wind.cooldown;
      p.attack = { id, time: B.wind.animation, total: B.wind.animation };
      effect(match, p.x, p.y, 'wind', '#b3f1e4'); match.events.push('wind');
    }
    if (id === 'mace' && input.pressed[slot] && ready && !p.grounded) {
      p.mace = true; p.vy = Math.max(B.mace.downSpeed, p.vy); p.cooldowns.mace = B.mace.cooldown;
      p.attack = { id, time: 0.3, total: 0.3 }; p.guarding = false;
      if (!p.spearDuringActions) p.dash = 0;
    }
    if (id === 'crossbow' && input.pressed[slot]) {
      if (p.crossbow === 'empty') { p.crossbow = 'loading'; p.loadProgress = 0; match.events.push('load'); }
      else if (p.crossbow === 'ready') { shoot(match, p, id); p.crossbow = 'empty'; p.loadProgress = 0; }
    }
    if (id === 'bow' || id === 'trident') {
      if (input.pressed[slot] && ready && !p.charging && !(id === 'trident' && p.tridentOut)) { p.charging = id; p.charge = 0; }
      if (p.charging === id && input.held[slot]) p.charge = Math.min(B[id].maxCharge, p.charge + dt);
      if (p.charging === id && input.released[slot]) { shoot(match, p, id, p.charge); p.charging = null; p.charge = 0; }
    }
  }
}
// Swept segment against an expanded fighter box: fast shots cannot skip a player.
function segmentBox(x1, y1, x2, y2, left, top, right, bottom) {
  let near = 0, far = 1;
  for (const [start, delta, min, max] of [[x1, x2 - x1, left, right], [y1, y2 - y1, top, bottom]]) {
    if (Math.abs(delta) < 0.00001) { if (start < min || start > max) return false; }
    else {
      let a = (min - start) / delta, b = (max - start) / delta;
      if (a > b) [a, b] = [b, a];
      near = Math.max(near, a); far = Math.min(far, b);
      if (near > far) return false;
    }
  }
  return true;
}
export function step(match, inputs, dt) {
  if (match.finished) return;
  match.time += dt; match.events.length = 0;
  for (const e of match.effects) e.life -= dt;
  match.effects = match.effects.filter(e => e.life > 0);
  for (const p of match.fighters) {
    p.animTime += dt; p.flash = Math.max(0, p.flash - dt);
    for (const id in p.cooldowns) p.cooldowns[id] = Math.max(0, p.cooldowns[id] - dt);
    if (p.attack && (p.attack.time -= dt) <= 0) p.attack = null;
    if (p.shieldRecovery > 0) {
      p.shieldRecovery = Math.max(0, p.shieldRecovery - dt);
      if (!p.shieldRecovery) { p.shieldHits = B.shield.hits; effect(match, p.x, p.y - 85, 'text', '#a8eddd', 'SHIELD READY'); }
    }
    if (p.crossbow === 'loading') {
      p.loadProgress = Math.min(1, p.loadProgress + dt / B.crossbow.loadTime);
      if (p.loadProgress >= 1) { p.crossbow = 'ready'; effect(match, p.x, p.y - 88, 'text', '#edc44c', 'LOADED'); match.events.push('loaded'); }
    }
  }
  const toolInputs = match.fighters.map(p => exclusiveInput(p, inputs[p.id]));
  // Resolve held guards before either player's attacks so player order gives no advantage.
  for (const p of match.fighters) {
    const slot = p.loadout.indexOf('shield');
    p.guarding = slot >= 0 && toolInputs[p.id].held[slot] && p.shieldRecovery <= 0 && (!p.dash || p.spearDuringActions) && !p.mace;
  }
  for (const p of match.fighters) {
    if (match.finished) break;
    const input = toolInputs[p.id];
    if (input.move && p.dash <= 0) p.facing = Math.sign(input.move);
    updateTools(match, p, input, dt);
    const oldX = p.x, oldY = p.y;
    if (input.move && p.dash <= 0) p.facing = Math.sign(input.move);
    if (input.jump && p.grounded && !p.mace) {
      p.vy = -B.fighter.jump; p.grounded = false; p.apex = p.y;
      effect(match, p.x, p.y, 'dust', p.color); match.events.push('jump');
    }
    if (p.dash > 0) {
      p.vx = p.facing * B.spear.speed; p.dash = Math.max(0, p.dash - dt);
      p.vy *= 0.75;
    } else {
      const target = input.move * B.fighter.speed, rate = input.move ? B.fighter.acceleration : B.fighter.friction;
      p.vx += clamp(target - p.vx, -rate * dt, rate * dt);
    }
    p.x = clamp(p.x + (p.vx + p.knockbackVx) * dt, 28, B.world.width - 28);
    p.knockbackVx += clamp(-p.knockbackVx, -B.fighter.knockbackDrag * dt, B.fighter.knockbackDrag * dt);
    p.vy = Math.min(B.fighter.maxFall, p.vy + B.world.gravity * dt);
    p.y += p.vy * dt; p.apex = Math.min(p.apex, p.y);
    const other = match.fighters[1 - p.id];
    if ((p.dash > 0 || Math.abs(p.vx) > B.fighter.speed + 1) && !p.dashHit && (p.attack?.id === 'spear' || p.spearDuringActions) &&
      segmentBox(oldX, oldY - 34, p.x, p.y - 34, other.x - 30, other.y - 72, other.x + 30, other.y + 4)) {
      hit(match, other, B.spear.damage, oldX, 'spear'); p.dashHit = true;
    }
    if (p.mace && p.vy > 0 && Math.abs(p.x - other.x) < B.mace.range && oldY <= other.y - 12 && p.y >= other.y - B.fighter.height - 5) {
      const fall = Math.max(0, other.y - B.fighter.height - p.apex);
      const success = hit(match, other, Math.min(B.mace.maxDamage, B.mace.baseDamage + fall * B.mace.damagePerPixel), p.x, 'mace');
      p.mace = false;
      if (success) {
        p.vy = -B.mace.bounce; p.y = other.y - B.fighter.height - 6; p.apex = p.y; p.grounded = false;
        p.cooldowns.mace = 0; effect(match, p.x, other.y - 20, 'wind', '#edc44c'); match.events.push('bounce');
      }
    }
    p.grounded = false;
    if (p.vy >= 0) {
      for (const platform of PLATFORMS) {
        if (p.x + 12 > platform.x && p.x - 12 < platform.x + platform.w && oldY <= platform.y + 1 && p.y >= platform.y) {
          p.y = platform.y; p.vy = 0; p.grounded = true;
          if (p.mace) effect(match, p.x, p.y, 'dust', '#edc44c');
          p.mace = false; p.apex = p.y; break;
        }
      }
    }
    if (p.y > B.world.floor) { p.y = B.world.floor; p.vy = 0; p.grounded = true; p.mace = false; p.apex = p.y; }
    // The top is open for jump arcs; the camera keeps the whole playable arena visible.
    if (p.y < 55) { p.y = 55; p.vy = Math.max(0, p.vy); p.apex = 55; }
  }
  for (const shot of match.projectiles) {
    shot.life += dt;
    const owner = match.fighters[shot.owner], target = match.fighters[1 - shot.owner];
    if (shot.state === 'dropped') {
      // A missed or blocked trident falls to a reachable surface instead of hanging at a wall.
      const oldY = shot.y;
      shot.vy = Math.min(B.fighter.maxFall, (shot.vy || 0) + B.world.gravity * dt);
      shot.y += shot.vy * dt;
      for (const plat of PLATFORMS) {
        if (shot.x >= plat.x && shot.x <= plat.x + plat.w && oldY <= plat.y - 7 + 1 && shot.y >= plat.y - 7) {
          shot.y = plat.y - 7; shot.vy = 0; break;
        }
      }
      shot.y = Math.min(shot.y, B.world.floor - 7);
      if (shot.life > B.trident.pickupDelay && Math.hypot(owner.x - shot.x, owner.y - 30 - shot.y) < B.trident.pickupRadius) {
        owner.tridentOut = false; shot.state = 'gone';
        effect(match, owner.x, owner.y - 85, 'text', owner.color, 'RECLAIMED'); match.events.push('loaded');
      }
      continue;
    }
    const ox = shot.x, oy = shot.y;
    shot.vy += B[shot.kind].gravity * dt;
    shot.x += shot.vx * dt; shot.y += shot.vy * dt;
    shot.rotation = Math.atan2(shot.vy, shot.vx);
    let stopped = false;
    if (!match.finished && segmentBox(ox, oy, shot.x, shot.y, target.x - 20, target.y - 69, target.x + 20, target.y)) {
      hit(match, target, shot.damage, ox, shot.kind); shot.x = target.x; shot.y = target.y - 20; stopped = true;
    }
    if (!stopped && shot.vy > 0) {
      for (const plat of PLATFORMS) if (shot.x >= plat.x && shot.x <= plat.x + plat.w && oy <= plat.y && shot.y >= plat.y) {
        shot.y = plat.y - 7; stopped = true; break;
      }
    }
    if (shot.x < 18 || shot.x > B.world.width - 18 || shot.y > B.world.floor) {
      shot.x = clamp(shot.x, 20, B.world.width - 20); shot.y = Math.min(shot.y, B.world.floor - 7); stopped = true;
    }
    if (stopped) {
      if (shot.kind === 'trident') { shot.state = 'dropped'; shot.life = 0; shot.rotation = -0.5; shot.vx = 0; shot.vy = 0; }
      else shot.state = 'gone';
    }
    if (shot.life > 8 && shot.kind !== 'trident') shot.state = 'gone';
  }
  match.projectiles = match.projectiles.filter(s => s.state !== 'gone');
}
export function toolStatus(p, id) {
  const state=(phase,text,detail,progress,ready=false)=>({phase,text,detail,progress,ready});
  let result;
  if(id==='shield')result=p.shieldRecovery>0
    ?state('cooldown','RECOVERING',`${p.shieldRecovery.toFixed(1)}s remaining`,1-p.shieldRecovery/B.shield.recovery)
    :state(p.guarding?'active':'ready',p.guarding?'GUARDING':'READY',`${p.shieldHits} / ${B.shield.hits} blocks`,p.shieldHits/B.shield.hits,true);
  else if(id==='crossbow')result=p.crossbow==='ready'?state('loaded','LOADED','Press to fire',1,true)
    :p.crossbow==='loading'?state('loading',`LOADING ${Math.round(p.loadProgress*100)}%`,`${((1-p.loadProgress)*B.crossbow.loadTime).toFixed(1)}s remaining`,p.loadProgress)
    :state('empty','UNLOADED','Press to start loading',0);
  else if(id==='trident'&&p.tridentOut)result=state('missing','THROWN','Touch trident to retrieve',0);
  else if(p.charging===id){const power=p.charge/B[id].maxCharge;result=state(power>=1?'charged':'charging',power>=1?'FULL CHARGE':`CHARGING ${Math.round(power*100)}%`,id==='trident'?'Release to throw':'Release to fire',power,true);}
  else {
    const cd=p.cooldowns[id]||0;
    result=cd>0?state('cooldown','COOLDOWN',`${cd.toFixed(1)}s remaining`,1-cd/B[id].cooldown)
      :state('ready','READY',['bow','trident'].includes(id)?'Hold to charge':id==='mace'?'Press in the air':'Press to use',1,true);
  }
  if(id==='spear' && p.dash>0)return state('active','IN USE','Dashing',1);
  const inUse=p.charging || (p.crossbow==='loading'?'crossbow':null) || (p.guarding?'shield':null) || (p.mace?'mace':null) || (p.dash>0&&!p.spearDuringActions?'spear':null) || (p.spearDuringActions&&p.attack?.id==='spear'?null:p.attack?.id);
  const interruptible=p.charging || p.crossbow==='loading';
  if(inUse && inUse!==id && !interruptible && !(id==='spear'&&p.spearDuringActions)){result.blocked=true;result.ready=false;result.detail='Finish current tool first';}
  else if(inUse===id && !['loading','charging','charged','active'].includes(result.phase)){result.phase='active';result.text='IN USE';}
  return result;
}
