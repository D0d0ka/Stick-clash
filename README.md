# Stick Clash

A complete, dependency-free, local two-player stick-fighting game. All game text is in English. Includes simultaneous loadout selection, nine tools, a platform arena, health and weapon HUDs, pause, disconnect recovery, victory, and rematches.

## Run

Requires Node.js 22 or newer. No installation step is needed.

```sh
npm run dev
```

Open **http://localhost:5173**. Keep the terminal running. `PORT=8080 npm start` changes the port. The game uses local files only and works without internet access.

## Controllers

Connect two USB gamepads and press a button on each to make them visible to the browser. The first detected controller belongs to Player One and the second to Player Two. Xbox and PlayStation controllers use the browser's standard Gamepad API mapping. Controller names determine which face-button symbols appear. The first connected controller exclusively owns its player; the other pad cannot control that fighter.

- **Movement:** tilt either analog stick, or use the D-pad. Left/right moves and sets facing; up jumps. Release up before jumping again. Stick clicks are not used.
- **Weapons:** Y / Triangle, X / Square, A / Cross, B / Circle use slots 1–4.
- **Loadout menus:** up/down selects the color row, four weapon rows, or Ready. Left/right changes the focused color or weapon, automatically skipping unavailable choices. Face buttons select their corresponding weapon row. Start / Options toggles ready. A / Cross confirms on the Ready row. Both players can edit simultaneously. View / Share opens the instructions.
- **Pause / result menus:** either player can select with up/down and confirm with A / Cross or Start / Options. B / Circle returns from pause or closes help. Help and sound controls are also available in the pause menu.
- **Victory input protection:** result options unlock after at least 1.5 seconds and 0.35 seconds with both players' buttons released and sticks centered. Inputs during this wait are discarded; use a fresh press to choose the next round. Mouse options follow the same lock.
- **Disconnects:** the match freezes. Reconnect and explicitly resume, or use the pause menu's keyboard fallback. The other pad keeps its player assignment. Browser focus loss also pauses play.

The game needs a browser and operating system that expose both controllers through the standard Gamepad API. No drivers or controller packages are bundled.

## Keyboard fallback

Available for each player until a controller owns that player. Mouse input also works throughout setup and menus.

| Action | Player One | Player Two |
| --- | --- | --- |
| Move / jump | A / D / W | Left / Right / Up |
| Menu up / down | W / S | Up / Down |
| Slots Y / X / A / B | 1 / 2 / 3 / 4 | I / J / K / L |
| Ready / menu confirm | Enter | Right Shift |
| Pause / resume | Esc | Esc |

## Tools

| Tool | Behavior |
| --- | --- |
| Sword | Quick short-range attack; hold to repeat after cooldown. |
| Shield | Hold to block hits from either side. Five blocks before a six-second full recovery. |
| Axe | Slow heavy melee; immediately breaks an active shield. The shield absorbs the breaking hit. |
| Spear | Horizontal burst through the opponent; one damage application per dash. |
| Mace | Press in the air to plunge. Fall distance increases damage. A successful damaging hit bounces the attacker; a miss or block does not. Press again after the bounce to chain attacks. |
| Wind Charge | Launch upward; 4.5-second cooldown. |
| Bow | Hold to charge, release to fire. Charge increases arrow damage and range up to a cap. Using another tool cancels the charge without firing. |
| Crossbow | Press once to load. Using another tool cancels loading and resets progress. After loading, it stays ready until the next press fires. Then load again. |
| Trident | Hold to charge, release to throw. Using another tool cancels the charge without throwing. It stays in the arena and falls to a reachable surface. Only the owner can reclaim it by touching it. |

## Tuning and source

**`src/balance.js` is the single place for all balance values:** HP, movement, gravity, jump strength, damage, ranges, charge times, cooldowns, shield capacity, and platform positions. Distances use a 1440 × 720 world; times use seconds.

- `src/engine.js`: DOM-independent combat simulation, swept projectile collision, physics, and weapon state.
- `src/input.js`: separate controller ownership, keyboard fallback, input edges, analog deadzones, and menu repeat.
- `src/renderer.js`: Canvas 2D arena, stick figures, weapon animations, and effects.
- `src/main.js`: setup, game loop, menus, HUD, audio, pause, and match flow.
- `src/icons.js` / `src/style.css`: local SVG icons and responsive interface.
- `server.js`: small local static server, no runtime dependencies.

## Verify

```sh
npm test
npm run check
```

The tests exercise the nine tools, shield behavior, jump landing, direction changes, victory, projectile collision, controller isolation, simulated Xbox / PlayStation input, menu navigation, disconnect/reconnect, and quick keyboard taps. Browser testing covers setup → combat → victory → rematch → pause → loadout selection. Physical USB hardware must be verified on the target computer; automated controller tests use Gamepad API fixtures.

## Controller setup and larger view

Native PS3 and DualShock layouts are handled separately from browser-standard mapping. If your driver uses another order, connect the controller and click **Configure controller** beneath that player's loadout (also available in the pause menu). Follow the eighteen prompts for Triangle/Y, Square/X, Cross/A, Circle/B, Options/Start, Share/View, all four directions on each stick, and all four D-pad directions. Release each control between prompts. Setup opens automatically for unconfigured controllers. Obsolete guessed profiles are discarded. The measured mapping is saved locally per controller ID. Both analog axes and stick directions exposed as digital buttons are supported. If the driver sends the same event for a stick and a face button, setup reports this conflict; enable Analog mode on the controller or disable external remapping. Calibration consumes inputs so it cannot attack or ready a player.

The fighting view now uses the full available page width with a compact HUD and a larger height allowance. Use **Fullscreen** in the game header for the largest browser-supported view.

## One tool at a time

Holding Shield or performing an attack occupies the fighter's hands. Other tools cannot activate until that action ends. Crossbow loading and Bow or Trident charging can be interrupted: activating another available tool cancels loading or charging, resets its progress, and starts the new action immediately. Cancelled Bow and Trident charges do not fire, even if released at the same time as switching tools. Release Shield before pressing another tool. Blocked presses are not queued: press the new tool again after the current action. A loaded crossbow and a weapon's cooldown do not occupy the hands; completed Wind Charge can still be followed by Mace. Simultaneous new presses use slot order Y, X, A, B.

The **Spear during other actions** setting is available below the lobby loadouts and in the controller-accessible pause menu. It defaults to off and is saved in this browser. When enabled, both players can dash with Spear while continuing another attack, guard, load, charge, or mace plunge; Spear still respects its cooldown and deals damage only once per dash. Changing it while paused applies to the current match and future rounds.

## Weapon indicators and theme

Weapon cards show text and color together: **UNLOADED**, **LOADING** with percentage and time remaining, **LOADED** with a green badge, **CHARGING**, **FULL CHARGE**, **COOLDOWN**, **GUARDING**, and **THROWN**. Thick progress bars show charge, recovery, or remaining shield blocks. A busy-hands message explains when another tool prevents activation. A fully charged bow/trident still needs the button released; a loaded crossbow waits for a new press.

Use **Dark theme / Light theme** in the header or **Theme** in the controller-accessible pause menu. The preference is saved locally. Dark mode also changes the arena to a night skyline.

## Saved kits and combat adjustments

**Saved kits** under either fighter opens six shared save slots. Use the mouse or View / Share on that player's controller; directions select, A / Cross / Start confirms, and B / Circle goes back. Save includes all four weapons and the fighter color. Saving an occupied slot replaces it. Loading marks the fighter unready and keeps their current color if the saved color belongs to the opponent. Kits stay in this browser's local storage between visits.

Sword and Axe now push unshielded targets away, with stronger knockback on Axe. Knockback has separate velocity and drag so ordinary movement does not immediately cancel it. A falling Mace instantly shatters an active shield; the shield absorbs that hit, and a blocked hit does not bounce the attacker. Bow reaches full charge in 1.25 seconds (previously 1.35). All tuning remains in `src/balance.js`.

## Named kits and independent selection

Saved kits can now be named when saving, renamed later, and deleted after confirmation. Names are limited to 32 characters. Use a keyboard or the controller-operated on-screen keyboard. Older unnamed kits remain usable.

Each player has an independent slot cursor, weapon preview, and left/right weapon selection on their own fighter card. Both controllers can customize simultaneously; controller input never changes the shared mouse editor's focus. Directions choose rows/change weapons, face buttons select a slot, and Start readies only that player.

**How to play → Live controller input** displays the controller IDs, button signals, and axes reported by the browser. The setup wizard also displays these values. Value-only button signals are accepted even if the driver does not set the Gamepad API `pressed` flag. If X mode produces no signals, use the working D mode; the game cannot repair an OS/driver connection that delivers no input.

## Simultaneous kit menus

Each fighter now has a separate kit panel inside their own player card. Both players can open **Saved kits / View / Share**, browse, load, save, rename, or close their panels independently. One player can also keep editing weapons while the other browses kits. Controller input and name-entry drafts belong only to the owning player; loading a kit never closes the opponent's panel. Shared save slots remain available to both players, and loading the same kit still preserves distinct fighter colors. Opening a kit menu marks only its owner unready.

## Stick drift handling

Small residual stick input is suppressed for movement and menu navigation, preserving the last intentional facing direction. Calibrated axis travel has a minimum scale so an early setup sample cannot amplify drift. Browser-standard stick axes use their known zero center; setup keeps a single neutral reference instead of replacing it after each partial return. Tune `BALANCE.input.deadzone` and `minimumMove` in `src/balance.js`. D-pad directions remain immediate.
