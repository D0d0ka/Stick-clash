import { BALANCE } from './balance.js';
import { emptyInput } from './engine.js';
import { loadProfile, CALIBRATION_STEPS, directionValue } from './controller.js';
export const isPlayStation = id => /playstation|dualshock|dualsense|sony|054c|wireless controller/i.test(id);
const KEYMAPS = [
  { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', slots: ['Digit1', 'Digit2', 'Digit3', 'Digit4'], start: 'Enter' },
  { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', slots: ['KeyI', 'KeyJ', 'KeyK', 'KeyL'], start: 'ShiftRight' },
];
const usedKeys = new Set([...KEYMAPS.flatMap(k => [k.left, k.right, k.up, k.down, ...k.slots, k.start]), 'Escape']);
const down = new Set();
const keyPresses = new Set(), keyReleases = new Set();
const button = (pad, i) => !!pad?.buttons[i]?.pressed || (pad?.buttons[i]?.value||0)>.5;
export class InputManager {
  constructor({ requireSetup = false } = {}) {
    this.requireSetup = requireSetup;
    this.diagnostics={pads:[],error:null};this.diagnosticTime=0;
    down.clear(); keyPresses.clear(); keyReleases.clear();
    this.devices = [null, null]; this.previous = [null, null]; this.menuTimes = [0, 0]; this.menuDirs = ['', ''];
    this.calibration = null; this.onCalibrationChange = () => {};
    this.onDisconnect = () => {}; this.onChange = () => {}; this.escapeWas = false;
    window.addEventListener('keydown', e => {
      if (['INPUT','TEXTAREA'].includes(e.target.tagName)) return;
      if (usedKeys.has(e.code)) e.preventDefault();
      if (!down.has(e.code)) keyPresses.add(e.code);
      down.add(e.code);
    });
    window.addEventListener('keyup', e => { keyReleases.add(e.code); down.delete(e.code); });
    window.addEventListener('blur', () => { down.clear(); keyPresses.clear(); keyReleases.clear(); });
    window.addEventListener('gamepaddisconnected', e => this.disconnected(e.gamepad.index));
  }
  disconnected(index) {
    const i = this.devices.findIndex(d => d?.index === index && d.connected);
    if (i < 0) return;
    this.devices[i].connected = false; this.previous[i] = null;
    this.onDisconnect(i); this.onChange();
  }
  poll(now) {
    let pads=[];
    try{pads=Array.from(navigator.getGamepads?.()||[]);this.diagnostics.error=null;}catch(e){this.diagnostics.error=`Controller access blocked: ${e.message}`;}
    this.diagnostics.pads=pads.filter(p=>p?.connected).map(p=>({index:p.index,id:p.id,mapping:p.mapping||'raw',buttons:p.buttons.map((b,i)=>b.pressed||b.value>.5?i:-1).filter(i=>i>=0),axes:[...p.axes]}));
    if(this.calibration && now-this.diagnosticTime>.3){this.diagnosticTime=now;this.onCalibrationChange();}
    let changed = false;
    for (let i = 0; i < 2; i++) {
      const d = this.devices[i];
      if (d?.connected && !pads[d.index]?.connected) this.disconnected(d.index);
    }
    for (const pad of pads) {
      if (!pad?.connected || this.devices.some(d => d?.connected && d.index === pad.index)) continue;
      let slot = this.devices.findIndex(d => d && !d.connected && d.id === pad.id);
      if (slot < 0) slot = this.devices.findIndex(d => !d || !d.connected);
      if (slot < 0) continue;
      this.devices[slot] = { index: pad.index, id: pad.id, ps: isPlayStation(pad.id), profile: loadProfile(pad,isPlayStation(pad.id)), connected: true };
      this.previous[slot] = null; changed = true;
    }
    if (changed) this.onChange();
    if(this.requireSetup && !this.calibration){
      const unconfigured=this.devices.findIndex(d=>d?.connected && !d.setupDismissed && d.profile.version!==3);
      if(unconfigured>=0)this.beginCalibration(unconfigured);
    }
    if (this.calibration) { this.updateCalibration(pads); keyPresses.clear(); keyReleases.clear(); return [emptyInput(),emptyInput()]; }
    const frames = KEYMAPS.map((keys, i) => {
      const device = this.devices[i], pad = device?.connected ? pads[device.index] : null;
      const axes = pad?.axes || [];
      const profile = device?.profile;
      const stick = (n, component) => { const index=profile?.sticks[n][component]; return (axes[index] || 0) * (profile?.signs?.[n]?.[component] || 1); };
      const hat = profile?.hat === undefined ? null : axes[profile.hat];
      const hatDir = (values) => hat !== null && values.some(v=>Math.abs(hat-v)<.06);
      const directions = [button(pad,profile?.dpad[0])||hatDir([-1,-.714,1]),button(pad,profile?.dpad[1])||hatDir([-.143,.143,.429]),button(pad,profile?.dpad[2])||hatDir([.429,.714,1]),button(pad,profile?.dpad[3])||hatDir([-.714,-.429,-.143])];
      let ax = Math.abs(stick(1,0)) > Math.abs(stick(0,0)) ? stick(1,0) : stick(0,0);
      const measured=profile?.directions?.map(b=>directionValue(pad,b));
      if(measured){
        const left=measured[0]-measured[1],right=measured[4]-measured[5];
        ax=Math.abs(right)>Math.abs(left)?right:left;
        for(let j=0;j<4;j++)directions[j]=measured[8+j]>.5;
      }
      let move = Math.abs(ax) > BALANCE.input.deadzone ? Math.sign(ax) * (Math.abs(ax) - BALANCE.input.deadzone) / (1 - BALANCE.input.deadzone) : 0;
      if(Math.abs(move)<BALANCE.input.minimumMove)move=0;
      if (directions[2] || directions[3]) move = Number(directions[3]) - Number(directions[2]);
      // A connected controller owns this player exclusively; keyboard is the fallback.
      if (!pad && !device) move = Number(down.has(keys.right)) - Number(down.has(keys.left));
      const up = pad ? directions[0] || (measured ? measured[2]>.5 || measured[6]>.5 : stick(0,1) < -0.5 || stick(1,1) < -0.5) : !device && down.has(keys.up);
      const dn = pad ? directions[1] || (measured ? measured[3]>.5 || measured[7]>.5 : stick(0,1) > 0.5 || stick(1,1) > 0.5) : !device && down.has(keys.down);
      const held = [3, 2, 0, 1].map((b, slot) => pad ? button(pad, profile.face[slot]) : !device && (down.has(keys.slots[slot]) || keyPresses.has(keys.slots[slot])));
      const start = pad ? button(pad, profile.start) : !device && (down.has(keys.start) || keyPresses.has(keys.start));
      const back = pad ? button(pad, profile.back) : false;
      const prev = this.previous[i] || { held: [false, false, false, false], up: false, start: false, back: false };
      const input = emptyInput();
      Object.assign(input, { move, jump: up && !prev.up || !device && keyPresses.has(keys.up), held, pressed: held.map((h, j) => h && !prev.held[j] || !device && keyPresses.has(keys.slots[j])), released: held.map((h, j) => !h && prev.held[j] || !device && keyReleases.has(keys.slots[j])),
        start: start && !prev.start, back: back && !prev.back, menuX: 0, menuY: 0 });
      const dir = up || !device && keyPresses.has(keys.up) ? 'up' : dn || !device && keyPresses.has(keys.down) ? 'down' : move < -0.4 ? 'left' : move > 0.4 ? 'right' : !device && keyPresses.has(keys.left) ? 'left' : !device && keyPresses.has(keys.right) ? 'right' : '';
      input.menuHeld = held.some(Boolean) || start || back || !!dir;
      if (dir && (this.menuDirs[i] !== dir || now >= this.menuTimes[i])) {
        input.menuX = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
        input.menuY = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
        this.menuTimes[i] = now + (this.menuDirs[i] === dir ? BALANCE.input.menuRepeat : 0.33);
      }
      this.menuDirs[i] = dir;
      this.previous[i] = { held: [...held], up, start, back };
      return input;
    });
    const escape = down.has('Escape');
    this.escapePressed = escape && !this.escapeWas || keyPresses.has('Escape'); this.escapeWas = escape;
    keyPresses.clear(); keyReleases.clear();
    return frames;
  }
  beginCalibration(player) {
    const d=this.devices[player]; if(!d?.connected)return;
    this.calibration={player, step:0, waiting:true, baseline:null, error:null, profile:{...structuredClone(d.profile), directions:[]}};
    this.onCalibrationChange();
  }
  cancelCalibration() { if(this.calibration)this.devices[this.calibration.player].setupDismissed=true; this.calibration=null; this.previous=[null,null]; this.onCalibrationChange(); }
  updateCalibration(pads) {
    const c=this.calibration, d=this.devices[c.player], pad=pads[d.index];
    if(!pad?.connected){this.cancelCalibration();return;}
    const active=pad.buttons.map((b,i)=>b.pressed||b.value>.5?i:-1).filter(i=>i>=0);
    if(c.waiting){
      if(active.length)return;
      if(c.baseline && pad.axes.some((v,i)=>Math.abs(v-c.baseline[i])>BALANCE.input.deadzone))return;
      c.waiting=false;if(!c.baseline)c.baseline=[...pad.axes];this.onCalibrationChange();return;
    }
    if(c.step<6){
      if(active.length!==1)return;
      const index=active[0];
      if(c.step<4 && c.profile.face.slice(0,c.step).includes(index))return;
      if(c.step<4)c.profile.face[c.step]=index;
      else c.profile[c.step===4?'start':'back']=index;
    } else {
      const index=pad.axes.findIndex((v,i)=>Math.abs(v-c.baseline[i])>.35);
      const direction=c.step-6;
      if(index>=0){
        c.profile.directions[direction]={type:'axis',index,center:c.baseline[index],target:pad.axes[index],exact:Math.abs(pad.axes[index]-c.baseline[index])>2};
      } else if(active.length===1){
        if([...c.profile.face,c.profile.start,c.profile.back].includes(active[0])){
          c.error='This stick direction sends the same signal as a face button. Enable Analog mode on the controller or disable controller-to-keyboard remapping, then try again.';
          this.onCalibrationChange();return;
        }
        c.profile.directions[direction]={type:'button',index:active[0]};
      } else return;
    }
    c.error=null;
    c.step++;c.waiting=true;
    if(c.step===CALIBRATION_STEPS.length){
      // Some raw drivers expose D-pad directions as face-button indices. Never alias them.
      c.profile.dpad=c.profile.dpad.map(b=>c.profile.face.includes(b)?undefined:b);
      c.profile.version=3;
      d.profile=c.profile;
      try{localStorage.setItem('stickclash.controller.'+d.id,JSON.stringify(c.profile));}catch{}
      this.calibration=null;this.previous=[null,null];
    }
    this.onCalibrationChange();
  }
  connectedCount() { return this.devices.filter(d => d?.connected).length; }
  missing() { return this.devices.some(d => d && !d.connected); }
  // Explicitly switch a missing controller to keyboard, only from the paused menu.
  useKeyboard() {
    this.devices = this.devices.map(d => d?.connected ? d : null); this.previous = [null, null]; this.onChange();
  }
}
