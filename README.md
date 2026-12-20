# CHRONO//ABYSS: THE LOST WORLDS

A cinematic third-person browser action-adventure built with Three.js, WebGL, Web Audio and vanilla JavaScript. Explore nine connected lost worlds, record and replay time echoes, rewind mistakes, shift time, fight or avoid ancient machines, solve mechanisms, and choose what happens to two worlds destroyed by the same moment.

## Run it

```bash
npm install
npm run assets     # optional: re-downloads the CC0 assets (already included in assets/)
npm run build:character  # optional: rebuilds assets/characters/Explorer.glb from the sources (see ASSET-CREDITS.md)
npm run build:female     # optional: rebuilds assets/characters/ExplorerFemale.glb from assets-src/character/ (see ASSET-CREDITS.md)
npm run dev        # http://localhost:3000
npm run build      # production bundle in dist/
npm run preview    # serve the production build on port 3000
```

Requirements: a desktop browser with WebGL 2 and hardware acceleration. Use a mouse and keyboard. The game uses pointer lock for camera control: click the game view once to capture the mouse, and press `Esc` to pause and release it.

## Controls

| Action | Input |
| --- | --- |
| Move | `W A S D` or arrow keys |
| Rotate camera | Mouse (when captured); mouse wheel changes camera distance |
| Jump / ascend underwater | `Space` |
| Sprint / fast swim | `Shift` |
| Crouch / descend underwater | `Ctrl` |
| Dodge | `C` (remappable) |
| Interact / climb / read / use gateway | `E` (remappable) |
| Chrono Pulse | `F` (remappable) |
| Time Rewind | Hold `R` (remappable) |
| Record / replay time echo | Tap `T` to start recording, tap `T` again to store it, tap `T` a third time to send the echo. Hold `T` for ~0.7s to overwrite a stored echo. |
| Time Phase (present / past) | `Q` (remappable), where the world has a temporal anchor |
| Mission log / skills | `Tab` (remappable) |
| Inventory | `I` (remappable) |
| World map | `M` (remappable) |
| Pause / release mouse | `Esc` |
| Aether Device: primary / aim / charged | `LMB` / hold `RMB` (zooms in) / release `RMB` after the charge bar fills |
| Cinematic skip | `SKIP` button |
| Time Vision / Time Bridge / Time Trap | `V` / `B` / `G` |
| Field camera | `P` to open/close, mouse wheel to zoom, `Enter` or left click to capture |
| Jeep | `E` to enter/exit, `W`/`S` throttle and brake, `A`/`D` steer, `Shift` boost |

All remappable keys can be changed in **Settings → Controls** (main menu or pause menu). Mouse sensitivity, field of view, subtitles and four volume sliders are in **Settings**.

## What is in the game

- **Nine connected locations** opened in order by completing main objectives and walking through each region's gateway:
  1. Verdant Expanse — jungle camp, watchtower, three-dial Vine Seal, temple and gate.
  2. The Forgotten City — columned avenue, houses, four-part Sun Mechanism, caches and gate.
  3. Sandveil Desert — dune route, buried Sun Temple, four-position Sun Mirror, watchtower and gate.
  4. Hollow Mountains — crystal caverns, underground river crossing, crystal resonance puzzle and Deep Gate.
  5. Frostbound Peaks — snowfields, icy chasm, broken causeway, observatory armillary sphere and gate.
  6. The Temple of Time — great hall, Chrono Rings, Echo Seal that requires a recorded echo, and the underwater gateway.
  7. Coral Kingdom — sunlit seabed, coral court, Tide Mechanism and outpost.
  8. Abyssal Research Facility — flooded station rooms, generator restart, Security Cipher, Dr. Voss's recording and the trench elevator.
  9. The Drowned Kingdom — royal capital, Abyss Rings, the Prime Guardian boss, the Origin Key and the Origin Chamber.
- **Three endings**: Restoration, Sacrifice and the hidden Living Archive. The hidden option is available only when every Chrono Core piece (all seven fragments plus the Origin Key) and Dr. Voss's private recording have been collected. Ending text, statistics and unlocked endings are saved.
- **Chrono Core abilities**:
  - *Time Echo* — record yourself moving and interacting; replay the echo as a translucent clone that can flip mechanisms and activate an Echo Seal, linger at its final position, pull enemy attention, and trigger interactions you recorded.
  - *Time Rewind* — hold to roll the explorer, vitals, phase and mechanism states back through recent snapshots; costs Chrono energy.
  - *Chrono Pulse* — reveals nearby mechanisms and energy sources, and briefly stuns machines.
  - *Time Phase* — shifts worlds with a temporal anchor between present and past geometry (the frozen causeway in Frostbound Peaks).
  - *Aether Device* — rapid shots and a charged shot that stuns machines. Machines drop Ancient Alloy.
- **Stealth and AI**: sentinels, drones, temple guardians, underwater security units and the Prime Guardian use patrol, suspicion, search, chase and attack states. Sight range is affected by crouching, sprinting and the Shadow skill. Time echoes can distract machines. Walls and terrain block sight.
- **Survival**: health, stamina, oxygen and Chrono energy. Oxygen drains underwater away from air pockets or the surface. Cold and sandstorm regions have their own atmosphere and HUD status chips. Falling or drowning at zero health respawns the explorer at the region spawn with a time penalty; deaths are counted.
- **Progression**: eleven skills in six branches (Survival, Movement, Stealth, Combat, Time, Exploration) bought with skill points earned from objectives, missions and Chrono Core pieces. Each upgrade applies immediately (health, stamina, oxygen, movement, device damage, detection resistance, energy regeneration, pulse range, rewind history, record length, echo linger, climbing).
- **Inventory, journal, mission log and world map**: recovered items and equipment stats; all mission objectives for every region; nine lore entries (stele records, journals, terminal texts and recordings), including the one required for the hidden ending; an interactive map with current, frontier and locked regions and fast travel to unlocked regions.
- **Saves**: three manual slots plus an automatic save. Saves are validated on load and damaged or old-version slots are reported and ignored. Collected objects, fragments, missions, skills, lore, unlocked regions and endings persist. Autosave runs at objectives, gateways, region arrival and every ~35 seconds.
- **Graphics options**: Low / Medium / High / Ultra presets adjust internal render resolution, shadow map size, bloom, particle count and draw distance. Settings are stored separately from saves.
- **Audio**: fully procedural Web Audio ambience, music pads, biome creatures/weather, underwater filtering and all sound effects. No external audio files.

## Project layout

```
index.html                 UI shell (menu, HUD, panels, cinematics, endings)
style.css                  Cinematic UI styling and responsive rules
src/main.js                Boot, WebGL check, fatal error screen
src/game.js                Game loop, input, combat, interactions, travel, saves, endings
src/core/                  Asset loading, PBR material library, procedural textures, math helpers
src/data/                  Locations, missions, skills/items, lore
src/player/                Player controller (land/swim/climb), skeletal animation, explorer kit
src/camera/                Third-person camera, collision, pointer lock, shake
src/enemies/               Enemy factory and AI controller
src/effects/               Post-processing, particles, water/god rays, Chrono effects
src/systems/               Audio, time abilities, missions, saves
src/ui/ui.js               Menus, HUD, minimap, panels, cinematics, endings
src/worlds/                Shared builders, surface builders, underwater builders, world manager
shaders/                   Water, portal, chrono, distortion GLSL
assets/                    Downloaded character, Poly Haven textures/models, HDRIs
scripts/download-assets.py Reproducible asset downloader (Poly Haven + Quaternius character sources)
scripts/build-explorer.mjs Builds assets/characters/Explorer.glb from the Quaternius sources
```

Worlds are built procedurally in JavaScript from shared helpers in `src/worlds/common.js`, using the downloaded PBR textures, plant/rock models and HDRIs. Each region's collision uses heightfields, platform boxes and 2D blockers with height limits, not a full rigid-body physics engine.

## Verification notes

The project was developed and checked in a headless cloud browser running software WebGL, which renders at only a few frames per second. The checks that were actually run:

- Production build (`npm run build`) succeeds.
- Headless Chromium loaded all assets with no console errors, started the menu, ran the prologue and entered gameplay.
- Real pointer-lock capture and real mouse movement turned the camera; a real mouse click fired the Aether Device and damaged a sentinel.
- Movement, jump, sprinting-related controls, interaction prompts (`E`), all tested mechanisms, record → echo replay → Echo Seal, rewind, pulse, phase toggle, combat damage/defeat, gateways, all nine world loads, fast travel, pause, inventory/skills/missions/journal/map/settings/controls/credits/load panels, skill upgrade, manual save and load, boss defeat, final choice overlay, ending overlay, ending save and "Continue exploring" were exercised in the browser, with logic tests using accelerated game ticks for the long multi-region run.
- Because of the slow software renderer, the complete nine-region playthrough was not performed as a continuous human-paced run. It was verified as separate flows with state carried over and with accelerated ticks for dialogue/cinematic transitions. Visual checks are limited to the screenshots in `files/screenshots/`. See **Known limitations** below and `ASSET-CREDITS.md`.

## Known limitations

- **Character**: one rigged CC0 Quaternius explorer (`Explorer.glb`, 17 skeletal clips: idle, walk, jog, sprint, crouch idle/walk, jump start/loop/land, swim forward/idle, roll, hit, death, interact, climb loop and ledge vault). The field kit (jacket, sleeves, gloves, trousers, boots, hat, scarf, backpack, lamp and Chrono Core) is built from code meshes bound to the skeleton bones, so it moves with every clip. Walk, jog and sprint cross-fade with stride-phase matching and eased playback speed; states switch clips for crouching, jumping, landing, swimming, climbing and the dodge roll. There is no facial rig, no cloth physics, and the source packs contain no wall-climb loop: `Climb_Loop` is cut from the ledge-vault clip, so the body bobs slightly with each cycle. Time echoes reuse the same rig with a translucent additive material.
- **Environments**: buildings, temples, palaces, lab rooms, corals, fish, celestials, enemies and mechanisms are procedural code-built meshes with downloaded PBR textures, plant/rock models and HDRIs. They are not sculpted hero assets.
- **Audio**: all sound is synthesised in real time. There are no recorded voices, ambience or orchestral score.
- **Physics**: terrain heightfields, platforms and 2D colliders. No ragdolls, no destruction, no swimming through small gaps.
- **Animation blending**: animations use simple cross-fades; sharp direction changes and transitions are functional rather than AAA-quality.
- **Puzzle state persistence**: objectives, collected fragments, disabled objects and endings persist in saves; puzzle visual states reset to their starting arrangement after loading a save. Checkpoint logic re-opens the Drowned boss when the "Defeat the Prime Guardian" objective is active and re-powers the Abyssal Facility when power was restored. A mechanism puzzle that was already solved does not need to be solved again after loading.
- **Performance**: Ultra and High presets are intended for discrete or recent integrated GPUs. On software WebGL (as in the test environment) the game is very slow. Use Low or Medium on weak machines.
- **Test coverage**: the full game was not played end-to-end by a human, and not every skill level or every optional cache was tested individually. The hidden ending was checked by code path and conditions, not by collecting all eight pieces in a single unaccelerated playthrough.
- **Fonts** are loaded from Google Fonts at runtime; without internet the UI falls back to system fonts.

## Licence of the code and assets

The game code in this repository is original work created for this project. Third-party assets and their licences are listed in [ASSET-CREDITS.md](ASSET-CREDITS.md).


## Exploration expansion

The nine regions are now full adventure areas rather than a single puzzle room each.

- **More puzzles per region.** Every location has 6–8 puzzles: the original mechanism plus new ones built from a shared kit (`src/worlds/puzzles.js`): glyph monoliths, gear machines, Choir Stones (tone sequences), Burden Stones (pressure plates, some need a time echo to hold the second plate), Aether Conduit circuits, mirror beams, Echo Seals that open warded barriers, hidden passages with relic vaults, a crystal lift and climbable rock faces.
- **Mission structure.** Main objectives now mix required puzzles, traversal zones (bridge crossing, river, sealed wards) and the original final mechanism, fragment and gateway. Optional activities live in the exploration tracker (`src/data/exploration.js`, `src/systems/explorationSystem.js`): sub-region discovery, optional puzzles and hidden vaults, with rewards of skill points, Ancient Alloy, oxygen capacity and Chrono capacity.
- **Regions and living worlds.** Sub-regions are discovered on foot with a toast and map/tracker update. New ancient structures (`src/worlds/ruins.js`): arches, ruined walls, murals, tombs, villages, shrines, stone and fallen-log bridges, abandoned camps. Procedural wildlife (`src/worlds/wildlife.js`): birds, parrots, owls, bats, butterflies, fireflies, deer, monkeys, goats, foxes, rabbits, lizards, frogs, scarabs, turtles, rays, jellyfish.
- **Character selection and customization.** New expeditions start on a 3D character screen (`src/ui/characterCreator.js`). Choose male or female explorer (separate rigged models: `assets/characters/Explorer.glb` and `ExplorerFemale.glb`) and customize skin, face, hair, facial hair, eyes, eyebrows, jacket, pack, accessories, diving gear, Chrono device colour and more. The look is applied to the live player model, time-echo clones, and is saved with the expedition. Pause → **CHANGE APPEARANCE** edits the look without resetting story progress.
- **Tracker, map and journal.** The HUD shows area completion %, the Mission Log lists area completion, sub-regions and optional activities, the World Map shows per-region completion and discovered/undiscovered areas, and the Journal contains a Discovery Log.


## Expansion II — living worlds, abilities, base, research

- **Living world (`src/systems/worldClock.js`).** Each location has an 8-minute day/night cycle (sun direction, colour, strength, sky, fog, ambient light and exposure change through sunrise, day, sunset and night; clock is saved). Weather changes over time per biome: light rain, heavy rain, thunderstorms with lightning and thunder, fog, sandstorm, strong wind, snowfall, snowstorm and underwater currents. Weather changes fog, sky, sunlight and rain particles. Wind and currents push the explorer. Each lost world has a Star Dial that opens only at night (+2 Ancient Alloy, +1 skill point).
- **New Chrono abilities (`src/systems/chronoExtra.js`).** Time Vision (`V`, 10 Chrono) marks nearby mechanisms and secrets for 8 s. Time Bridge (`B`, 18 Chrono) forms a 9 m platform for 9 s. Time Trap (`G`, 14 Chrono) stuns enemies that enter it for 4 s. All have cooldowns and HUD chips. Time Echo (recording), Time Rewind and Time Phase already existed.
- **Expedition Base (`src/worlds/base.js`).** A 3D hub reachable from Pause → EXPEDITION BASE. Stations: appearance tent, workshop (opens after 2 worlds), mission planning, interactive world map table, artefact pedestals (show collected relics), research lab (opens with a Core fragment), journal archive, storage, vehicle bay, rest cot (restores vitals, sets morning) and Maya Chen for dialogue.
- **Jeep (`src/systems/vehicleSystem.js`).** At the base and in the Sandveil Desert. Enter with E, drive with W/S/A/D and Shift boost; simple slope, wheel, collision and crash physics; exit with E.
- **Dialogue and fourth ending (`src/systems/dialogueSystem.js`).** Maya Chen (Helix-7 botanist) has branching choices. Trust and promises (share, seal, rescue) are saved and give a fourth ending, THE SHARED LIGHT, when you promise to share the Core and earn trust 2.
- **Camera, research and photos (`src/systems/photoResearch.js`).** Press `P` for the field camera with zoom. Aim at wildlife, regions or mechanisms and press Enter/click to capture. Photos are saved in the Photo Archive panel with thumbnails. New subjects add entries to the Research Journal (Wildlife, Geological formations, Ancient architecture, Ancient technology, Artefacts, Expedition evidence) and give Ancient Alloy. Panels: RESEARCH, PHOTOS, AWARDS (achievements).
- **New Game+ and settings.** The ending screen has NEW GAME+ (keep unlocks): the story restarts with your look, skills, upgrades, research, photos, endings and achievements. Settings add difficulty (enemy damage ×0.65 / ×1 / ×1.35) and subtitle size.
