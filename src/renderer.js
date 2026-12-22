import { BALANCE as B, PLATFORMS } from './balance.js';
const TAU = Math.PI * 2;
function line(c, points, color, width = 4) {
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
}
function circle(c, x, y, r, color, stroke = false, width = 3) { c.beginPath(); c.arc(x, y, r, 0, TAU); c[stroke ? 'strokeStyle' : 'fillStyle'] = color; c.lineWidth = width; stroke ? c.stroke() : c.fill(); }
function polygon(c, points, color) { c.fillStyle = color; c.beginPath(); points.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y)); c.closePath(); c.fill(); }
export function drawWeapon(c, id, x, y, size, color, angle = 0) {
  c.save(); c.translate(x, y); c.rotate(angle); c.scale(size / 48, size / 48);
  const ink = '#292d36';
  if (id === 'sword') {
    polygon(c, [[-7,1],[25,-30],[31,-38],[30,-28],[0,9]], '#f6f3df');
    line(c, [[-7,1],[25,-30],[31,-38],[30,-28],[0,9]], ink, 2.5);
    line(c, [[-11,0],[3,12]], color, 5); line(c, [[-5,8],[-15,18]], ink, 5);
  } else if (id === 'shield') {
    polygon(c, [[-17,-26],[17,-26],[18,-3],[0,14],[-18,-3]], color);
    line(c, [[-17,-26],[17,-26],[18,-3],[0,14],[-18,-3],[-17,-26]], '#f9f4dc', 3);
    line(c, [[0,-19],[0,3]], '#f9f4dc', 2);
  } else if (id === 'axe' || id === 'mace') {
    line(c, [[-13,19],[15,-24]], '#9b7450', 6);
    if (id === 'axe') { polygon(c, [[7,-30],[24,-38],[36,-22],[26,-7],[13,-16]], color); line(c, [[24,-38],[36,-22],[26,-7]], '#faf2dc', 4); }
    else { polygon(c, [[8,-38],[25,-41],[39,-27],[35,-10],[18,-6],[5,-20]], color); line(c, [[11,-31],[29,-14]], '#fff4d8', 3); }
  } else if (id === 'spear' || id === 'trident') {
    line(c, [[-26,15],[24,-14]], '#b78c58', 5);
    if (id === 'spear') polygon(c, [[19,-20],[41,-25],[28,-7]], '#faf4dc');
    else { line(c, [[17,-27],[16,-17],[29,-6],[39,-8],[44,-20]], color, 4); line(c, [[24,-14],[40,-31]], color, 4); }
  } else if (id === 'bow') {
    c.strokeStyle = '#d1a462'; c.lineWidth = 5; c.beginPath(); c.arc(-7, -9, 29, -1.25, 1.25); c.stroke();
    line(c, [[2,-37],[-8,-9],[2,19]], '#f7f3e8', 1.8); line(c, [[-12,-9],[35,-9]], color, 3);
    polygon(c, [[33,-15],[43,-9],[33,-3]], '#f6f3df');
  } else if (id === 'crossbow') {
    line(c, [[-19,9],[26,-17]], '#a78056', 8); line(c, [[-2,-30],[22,-15],[29,7]], color, 5); line(c, [[-2,-30],[3,-5],[29,7]], '#f8eed5', 2);
  } else if (id === 'wind') {
    for (let i = 0; i < 3; i++) { c.strokeStyle = color; c.lineWidth = 3; c.beginPath(); c.arc(0, -8, 11+i*7, i, 4+i); c.stroke(); }
  }
  c.restore();
}
export function drawFighter(c, p, time, scale = 1) {
  c.save(); c.translate(p.x, p.y); c.scale(scale, scale);
  const moving = Math.abs(p.vx || 0) > 20, air = !p.grounded;
  const stride = moving && !air ? Math.sin(time * 13) * 17 : 0;
  const bob = moving && !air ? Math.abs(Math.sin(time * 13)) * 3 : Math.sin(time * 2) * 1.1;
  const color = p.flash > 0 ? '#fff' : p.color;
  c.translate(0, -bob);
  circle(c, 0, -61, 10, color, true, 5);
  line(c, [[0,-49],[0,-25]], color, 5.5);
  const f = p.facing || 1;
  line(c, [[0,-25],[-11-stride,-11],[-16-stride,air ? -10 : -1]], color, 5);
  line(c, [[0,-25],[10+stride,-13],[17+stride,air ? -6 : -1]], color, 5);
  if (p.mace) {
    line(c, [[0,-45],[f*17,-28],[f*22,-12]], color, 5);
    drawWeapon(c, 'mace', f*26, -6, 43, color, f > 0 ? 1.05 : -1.4);
  } else if (p.attack || p.charging) {
    const id = p.charging || p.attack.id;
    const swing = p.attack ? 1 - p.attack.time / p.attack.total : 0.4;
    line(c, [[0,-43],[f*15,-40],[f*30,-39]], color, 5);
    c.save(); c.scale(f, 1);
    drawWeapon(c, id, 34, -35, 44, color, ['sword','axe'].includes(id) ? -0.5+swing*2 : id === 'spear' ? 0.5 : 0);
    if (['sword','axe'].includes(id)) {
      c.globalAlpha = 0.35; c.strokeStyle = '#fff4dc'; c.lineWidth = 8; c.beginPath(); c.arc(12,-38,55,-1.2+swing,0.6+swing); c.stroke();
    }
    c.restore();
  } else {
    line(c, [[0,-44],[f*12,-34],[f*20,-42]], color, 5);
    line(c, [[0,-44],[-f*12,-32],[-f*16,-24]], color, 5);
    c.save(); c.scale(f,1); drawWeapon(c, p.loadout?.[0] || 'sword', 24, -39, 29, color, -0.35); c.restore();
  }
  if (p.guarding) {
    c.globalAlpha = 0.85; drawWeapon(c,'shield',f*34,-25,54,color);
    c.strokeStyle = '#a8eddd'; c.lineWidth = 3; c.beginPath(); c.ellipse(0,-34,44,45,0,0,TAU); c.stroke(); c.globalAlpha = 1;
  }
  if (p.charging) {
    const power = p.charge / B[p.charging].maxCharge;
    c.fillStyle = '#202736'; c.fillRect(-29,-98,58,6); c.fillStyle = power >= 0.99 ? '#edc44c' : p.color; c.fillRect(-28,-97,56*power,4);
  }
  if (p.dash > 0) { for (let i=0;i<3;i++) line(c,[[-f*(35+i*12),-30+i*12],[-f*(65+i*12),-30+i*12]],color,2); }
  c.restore();
}
export function drawScene(c, time = 0) {
  const W=B.world.width, H=B.world.height;
  const dark=document.documentElement.dataset.theme==='dark';
  c.fillStyle = (dark?'#131e30':'#e6e8df'); c.fillRect(0,0,W,H);
  // A quiet late-afternoon skyline keeps fast-moving silhouettes readable.
  circle(c, 1095, 147, 84, (dark?'#d5e6d9':'#efcd79'));
  c.fillStyle='#d3d9ce';
  polygon(c,[[0,351],[171,210],[352,369],[580,197],[794,351],[1016,226],[1270,382],[1440,273],[1440,H],[0,H]],(dark?'#1c2b40':'#d5dacf'));
  polygon(c,[[0,414],[226,324],[440,436],[670,284],[891,421],[1103,328],[1440,430],[1440,H],[0,H]],(dark?'#23364a':'#c8d0c3'));
  const buildings = [[0,444,82],[78,392,75],[151,419,98],[248,367,67],[315,427,112],[430,411,75],[508,381,67],[580,432,120],[704,402,90],[797,449,72],[870,382,82],[950,418,103],[1057,398,78],[1138,441,110],[1249,390,67],[1320,419,120]];
  for (const [x,y,w] of buildings) {
    c.fillStyle=(dark?'#2a4050':'#b8c2b5'); c.fillRect(x,y,w,620-y);
    c.fillStyle=(dark?'#49645b':'#cbd3c5');
    for (let wy=y+18;wy<600;wy+=28) for(let wx=x+12;wx<x+w-8;wx+=21) c.fillRect(wx,wy,5,9);
  }
  // Rooftop aerials and distant birds.
  line(c,[[274,367],[274,325],[260,333],[288,333]],(dark?'#526b72':'#a8b4a8'),2);
  for(let i=0;i<4;i++){const x=340+i*57+Math.sin(time*0.2+i)*13,y=105+i%2*22;line(c,[[x-5,y],[x,y+3],[x+5,y]],(dark?'#748e9a':'#a3ada4'),1.8);}
  c.font='900 91px Arial'; c.textAlign='center'; c.fillStyle=(dark?'rgba(170,200,215,.06)':'rgba(78,93,76,.06)'); c.fillText('THE ROOFTOPS',720,268);
  for(const p of PLATFORMS) {
    c.fillStyle=(dark?'#111b29':'#303945'); c.fillRect(p.x,p.y,p.w,p.floor?100:18);
    c.fillStyle=(dark?'#a7c7bc':'#edf0df'); c.fillRect(p.x,p.y,p.w,3);
    c.fillStyle=p.floor?(dark?'#52796d':'#707f6c'):(dark?'#d18a58':'#d18a58'); c.fillRect(p.x,p.y+4,p.w,3);
    if(!p.floor){
      c.fillStyle=(dark?'#2c4951':'#7d8d79'); c.fillRect(p.x+15,p.y+18,11,620-p.y-18); c.fillRect(p.x+p.w-26,p.y+18,11,620-p.y-18);
      line(c,[[p.x+20,p.y+24],[p.x+p.w-20,p.y+102]],(dark?'#385964':'#9aa994'),5);
    }
  }
  c.fillStyle=(dark?'#233346':'#414b56'); for(let x=0;x<W;x+=75)c.fillRect(x+8,655,44,3);
  // Tiny rooftop props, outside the fighting lanes.
  c.fillStyle=(dark?'#325450':'#697963'); c.fillRect(14,590,25,30); c.fillRect(1402,590,25,30);
  line(c,[[25,590],[21,574],[30,578],[36,565]],(dark?'#527969':'#748c6b'),4);
  line(c,[[1413,590],[1405,572],[1416,578],[1421,564]],(dark?'#527969':'#748c6b'),4);
}
export function render(canvas, match, time, previewConfigs = null) {
  const c=canvas.getContext('2d');
  const dpr=Math.min(window.devicePixelRatio || 1,2), rect=canvas.getBoundingClientRect();
  const w=Math.round(rect.width*dpr), h=Math.round(rect.height*dpr);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  c.setTransform(w/B.world.width,0,0,h/B.world.height,0,0);
  drawScene(c,time);
  const fighters=match?.fighters || previewConfigs?.map((p,i)=>({...p,x:i?1040:400,y:620,vx:0,grounded:true,facing:i?-1:1,flash:0}));
  if(fighters) {
    for(const p of fighters) {c.save();c.globalAlpha=.13; c.fillStyle='#263426'; c.beginPath();c.ellipse(p.x, Math.min(620, p.grounded?p.y:620)+3,24,5,0,0,TAU);c.fill();c.restore();}
    for(const p of fighters)drawFighter(c,p,time);
  }
  if(!match) return;
  for(const s of match.projectiles){
    const color=match.fighters[s.owner].color;
    if(s.state==='dropped') {circle(c,s.x,s.y+5,18+Math.sin(time*4)*3,color,true,1.5); c.save();c.globalAlpha=.2;circle(c,s.x,s.y,27,color);c.restore();}
    if(s.kind==='trident')drawWeapon(c,'trident',s.x,s.y,34,color,s.rotation+.55);
    else {c.save();c.translate(s.x,s.y);c.rotate(s.rotation);line(c,[[-22,0],[11,0]],'#3a413a',2.5);polygon(c,[[10,-4],[20,0],[10,4]],'#fff9e4');line(c,[[-19,-4],[-14,0],[-19,4]],color,2);c.restore();}
    if(s.state==='dropped'){c.fillStyle=document.documentElement.dataset.theme==='dark'?'#eef3e7':'#303945';c.font='bold 11px Arial';c.textAlign='center';c.fillText(`P${s.owner+1} · PICK UP`,s.x,s.y-33);}
  }
  for(const e of match.effects){
    const t=1-e.life/e.maxLife;c.save();c.globalAlpha=1-t;
    if(e.kind==='text'){c.font=`bold ${e.label.startsWith('−')?24:13}px Arial`;c.textAlign='center';c.fillStyle=e.color;c.strokeStyle='#303945';c.lineWidth=3;c.strokeText(e.label,e.x,e.y-t*37);c.fillText(e.label,e.x,e.y-t*37);}
    else if(e.kind==='wind'){for(let i=0;i<3;i++){c.strokeStyle=e.color;c.lineWidth=4-i;c.beginPath();c.ellipse(e.x,e.y-t*80-i*12,18+t*65,7+t*14,0,0,TAU);c.stroke();}}
    else {const count=e.kind==='break'?12:7; for(let i=0;i<count;i++){const a=i/count*TAU+e.seed;const d=9+t*(e.kind==='break'?85:45);line(c,[[e.x+Math.cos(a)*d,e.y+Math.sin(a)*d],[e.x+Math.cos(a)*(d+9),e.y+Math.sin(a)*(d+9)]],e.color,e.kind==='block'?3:4);}}
    c.restore();
  }
}
export function portrait(canvas, color, facing = 1, weapon='sword') {
  if(!canvas)return;
  const c=canvas.getContext('2d');canvas.width=220;canvas.height=170;c.clearRect(0,0,220,170);
  c.save();c.translate(110,145);c.scale(1.65,1.65);drawFighter(c,{x:0,y:0,color,facing,grounded:true,loadout:[weapon]},0);c.restore();
}
