import {COLORS,WEAPONS} from './balance.js';
// Each pad edits only its own row and loadout. There is no shared controller focus.
export function navigateLoadout(players,i,frame){
  const p=players[i];
  if(frame.back)return 'kits';
  if(frame.start)return 'ready';
  let changed=false;
  if(frame.menuY){p.row=(p.row+frame.menuY+6)%6;changed=true;}
  const face=frame.pressed.findIndex(Boolean);
  if(face>=0){if(p.row===5&&face===2)return 'ready';p.row=face+1;changed=true;}
  if(frame.menuX&&p.row===0){
    let next=p.colorIndex;do{next=(next+frame.menuX+COLORS.length)%COLORS.length;}while(next===players[1-i].colorIndex);
    p.colorIndex=next;p.color=COLORS[next].hex;p.ready=false;changed=true;
  }else if(frame.menuX&&p.row>=1&&p.row<=4){
    const slot=p.row-1;let wi=WEAPONS.findIndex(w=>w.id===p.loadout[slot]);
    do{wi=(wi+frame.menuX+WEAPONS.length)%WEAPONS.length;}while(p.loadout.includes(WEAPONS[wi].id));
    p.loadout[slot]=WEAPONS[wi].id;p.ready=false;changed=true;
  }
  return changed?'changed':null;
}
