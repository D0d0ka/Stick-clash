import { BALANCE as B, COLORS, WEAPONS, SLOTS, PS_SLOTS } from './balance.js';
import { createMatch, step, toolStatus, clamp, emptyInput } from './engine.js';
import { InputManager } from './input.js';
import { CALIBRATION_STEPS } from './controller.js';
import { readKits, saveKit, applyKit, KIT_SLOTS, renameKit, deleteKit } from './kits.js';
import { navigateKitMenu } from './kit-menu.js';
import { navigateLoadout } from './lobby.js';
import { createResultGate, updateResultGate } from './result-menu.js';
import { icon } from './icons.js';
import { render, portrait } from './renderer.js';

const app = document.querySelector('#app');
const players = [
  { colorIndex: 0, color: COLORS[0].hex, loadout: ['sword','shield','wind','mace'], ready: false, row: 1 },
  { colorIndex: 1, color: COLORS[1].hex, loadout: ['spear','axe','bow','trident'], ready: false, row: 1 },
];
const input = new InputManager({ requireSetup: true });
let screen = 'lobby', activePlayer = 0, activeSlot = 0, match = null, canvas = null;
let countdown = 3.4, menuIndex = 0, helpOpen = false, pausedFrom = 'playing', disconnectedPlayer = null;
let resultGate = null;
let accumulator = 0, lastTime = performance.now(), lastHud = 0, toastTimer, gameNumber = 0;
let soundOn = true, audioContext;
const kitDialogs=[null,null];
const kitKeys=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789','Space','⌫','Save name','Cancel'];
let spearDuringActions=false;
try {spearDuringActions=localStorage.getItem('stickclash.spearDuringActions')==='true';}catch{}
let darkTheme=false;
try {darkTheme=localStorage.getItem('stickclash.theme')==='dark';}catch{}
document.documentElement.dataset.theme=darkTheme?'dark':'light';
let pendingInputs = [emptyInput(), emptyInput()];
const W = id => WEAPONS.find(w => w.id === id);
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function initAudio() {
  if (!audioContext) {
    try { audioContext = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  }
  if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
}
window.addEventListener('pointerdown', initAudio, { once: true });
window.addEventListener('keydown', initAudio, { once: true });
function tone(type) {
  if (!soundOn || !audioContext || audioContext.state !== 'running') return;
  const sounds = { hit:[120,.09,'triangle'], block:[650,.065,'sine'], break:[75,.2,'sawtooth'], jump:[330,.055,'sine'], wind:[480,.2,'sine'], swing:[210,.04,'triangle'], shoot:[740,.055,'triangle'], dash:[190,.09,'sawtooth'], load:[300,.045,'triangle'], loaded:[860,.09,'sine'], bounce:[530,.15,'sine'], ui:[540,.035,'sine'], win:[680,.35,'triangle'] };
  const [freq,duration,wave] = sounds[type] || sounds.ui;
  const t = audioContext.currentTime, osc=audioContext.createOscillator(), gain=audioContext.createGain();
  osc.type=wave; osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(freq*(type==='wind'||type==='jump'?1.8:.55),t+duration);
  gain.gain.setValueAtTime(.035,t);gain.gain.exponentialRampToValueAtTime(.001,t+duration);osc.connect(gain);gain.connect(audioContext.destination);osc.start(t);osc.stop(t+duration);
}
function toast(message) {
  document.querySelector('.toast')?.remove(); clearTimeout(toastTimer);
  const el=document.createElement('div');el.className='toast';el.setAttribute('role','status');el.textContent=message;document.body.append(el);
  toastTimer=setTimeout(()=>el.remove(),2600);
}
function brand() { return `<a class="brand" href="#" data-action="brand" aria-label="Stick Clash home"><span class="brand-symbol"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><circle cx="16" cy="6" r="3.5"/><path d="M16 10v10M8 16l8-3 8 3M16 20 9 29m7-9 7 9"/></svg></span><span class="brand-word">STICK<span>CLASH</span></span><span class="brand-tag">SMALL FIGHTERS.<br>BIG GRUDGES.</span></a>`; }
function fullscreenActive() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
function updateFullscreenButton() {
  document.querySelectorAll('[data-action="fullscreen"]').forEach(button=>{
    const active=fullscreenActive();
    button.setAttribute('aria-label',active?'Exit fullscreen':'Enter fullscreen');
    button.setAttribute('aria-pressed',String(active));
    button.title=active?'Exit fullscreen (F or Esc)':'Fullscreen (F)';
    button.querySelector('span').textContent=active?'Exit fullscreen':'Fullscreen';
  });
}
async function toggleFullscreen() {
  try {
    const target=fullscreenActive()?document:document.documentElement;
    const method=fullscreenActive()?(document.exitFullscreen || document.webkitExitFullscreen):(target.requestFullscreen || target.webkitRequestFullscreen);
    if(!method){toast('Fullscreen is unavailable here. Open the game in a browser tab and try again.');return;}
    await method.call(target);updateFullscreenButton();
  } catch {toast('Fullscreen was blocked. Open the game in a browser tab and try again.');}
}
document.addEventListener('fullscreenchange',updateFullscreenButton);
document.addEventListener('webkitfullscreenchange',updateFullscreenButton);
window.addEventListener('keydown',e=>{
  if(e.code==='KeyF'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!['INPUT','TEXTAREA'].includes(e.target.tagName)){e.preventDefault();toggleFullscreen();}
});
function header(game=false) {
  return `<header class="${game?'game-header':''}">${brand()}${game?'<span class="arena-name">THE ROOFTOPS / LOCAL VERSUS</span>':''}<div class="header-actions">${!game?`<span class="online"><i class="dot"></i>${input.connectedCount()} / 2 controllers</span>`:''}<button class="text-button theme-button" data-action="theme" aria-label="Toggle dark theme" aria-pressed="${darkTheme}">${icon(darkTheme?'sun':'moon')}<span>${darkTheme?'Light theme':'Dark theme'}</span></button><button class="text-button" data-action="help" title="Live controller input and instructions">${icon('gamepad')}How to play</button><button class="text-button" data-action="sound" aria-label="${soundOn?'Mute':'Enable'} sound">${icon(soundOn?'sound':'mute')}<span class="sound-label">Sound ${soundOn?'on':'off'}</span></button><button class="text-button fullscreen-button" data-action="fullscreen" aria-label="Enter fullscreen" title="Fullscreen (F)">${icon('fullscreen')}<span>Fullscreen</span></button>${game?`<button class="text-button" data-action="pause" aria-label="Pause game">${icon('pause')}</button>`:''}</div></header>`;
}
function deviceName(i) {
  const d=input.devices[i];return d?(d.connected?(d.ps?'PlayStation':'Xbox / Gamepad'):'Disconnected'):'Keyboard';
}
function slotLabel(i, s) { return input.devices[i]?.ps ? PS_SLOTS[s] : SLOTS[s]; }
function playerCard(i) {
  const p=players[i],color=COLORS[p.colorIndex];
  return `<section class="player-card ${activePlayer===i?'active':''} ${p.ready?'ready':''}" data-player-card="${i}" style="--player:${color.hex}" aria-label="Player ${i+1} loadout">
    <div class="player-top"><div class="player-heading"><span class="player-number">0${i+1}</span> PLAYER ${i?'TWO':'ONE'}</div><span class="device-tag">${icon('gamepad')}${deviceName(i)}</span></div>
    <div class="portrait-area"><span class="fighter-label">YOUR FIGHTER<strong>${color.name}</strong></span><canvas id="portrait-${i}" aria-label="${color.name} stick fighter"></canvas></div>
    <div class="color-row ${p.row===0?'menu-focus':''}" role="group" aria-label="Player ${i+1} color">${COLORS.map((c,j)=>`<button class="swatch ${j===p.colorIndex?'selected':''}" style="--swatch:${c.hex}" data-action="color" data-player="${i}" data-color="${j}" title="${c.name}${players[1-i].colorIndex===j?' — used by opponent':''}" aria-label="${c.name}" aria-pressed="${p.colorIndex===j}" ${players[1-i].colorIndex===j?'disabled':''}></button>`).join('')}</div>
    <div class="loadout-label"><span>YOUR LOADOUT</span><span>4 unique tools</span></div><div class="slots">${p.loadout.map((id,s)=>`<button class="slot ${p.row===s+1?'menu-focus':''}" data-action="slot" data-player="${i}" data-slot="${s}" aria-label="Edit ${SLOTS[s]} / ${PS_SLOTS[s]} slot: ${W(id).name}" aria-pressed="${p.row===s+1}"><span class="face-button face-${SLOTS[s]}">${slotLabel(i,s)}</span>${icon(id)}<span class="slot-name">${W(id).name}</span><span class="slot-ps">${input.devices[i]?.ps?SLOTS[s]:PS_SLOTS[s]}</span><span class="chevrons">‹ ›</span></button>`).join('')}</div>
    <button class="ready-button ${p.row===5?'menu-focus':''}" data-action="ready" data-player="${i}" aria-pressed="${p.ready}">${icon(p.ready?'check':'gamepad')}${p.ready?'READY TO RUMBLE':'READY UP'}<span style="font-weight:400;opacity:.5">${input.devices[i]?'START':i?'R SHIFT':'ENTER'}</span></button>
    <button class="kit-button" data-action="kits" data-player="${i}">Saved kits · View / Share</button><button class="configure-button" data-action="configure" data-player="${i}" ${input.devices[i]?.connected?'':'disabled'}>Configure controller</button><div class="personal-pick">${p.row>=1&&p.row<=4?`Editing ${SLOTS[p.row-1]} · ${W(p.loadout[p.row-1]).name}<small>${W(p.loadout[p.row-1]).description}</small>`:p.row===0?'Choose your color':'Ready when you are'}</div><div class="player-hint">${input.devices[i]?'↑ ↓ select · ← → change · face buttons select slot':i?'Arrows to select & change · I J K L select slot':'W S select · A D change · 1 2 3 4 select slot'}</div>
    <div class="player-kit-host" id="kit-host-${i}"></div>
  </section>`;
}
function arsenal() {
  const id=players[activePlayer].loadout[activeSlot], weapon=W(id);
  return `<section class="arsenal" aria-label="Weapon selection"><div class="arsenal-head"><div><h2>Pick your trouble.</h2><p>Mouse editor. Controllers edit their own fighter cards.</p></div><div class="edit-switch" aria-label="Editing player">${players.map((p,i)=>`<button class="${activePlayer===i?'selected':''}" data-action="edit-player" data-player="${i}" aria-pressed="${activePlayer===i}">P${i+1}</button>`).join('')}</div></div>
  <div class="weapon-grid">${WEAPONS.map(w=>`<button class="weapon-card ${players[activePlayer].loadout.includes(w.id)?'equipped':''} ${id===w.id?'current':''}" style="--player:${players[activePlayer].color}" data-action="equip" data-weapon="${w.id}" aria-label="Equip ${w.name} to Player ${activePlayer+1} ${SLOTS[activeSlot]} slot" title="${w.description}">${icon(w.id)}<strong>${w.name}</strong><small>${w.type}</small><span class="weapon-markers">${players.map((p,i)=>p.loadout.includes(w.id)?`<span class="weapon-marker" style="--player:${p.color}">${i+1}</span>`:'').join('')}</span></button>`).join('')}</div>
  <div class="weapon-info" aria-live="polite">${icon(id)}<div><strong>P${activePlayer+1} / ${SLOTS[activeSlot]} · ${weapon.name}</strong><p>${weapon.description} ${weapon.action}.</p></div></div></section>`;
}
function renderLobby() {
  const restore=captureKitFocus();
  canvas=null;
  app.innerHTML=`<main class="shell">${header()}<section class="hero"><div><div class="eyebrow"><span class="line"></span> COUCH COMPETITION, REIMAGINED</div><h1>SETTLE IT.<br><em>STICK STYLE.</em></h1></div><div class="hero-copy"><p>Two fighters. Four slots. No excuses.<br>Grab a friend, build your loadout, and turn a little rivalry into a big showdown.</p><span class="local-tag">${icon('gamepad')} LOCAL 2-PLAYER · SHARED SCREEN</span></div></section><div class="section-title"><span>01 / BUILD YOUR FIGHTER</span><span>Both players can customize at the same time.</span></div><div class="setup">${playerCard(0)}${arsenal()}${playerCard(1)}</div><div class="match-settings"><button class="text-button" data-action="spear-setting" aria-pressed="${spearDuringActions}">${icon('spear')}Spear during other actions: ${spearDuringActions?'on':'off'}</button><small>Applies to both players. Keep guarding, charging, or attacking while dashing.</small></div><div class="setup-bottom"><div class="arena-meta"><div class="arena-thumb" aria-hidden="true"></div><div><strong>THE ROOFTOPS</strong><small>One arena. Take the high ground.</small></div></div><div class="start-area"><span class="ready-count"><strong>${players.filter(p=>p.ready).length} / 2</strong> fighters ready</span><button class="primary-button" data-action="next-ready">${players[0].ready?'READY PLAYER TWO':'READY PLAYER ONE'}${icon('arrow')}</button></div></div><footer class="page-foot"><span>GOOD FRIENDS. QUESTIONABLE ALLIANCES.</span><span class="controller-note">${icon('gamepad')}PLUG IN TWO CONTROLLERS & PRESS ANY BUTTON TO CONNECT</span></footer><p class="mobile-notice">Use a keyboard or two controllers to play. Turn your screen sideways for a wider arena.</p></main>`;
  updateFullscreenButton();
  renderKitPanels();restore();
  players.forEach((p,i)=>portrait(document.querySelector(`#portrait-${i}`),p.color,i?-1:1,p.loadout[0]));
}
function hudPlayer(i) {
  const p=match.fighters[i];
  return `<section class="hud-player" style="--player:${p.color}" aria-label="Player ${i+1} health"><div class="hud-heading"><strong><i class="dot"></i>PLAYER ${i?'TWO':'ONE'}</strong><span class="hp-label"><b id="hp-${i}">100</b> / 100 HP</span></div><div class="hp-track" role="progressbar" aria-label="Player ${i+1} health" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100" id="hp-track-${i}"><div class="hp-fill" id="hp-fill-${i}"></div></div></section>`;
}
function hudTools(i) {
  const p=match.fighters[i];
  return `<section class="hud-tools" style="--player:${p.color}" aria-label="Player ${i+1} weapons">${p.loadout.map((id,s)=>`<div class="hud-tool" id="tool-card-${i}-${s}"><div class="hud-tool-top">${icon(id)}<span class="face-button face-${SLOTS[s]}" title="${SLOTS[s]} / ${PS_SLOTS[s]}">${slotLabel(i,s)}</span></div><strong>${W(id).name}</strong><span class="tool-state" id="tool-${i}-${s}">READY</span><span class="tool-detail" id="tool-detail-${i}-${s}"></span><div class="tool-track" id="tool-track-${i}-${s}" role="progressbar" aria-label="${W(id).name} readiness" aria-valuemin="0" aria-valuemax="100"><div id="progress-${i}-${s}"></div></div></div>`).join('')}</section>`;
}
function renderGame() {
  app.innerHTML=`<main class="game-shell">${header(true)}<div class="game-topbar"><span class="match-label"><i class="dot"></i>LOCAL VERSUS <span style="color:#a1a794">/</span> ROUND ${String(gameNumber).padStart(2,'0')}</span><span class="match-timer" id="timer">00:00</span></div><div class="hud">${hudPlayer(0)}<div class="hud-vs">VS.</div>${hudPlayer(1)}</div><div class="game-stage"><canvas id="arena" aria-label="Side-view two-player fighting arena, The Rooftops"></canvas><span class="arena-corner">01 / THE ROOFTOPS</span><span class="stage-bottom">SMALL FIGHTERS. BIG GRUDGES.</span><div class="countdown ${screen==='countdown'||screen==='paused'&&pausedFrom==='countdown'?'':'hidden'}" id="countdown"><b>3</b><span>MAKE IT PERSONAL.</span></div></div><div class="hud-loadouts">${hudTools(0)}<div class="hud-middle"><span class="keycap">START</span>pause<span>or Esc</span></div>${hudTools(1)}</div><div class="game-foot"><span>${icon('gamepad')}Move & jump: either stick or D-pad</span><span>Face your rival. Hold your ground. <span class="keycap">Esc</span> Pause</span></div></main>`;
  canvas=document.querySelector('#arena');updateFullscreenButton();updateHUD();window.scrollTo(0,0);
}
function drawUI() { if(screen==='lobby') renderLobby(); else renderGame(); renderOverlay(); }
function updateHUD() {
  const diagnostic=document.querySelector('#controller-status');if(diagnostic)diagnostic.textContent=input.diagnostics.error||JSON.stringify(input.diagnostics.pads,null,2);
  if(!match || !document.querySelector('#hp-0'))return;
  match.fighters.forEach((p,i)=>{
    document.querySelector(`#hp-${i}`).textContent=p.hp;
    document.querySelector(`#hp-fill-${i}`).style.width=`${p.hp}%`;
    document.querySelector(`#hp-track-${i}`).setAttribute('aria-valuenow',p.hp);
    p.loadout.forEach((id,s)=>{
      const state=toolStatus(p,id),label=document.querySelector(`#tool-${i}-${s}`);
      label.textContent=state.text;
      const card=document.querySelector(`#tool-card-${i}-${s}`);
      card.dataset.state=state.phase;card.classList.toggle('hands-busy',!!state.blocked);
      document.querySelector(`#tool-detail-${i}-${s}`).textContent=state.detail;
      const track=document.querySelector(`#tool-track-${i}-${s}`);
      track.setAttribute('aria-valuenow',Math.round(clamp(state.progress,0,1)*100));track.setAttribute('aria-valuetext',`${state.text}. ${state.detail}`);
      document.querySelector(`#progress-${i}-${s}`).style.width=`${clamp(state.progress,0,1)*100}%`;
    });
  });
  const secs=Math.floor(match.time);document.querySelector('#timer').textContent=`${String(Math.floor(secs/60)).padStart(2,'0')}:${String(secs%60).padStart(2,'0')}`;
}
function readyPlayer(i) {
  if(screen!=='lobby'||kitDialogs[i])return;
  players[i].ready=!players[i].ready;tone('ui');
  if(players.every(p=>p.ready))startMatch();else renderLobby();
}
function startMatch() {
  kitDialogs.fill(null);gameNumber++;match=createMatch(players,{spearDuringActions});countdown=3.4;screen='countdown';helpOpen=false;menuIndex=0;disconnectedPlayer=null;accumulator=0;pendingInputs=[emptyInput(),emptyInput()];renderGame();
  if(input.missing())pauseGame();
}
function changeColor(i,index) {
  if(index===players[1-i].colorIndex)return;
  players[i].colorIndex=index;players[i].color=COLORS[index].hex;players[i].ready=false;players[i].row=0;activePlayer=i;tone('ui');renderLobby();
}
function equip(i,slot,id) {
  const p=players[i];
  if(p.loadout.includes(id) && p.loadout[slot]!==id){toast(`${W(id).name} is already in this loadout. Choose a different tool.`);return;}
  p.loadout[slot]=id;p.ready=false;p.row=slot+1;activePlayer=i;activeSlot=slot;tone('ui');renderLobby();
}
function toLobby() { kitDialogs.fill(null);screen='lobby';helpOpen=false;players.forEach(p=>p.ready=false);match=null;disconnectedPlayer=null;renderLobby();window.scrollTo(0,0);document.querySelector('#overlay')?.remove(); }
function pauseGame() {
  if(!['playing','countdown'].includes(screen))return;
  pausedFrom=screen;screen='paused';menuIndex=0;accumulator=0;pendingInputs=[emptyInput(),emptyInput()];
  // Pausing cancels unfinished charge gestures, so releasing in a menu cannot fire.
  for(const p of match.fighters){p.charging=null;p.charge=0;p.guarding=false;}
  renderOverlay();
}
function resumeGame() {
  if(input.missing()){toast('Reconnect the missing controller or choose keyboard fallback.');return;}
  helpOpen=false;screen=pausedFrom;disconnectedPlayer=null;accumulator=0;renderGame();renderOverlay();
}
function menuOptions() {
  if(screen==='result')return [{label:'Run it back',action:'rematch'},{label:'Change loadouts',action:'loadouts'}];
  if(input.missing())return [{label:'Resume match — reconnect controller',action:'resume',disabled:true},{label:'Use keyboard for disconnected player',action:'keyboard'},{label:'Change loadouts',action:'loadouts'}];
  return [{label:'Back to the fight',action:'resume'},{label:'Restart match',action:'rematch'},{label:'Change loadouts',action:'loadouts'},{label:'How to play',action:'help'},{label:`Sound: ${soundOn?'on':'off'}`,action:'sound'},{label:`Theme: ${darkTheme?'dark':'light'}`,action:'theme'},{label:`Spear during other actions: ${spearDuringActions?'on':'off'}`,action:'spear-setting'},...input.devices.flatMap((d,i)=>d?.connected?[{label:`Configure Player ${i+1} controller`,action:`configure-${i}`}]:[])];
}
function helpContent() {
  return `<div class="modal help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title"><button class="modal-close" data-action="close-help" aria-label="Close instructions">×</button><div class="eyebrow"><span class="line"></span> THE SHORT VERSION</div><h2 id="help-title">A little friendly violence.</h2><p class="modal-intro">Pick a unique color and four different tools. Both players ready up to enter the arena. Bring your rival to 0 HP to win. Only one tool can be used at a time: finish the current action or release your shield before pressing another tool.</p><h3>Live controller input</h3><pre id="controller-status" class="controller-diagnostics">${esc(input.diagnostics.error||JSON.stringify(input.diagnostics.pads,null,2))}</pre><p class="modal-footer">No controller listed, or no changing values when pressing buttons? The browser is not receiving input in this mode. Use D mode if it works on your computer, reconnect USB, then configure the controller. A mapping cannot create signals that the browser does not receive.</p><div class="control-grid"><div class="help-card"><h3>CONTROLLERS</h3><p>Plug in two USB controllers and press a button on each. First detected → Player One, second → Player Two. PlayStation and Xbox styles use the same positions.</p><p><b>Move:</b> tilt either stick or use the D-pad.<br><b>Jump:</b> tilt up or D-pad up. Release up before jumping again.<br><b>Pause:</b> Start / Options. Disconnecting pauses the match.</p></div><div class="help-card"><h3>IN THE LOADOUT MENU</h3><p><b>Up / down:</b> choose color, slot, or ready row.<br><b>Left / right:</b> cycle color or weapon.<br><b>Face buttons:</b> select the matching slot.<br><b>Start / Options:</b> ready or unready.<br><b>View / Share:</b> save or load kits.<br><b>On the Ready row:</b> A / Cross confirms.</p><p>Both players can customize at the same time. Mouse: choose a slot, then a tool in the middle.</p></div></div><table class="mapping-table"><thead><tr><th>SLOT</th><th>XBOX</th><th>PLAYSTATION</th><th>P1 KEYBOARD</th><th>P2 KEYBOARD</th></tr></thead><tbody>${SLOTS.map((s,i)=>`<tr><td>0${i+1}</td><td>${s}</td><td>${['Triangle △','Square □','Cross ×','Circle ○'][i]}</td><td>${i+1}</td><td>${['I','J','K','L'][i]}</td></tr>`).join('')}</tbody></table><p class="modal-footer"><b>Keyboard:</b> Player One: W A S D · Enter to ready. Player Two: arrow keys · Right Shift to ready. Esc pauses. In pause / result menus, use either player's directions and A / Cross / Enter / Right Shift to confirm; B / Circle goes back. Keyboard fallback is available while no controller owns that player.</p><div class="help-weapon-list">${WEAPONS.map(w=>`<div class="help-weapon">${icon(w.id)}<div><strong>${w.name}</strong><p>${w.description} ${w.action}.</p></div></div>`).join('')}</div><button class="primary-button" data-action="close-help">GOT IT. LET'S CLASH.${icon('arrow')}</button></div>`;
}
function renderOverlay() {
  document.querySelector('#overlay')?.remove();
  if(!input.calibration && !helpOpen && !['paused','result'].includes(screen))return;
  const overlay=document.createElement('div');overlay.id='overlay';overlay.className='overlay';
  if(input.calibration){
    const c=input.calibration;
    overlay.innerHTML=`<section class="modal" role="dialog" aria-modal="true"><div class="eyebrow">PLAYER ${c.player+1} / CONTROLLER SETUP</div><h2>${CALIBRATION_STEPS[c.step]}</h2><p class="modal-intro">Step ${c.step+1} / ${CALIBRATION_STEPS.length}. ${c.waiting?'Release all buttons and center both sticks.':'Use only the requested control. Keep the other stick centered.'}</p><p class="modal-footer" style="color:#bc4f38">${c.error||''}</p><pre class="controller-diagnostics">${esc(input.diagnostics.error||JSON.stringify(input.diagnostics.pads,null,2))}</pre><p class="modal-footer">No changing values? Use D mode if it works on this computer. Mapping cannot recover signals the browser does not receive.</p><p class="modal-footer">Your button and stick mapping will be saved for this controller.</p><button class="menu-option" data-action="cancel-configure">Cancel setup</button></section>`;
  }
  else if(helpOpen)overlay.innerHTML=helpContent();
  else {
    const result=screen==='result',winner=result?match.fighters[match.winner]:null;
    const missing=input.missing();
    const title=result?`PLAYER ${match.winner?'TWO':'ONE'} WINS.`:missing?'CONNECTION LOST.':'TAKE A BREATHER.';
    const intro=result?'A small fighter. A very big victory. Ready to settle the score?':missing?`Player ${(disconnectedPlayer??input.devices.findIndex(d=>d&&!d.connected))+1}’s controller disconnected. The fight is frozen. Reconnect it to continue, or switch that player to the keyboard.`:'The rooftop can wait. Both fighters are exactly where you left them.';
    overlay.innerHTML=`<section class="modal" role="dialog" aria-modal="true" aria-labelledby="menu-title" ${result?`style="--player:${winner.color}"`:''}><div class="eyebrow"><span class="line"></span>${result?'BRAGGING RIGHTS: EARNED':missing?'CONTROLLER DISCONNECTED':'MATCH PAUSED'}</div><h2 id="menu-title">${title}</h2><p class="modal-intro">${intro}</p>${result?`<div class="result-banner"><canvas id="winner-portrait" aria-label="Winning fighter"></canvas><span class="winner-badge">THE ROOFTOP IS YOURS.</span></div><div class="result-stats"><span>TIME <b>${Math.floor(match.time/60)}:${String(Math.floor(match.time%60)).padStart(2,'0')}</b></span><span>HEALTH LEFT <b>${winner.hp} / 100</b></span><span>ROUND <b>${String(gameNumber).padStart(2,'0')}</b></span></div>`:''}<div class="menu-options">${menuOptions().map((o,i)=>`<button class="menu-option ${i===menuIndex?'selected':''}" data-action="${o.action}" ${o.disabled||result&&!resultGate.ready?'disabled':''}>${o.label}${icon('arrow')}</button>`).join('')}</div><p class="modal-footer" style="margin-bottom:0;margin-top:18px">${result&&!resultGate.ready?'Take a moment. Release both players’ buttons and center the sticks to continue.':`↑ ↓ to choose · A / Cross / Enter / Right Shift to confirm${!result?' · B / Circle / Esc to return':''}`}</p></section>`;
  }
  app.append(overlay);
  if(screen==='result')portrait(overlay.querySelector('#winner-portrait'),match.fighters[match.winner].color,1,match.fighters[match.winner].loadout[0]);
}
function captureKitFocus(){
  const field=document.activeElement;
  if(!field?.id?.startsWith('kit-name-'))return ()=>{};
  const id=field.id,start=field.selectionStart,end=field.selectionEnd;
  return ()=>{const next=document.getElementById(id);if(next){next.focus({preventScroll:true});next.setSelectionRange(start,end);}};
}
function renderKitPanels(){
  const restore=captureKitFocus();
  for(let i=0;i<2;i++){
    const host=document.getElementById(`kit-host-${i}`);if(!host)continue;
    const scroll=host.scrollTop;host.innerHTML=renderKitPanel(i);host.scrollTop=scroll;
    const selected=host.querySelector('.menu-option.selected');
    if(selected){const item=selected.getBoundingClientRect(),box=host.getBoundingClientRect();if(item.bottom>box.bottom)host.scrollTop+=item.bottom-box.bottom+8;else if(item.top<box.top)host.scrollTop-=box.top-item.top+8;}
  }
  restore();
}
function renderKitPanel(i){
  const kitDialog=kitDialogs[i];if(!kitDialog)return '';
    const kits=readKits();const options=kitOptions(kitDialog);
    if(kitDialog.mode==='name'){
      return `<section class="personal-kit-content" role="region" aria-label="Player ${i+1} saved kits"><h2>Name your kit.</h2><form class="kit-name-form" data-player="${i}"><label for="kit-name-${i}">Kit name (up to 32 characters)</label><input id="kit-name-${i}" data-player="${i}" maxlength="32" value="${esc(kitDialog.draft)}" autocomplete="off"><button type="submit" class="primary-button">Save name</button></form><p class="modal-intro">Type a name, or use your controller with the keyboard below.</p><div class="kit-keyboard">${kitKeys.map((key,keyIndex)=>`<button class="menu-option ${keyIndex===kitDialog.index?'selected':''}" data-player="${i}" data-action="kit-key-${keyIndex}">${esc(key)}</button>`).join('')}</div></section>`;
    }
    return `<section class="personal-kit-content" role="region" aria-label="Player ${i+1} saved kits"><div class="eyebrow">PLAYER ${kitDialog.player+1} / SAVED KITS</div><h2>${kitDialog.mode==='home'?'Your favorite trouble.':kitDialog.mode==='save'?'Save current kit.':kitDialog.mode==='rename'?'Rename a kit.':kitDialog.mode==='delete'?'Delete a kit.':kitDialog.mode==='confirm-delete'?'Delete this kit?':'Load a saved kit.'}</h2><p class="modal-intro">Six shared slots, saved in this browser. Each kit includes four weapons and a color. Loading keeps your current color if the saved color belongs to your rival. Saving to an occupied slot replaces that kit.</p><div class="menu-options">${options.map((o,optionIndex)=>`<button class="menu-option ${optionIndex===kitDialog.index?'selected':''}" data-player="${i}" data-action="${o.action}" ${o.disabled?'disabled':''}>${esc(o.label)}</button>`).join('')}</div><p class="modal-footer">↑ ↓ choose · A / Cross / Start confirm · B / Circle / Esc back</p></section>`;
}
function kitOptions(kitDialog){
  if(kitDialog.mode==='confirm-delete')return [{label:'Cancel',action:'kit-home'},{label:'Delete this kit',action:'kit-delete-confirm'}];
  if(kitDialog.mode==='home')return [{label:'Save current kit',action:'kit-save'},{label:'Load a saved kit',action:'kit-load'},{label:'Rename a kit',action:'kit-rename'},{label:'Delete a kit',action:'kit-delete'},{label:'Back to loadouts',action:'kit-close'}];
  return [...readKits().map((kit,i)=>({label:`${kit?.name||`Kit ${i+1}`} · ${kit?kit.loadout.map(id=>W(id).name).join(' / '):'Empty'}`,action:`kit-${kitDialog.mode}-${i}`,disabled:kitDialog.mode!=='save'&&!kit})),{label:'Back',action:'kit-home'}];
}
function kitAction(name,i){
  if(screen!=='lobby'||![0,1].includes(i))return;
  const kitDialog=kitDialogs[i];if(!kitDialog&&name!=='kits')return;
  if(name==='kits'){if(screen!=='lobby')return;players[i].ready=false;kitDialogs[i]={player:i,mode:'home',index:0};renderLobby();return;}
  if(name==='kit-close'){kitDialogs[i]=null;renderKitPanels();return;}
  if(['kit-save','kit-load','kit-home','kit-rename','kit-delete'].includes(name)){kitDialog.mode=name.slice(4);kitDialog.index=Math.max(0,kitOptions(kitDialog).findIndex(o=>!o.disabled));renderKitPanels();return;}
  if(name.startsWith('kit-save-')||name.startsWith('kit-rename-')){
    const slot=Number(name.slice(-1));kitDialog.operation=name.startsWith('kit-save-')?'save':'rename';kitDialog.slot=slot;kitDialog.draft=readKits()[slot]?.name||`Kit ${slot+1}`;kitDialog.mode='name';kitDialog.index=38;renderKitPanels();return;
  }
  if(name==='kit-name-commit'){
    try{const draft=document.getElementById(`kit-name-${i}`)?.value??kitDialog.draft;if(kitDialog.operation==='save')saveKit(kitDialog.slot,players[kitDialog.player],localStorage,draft);else renameKit(kitDialog.slot,draft);toast('Kit name saved.');kitDialog.mode='home';kitDialog.index=0;renderKitPanels();}catch{toast('Could not save kit: browser storage is unavailable.');}return;
  }
  if(name.startsWith('kit-key-')){
    const key=kitKeys[Number(name.slice(8))];kitDialog.draft=document.getElementById(`kit-name-${i}`)?.value??kitDialog.draft;
    if(key==='Save name'){kitAction('kit-name-commit',i);return;}
    if(key==='Cancel'){kitAction('kit-home',i);return;}
    kitDialog.draft=(key==='⌫'?kitDialog.draft.slice(0,-1):kitDialog.draft+(key==='Space'?' ':key)).slice(0,32);renderKitPanels();return;
  }
  if(name==='kit-delete-confirm'){try{deleteKit(kitDialog.slot);kitDialog.mode='home';kitDialog.index=0;toast('Kit deleted.');renderKitPanels();}catch{toast('Could not delete kit: storage is unavailable.');}return;}
  if(name.startsWith('kit-delete-')){kitDialog.slot=Number(name.slice(-1));kitDialog.mode='confirm-delete';kitDialog.index=0;renderKitPanels();return;}
  if(name.startsWith('kit-load-')){if(applyKit(players[i],players[1-i],readKits()[Number(name.slice(-1))])){kitDialogs[i]=null;renderLobby();renderKitPanels();toast('Kit loaded. Ready up when you are ready.');}return;}

}
function action(name, data={}) {
  if(screen==='result' && !resultGate?.ready && ['rematch','loadouts'].includes(name))return;
  if(name==='kits'||name.startsWith('kit-')){kitAction(name,Number(data.player));return;}

  if(name.startsWith('configure-')){input.beginCalibration(Number(name.slice(-1)));return;}
  if(name==='configure'){if(screen==='playing'||screen==='countdown')pauseGame();input.beginCalibration(Number(data.player));return;}
  if(name==='cancel-configure'){input.cancelCalibration();return;}
  if(name==='fullscreen'){toggleFullscreen();return;}

  if(name==='help') { if(screen==='playing'||screen==='countdown')pauseGame(); helpOpen=true;renderOverlay();return; }
  if(name==='close-help'){helpOpen=false;renderOverlay();return;}
  if(name==='theme'){darkTheme=!darkTheme;document.documentElement.dataset.theme=darkTheme?'dark':'light';try{localStorage.setItem('stickclash.theme',darkTheme?'dark':'light');}catch{}drawUI();return;}
  if(name==='spear-setting'){
    spearDuringActions=!spearDuringActions;
    try{localStorage.setItem('stickclash.spearDuringActions',String(spearDuringActions));}catch{}
    if(match)for(const p of match.fighters)p.spearDuringActions=spearDuringActions;
    drawUI();return;
  }
  if(name==='sound'){soundOn=!soundOn;initAudio();drawUI();return;}
  if(name==='brand'){if(screen==='lobby')return;pauseGame();return;}
  if(name==='pause'){pauseGame();return;}
  if(name==='resume'){resumeGame();return;}
  if(name==='rematch'){startMatch();return;}
  if(name==='loadouts'){toLobby();return;}
  if(name==='keyboard'){input.useKeyboard();disconnectedPlayer=null;menuIndex=0;renderOverlay();toast('Keyboard fallback enabled. Resume when you are ready.');return;}
  if(screen!=='lobby'||helpOpen)return;
  const i=Number(data.player),slot=Number(data.slot);
  if(name==='color')changeColor(i,Number(data.color));
  if(name==='slot'){activePlayer=i;activeSlot=slot;players[i].row=slot+1;renderLobby();tone('ui');}
  if(name==='edit-player'){activePlayer=i;activeSlot=clamp(players[i].row-1,0,3);renderLobby();}
  if(name==='equip')equip(activePlayer,activeSlot,data.weapon);
  if(name==='ready')readyPlayer(i);
  if(name==='next-ready')readyPlayer(players[0].ready?1:0);
}
app.addEventListener('submit',e=>{if(e.target.classList.contains('kit-name-form')){e.preventDefault();kitAction('kit-name-commit',Number(e.target.dataset.player));}});
app.addEventListener('input',e=>{if(e.target.id?.startsWith('kit-name-')){const i=Number(e.target.dataset.player);if(kitDialogs[i])kitDialogs[i].draft=e.target.value;}});
app.addEventListener('click',e=>{
  const btn=e.target.closest('[data-action]');if(!btn||btn.disabled)return;
  e.preventDefault();action(btn.dataset.action,btn.dataset);
});
function lobbyInput(frame,i) {
  const result=navigateLoadout(players,i,frame);
  if(result==='kits'){action('kits',{player:i});return;}
  if(result==='ready'){readyPlayer(i);return;}
  if(result==='changed'){tone('ui');renderLobby();}
}
function menuInput(frames) {
  if(screen==='result' && !resultGate.ready){
    if(updateResultGate(resultGate,frames,performance.now()/1000,input.escapeWas||input.escapePressed))renderOverlay();
    return;
  }
  if(helpOpen){if(input.escapePressed||frames.some(f=>f.start||f.back||f.pressed[2]||f.pressed[3])){helpOpen=false;renderOverlay();}return;}
  if(input.escapePressed || frames.some(f=>f.pressed[3]||f.back)) {if(screen==='paused')resumeGame();return;}
  const direction=frames.find(f=>f.menuY)?.menuY || 0;
  const options=menuOptions();
  if(direction){do{menuIndex=(menuIndex+direction+options.length)%options.length;}while(options[menuIndex].disabled);tone('ui');renderOverlay();}
  if(frames.some(f=>f.start||f.pressed[2])){
    if(options[menuIndex]?.disabled){toast('Reconnect the controller, or choose keyboard fallback.');return;}
    tone('ui');action(options[menuIndex].action);
  }
}
input.onCalibrationChange=()=>{if(input.calibration && ['playing','countdown'].includes(screen))pauseGame();renderOverlay();};
input.onChange=()=>{
  if(screen==='lobby'){renderLobby();renderOverlay();}
  else if(screen==='paused'){if(!input.missing())disconnectedPlayer=null;menuIndex=clamp(menuIndex,0,menuOptions().length-1);renderOverlay();}
  else if(screen!=='result') {renderGame();renderOverlay();}
};
input.onDisconnect=i=>{
  disconnectedPlayer=i;menuIndex=0;
  if(['playing','countdown'].includes(screen))pauseGame();
  else if(screen==='paused')renderOverlay();
  else if(screen==='lobby'){players[i].ready=false;renderLobby();}
};
window.addEventListener('blur',()=>{if(['playing','countdown'].includes(screen))pauseGame();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&['playing','countdown'].includes(screen))pauseGame();});
function frame(now) {
  const dt=Math.min((now-lastTime)/1000,.05);lastTime=now;
  const frames=input.poll(now/1000);
  if(input.calibration) { /* Calibration consumes all gameplay input. */ }
  else if(helpOpen || screen==='paused'||screen==='result') menuInput(frames);
  else if(screen==='lobby'){
    const focusedOwner=Number(document.activeElement?.dataset?.player);
    const escapeOwner=kitDialogs[focusedOwner]?focusedOwner:kitDialogs.findIndex(Boolean);
    for(let i=0;i<2&&screen==='lobby'&&!helpOpen;i++){
      const dialog=kitDialogs[i];
      if(!dialog){lobbyInput(frames[i],i);continue;}
      if(input.escapePressed && i===escapeOwner){kitAction(dialog.mode==='home'?'kit-close':'kit-home',i);continue;}
      if(dialog.mode==='name'&&document.activeElement?.id===`kit-name-${i}`&&!input.devices[i]?.connected)continue;
      const old=dialog.index,selected=navigateKitMenu(dialog,frames[i],kitOptions(dialog),kitKeys.length);
      if(selected)kitAction(selected,i);else if(old!==dialog.index)renderKitPanels();
    }
  }
  else if(input.escapePressed||frames.some(f=>f.start||f.back))pauseGame();
  else if(screen==='countdown') {
    countdown-=dt;const el=document.querySelector('#countdown');
    if(el){el.querySelector('b').textContent=countdown>.4?Math.ceil(countdown-.4):'FIGHT!';el.querySelector('span').textContent=countdown>.4?'MAKE IT PERSONAL.':'NO EXCUSES.';}
    if(countdown<=0){screen='playing';el?.classList.add('hidden');accumulator=0;}
  } else if(screen==='playing') {
    pendingInputs=frames.map((f,i)=>({...f,jump:f.jump||pendingInputs[i].jump,pressed:f.pressed.map((v,s)=>v||pendingInputs[i].pressed[s]),released:f.released.map((v,s)=>v||pendingInputs[i].released[s])}));
    accumulator+=dt;let firstStep=true;
    while(accumulator>=1/120 && screen==='playing') {
      const tickInputs=pendingInputs.map(f=>firstStep?f:{...f,jump:false,pressed:[false,false,false,false],released:[false,false,false,false]});
      step(match,tickInputs,1/120);for(const event of match.events)tone(event);
      accumulator-=1/120;firstStep=false;
      pendingInputs=pendingInputs.map(f=>({...f,jump:false,pressed:[false,false,false,false],released:[false,false,false,false]}));
      if(match.finished){screen='result';resultGate=createResultGate(now/1000);menuIndex=0;pendingInputs=[emptyInput(),emptyInput()];updateHUD();renderOverlay();tone('win');}
    }
  }
  if(canvas&&match)render(canvas,match,match.time);
  if(now-lastHud>70){updateHUD();lastHud=now;}
  requestAnimationFrame(frame);
}
renderLobby();requestAnimationFrame(frame);
