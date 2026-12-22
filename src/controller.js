// Browser-standard and native PlayStation layouts. Calibration overrides by device ID.
export function controllerProfile(pad, ps) {
  const standard = { face:[3,2,0,1], start:9, back:8, dpad:[12,13,14,15], sticks:[[0,1],[2,3]] };
  if (pad.mapping === 'standard' || !ps) return standard;
  if (/ps3|playstation.?3|0268/i.test(pad.id)) return { face:[12,15,14,13], start:3, back:0, dpad:[4,6,7,5], sticks:[[0,1],[2,3]] };
  return { face:[3,0,1,2], start:9, back:8, dpad:[], hat:9, sticks:[[0,1],[2,5]] };
}
// Only measured profiles are reused. Earlier guessed face rotations are obsolete.
export function loadProfile(pad, ps) {
  try {
    const saved=JSON.parse(localStorage.getItem('stickclash.controller.'+pad.id));
    if(saved?.version===3 && saved.face?.length===4 && saved.directions?.length===12)return saved;
  } catch {}
  return controllerProfile(pad,ps);
}
export const CALIBRATION_STEPS = [
  'Press Triangle / Y', 'Press Square / X', 'Press Cross / A', 'Press Circle / B',
  'Press Options / Start', 'Press Share / View',
  ...['LEFT stick','RIGHT stick'].flatMap(s=>['RIGHT','LEFT','UP','DOWN'].map(d=>`Tilt the ${s} ${d}`)),
  ...['UP','DOWN','LEFT','RIGHT'].map(d=>`Press D-pad ${d}`),
];
export function directionValue(pad, binding) {
  if(!binding)return 0;
  if(binding.type==='button')return pad?.buttons[binding.index]?.pressed||(pad?.buttons[binding.index]?.value||0)>.5?1:0;
  const value=pad?.axes[binding.index] ?? binding.center;
  if(binding.exact)return Math.abs(value-binding.target)<.08?1:0;
  // Standard sticks have a known neutral point. A slightly off-center sample
  // during setup must not become a permanent movement command.
  const standardStick=pad?.mapping==='standard' && binding.index>=0 && binding.index<4;
  const center=standardStick?0:binding.center;
  const travel=binding.target-center;
  if(!Number.isFinite(travel)||Math.abs(travel)<.001)return 0;
  // Setup can detect a direction before the stick reaches its stop. Do not
  // amplify a small early sample (and ordinary drift) to full-scale input.
  const range=Math.max(.85,Math.abs(travel));
  return Math.max(0,Math.min(1,(value-center)*Math.sign(travel)/range));
}
