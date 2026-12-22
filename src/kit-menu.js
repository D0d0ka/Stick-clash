// A menu cursor belongs to one player; callers pass only that player's frame.
export function navigateKitMenu(dialog, frame, options, keyCount=40) {
  if(frame.back||frame.pressed[3])return dialog.mode==='home'?'kit-close':'kit-home';
  if(dialog.mode==='name'){
    const delta=(frame.menuY||0)*6+(frame.menuX||0);
    if(delta)dialog.index=(dialog.index+delta+keyCount)%keyCount;
    return frame.start||frame.pressed[2]?`kit-key-${dialog.index}`:null;
  }
  if(!options.length)return null;
  dialog.index=Math.min(dialog.index,options.length-1);
  if(frame.menuY){
    let tries=0;
    do{dialog.index=(dialog.index+frame.menuY+options.length)%options.length;}while(options[dialog.index].disabled&&++tries<options.length);
  }
  const selected=options[dialog.index];
  return (frame.start||frame.pressed[2])&&!selected.disabled?selected.action:null;
}
