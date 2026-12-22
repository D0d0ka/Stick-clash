import { WEAPONS, COLORS } from './balance.js';
const KEY='stickclash.kits.v1';
export const KIT_SLOTS=6;
export function validKit(kit){return !!kit&&Array.isArray(kit.loadout)&&kit.loadout.length===4&&new Set(kit.loadout).size===4&&kit.loadout.every(id=>WEAPONS.some(w=>w.id===id))&&Number.isInteger(kit.colorIndex)&&!!COLORS[kit.colorIndex];}
export function readKits(storage=localStorage){
  try {const saved=JSON.parse(storage.getItem(KEY));return Array.from({length:KIT_SLOTS},(_,i)=>validKit(saved?.[i])?saved[i]:null);}catch{return Array(KIT_SLOTS).fill(null);}
}
export function saveKit(slot,player,storage=localStorage,name){
  if(!Number.isInteger(slot)||slot<0||slot>=KIT_SLOTS||!validKit(player))throw new Error('Invalid kit');
  const kits=readKits(storage);kits[slot]={name:cleanName(name ?? kits[slot]?.name ?? `Kit ${slot+1}`),loadout:[...player.loadout],colorIndex:player.colorIndex};storage.setItem(KEY,JSON.stringify(kits));return kits;
}
export function applyKit(player,opponent,kit){
  if(!validKit(kit))return false;
  player.loadout=[...kit.loadout];player.colorIndex=kit.colorIndex===opponent.colorIndex?player.colorIndex:kit.colorIndex;
  player.color=COLORS[player.colorIndex].hex;player.ready=false;return true;
}

export function cleanName(name){return String(name??'').trim().slice(0,32)||'Untitled kit';}
export function renameKit(slot,name,storage=localStorage){if(!Number.isInteger(slot)||slot<0||slot>=KIT_SLOTS)throw new Error('Invalid slot');const kits=readKits(storage);if(!kits[slot])throw new Error('Empty kit');kits[slot].name=cleanName(name);storage.setItem(KEY,JSON.stringify(kits));}
export function deleteKit(slot,storage=localStorage){if(!Number.isInteger(slot)||slot<0||slot>=KIT_SLOTS)throw new Error('Invalid slot');const kits=readKits(storage);kits[slot]=null;storage.setItem(KEY,JSON.stringify(kits));}
