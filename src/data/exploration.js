// Sub-regions and optional exploration tasks for each lost world.
// Regions are discovered by walking into them; tasks complete from exploration events.
export const EXPLORATION = {
  verdant: {
    regions: [
      { id: 'camp', name: 'Helix-7 Camp', desc: 'The abandoned expedition camp, still warm.', x: -6, z: 22, r: 12 },
      { id: 'river', name: 'Jade River', desc: 'A wide jungle river crossed by an old stone bridge.', x: 27, z: 26, r: 12 },
      { id: 'falls', name: 'Veil Falls', desc: 'A waterfall hides a cave in the cliff behind it.', x: 31, z: 9, r: 11 },
      { id: 'village', name: 'Overgrown Village', desc: 'Huts of a people who lived beneath the great trees.', x: -34, z: 24, r: 12 },
      { id: 'temple', name: 'Verdant Temple', desc: 'The temple where the survey team descended.', x: 0, z: -42, r: 14 },
    ],
    tasks: [
      { id: 'v_river', kind: 'region', title: 'Scout the Jade River', desc: 'Cross the river bridge and chart the far bank.', event: 'region:river', reward: { alloy: 2 } },
      { id: 'v_falls', kind: 'region', title: 'Find the cave behind the falls', desc: 'Look behind Veil Falls for a hidden opening.', event: 'region:falls', reward: { skill: 1 } },
      { id: 'v_village', kind: 'region', title: 'Chart the overgrown village', desc: 'Explore the abandoned huts in the west of the jungle.', event: 'region:village', reward: { upgrade: 'oxygen', amount: 10 } },
      { id: 'v_mono', kind: 'puzzle', title: 'Glyphs of the Grove', desc: 'Match the three glyph monoliths east of the trail.', event: 'solve_monolith_verdant', reward: { alloy: 2 } },
      { id: 'v_vault', kind: 'vault', title: 'The root-bound vault', desc: 'Open the cracked wall near the falls.', event: 'vault_verdant', reward: { upgrade: 'chrono', amount: 10 } },
    ],
  },
  city: {
    regions: [
      { id: 'plaza', name: 'South Plaza', desc: 'The gate plaza of the Forgotten City.', x: 0, z: 33, r: 12 },
      { id: 'central', name: 'Central District', desc: 'Houses, arcades and the Sun Mechanism.', x: 0, z: 2, r: 16 },
      { id: 'east', name: 'East Quarter', desc: 'Collapsed houses around an old mirror court.', x: 28, z: 6, r: 13 },
      { id: 'west', name: 'West Quarter', desc: 'Silent houses and a sealed workshop.', x: -28, z: 6, r: 13 },
      { id: 'temple', name: 'Temple District', desc: 'The bridge gate to the city temple.', x: 0, z: -40, r: 14 },
    ],
    tasks: [
      { id: 'c_east', kind: 'region', title: 'Chart the East Quarter', desc: 'Walk the side streets east of the avenue.', event: 'region:east', reward: { alloy: 2 } },
      { id: 'c_west', kind: 'region', title: 'Chart the West Quarter', desc: 'Walk the side streets west of the avenue.', event: 'region:west', reward: { upgrade: 'chrono', amount: 10 } },
      { id: 'c_mirror', kind: 'puzzle', title: 'Light of the East Court', desc: 'Align the mirrors in the east quarter.', event: 'solve_mirror_city', reward: { skill: 1 } },
      { id: 'c_vault', kind: 'vault', title: 'The mason’s sealed room', desc: 'Find the hidden room behind the cracked wall in the west quarter.', event: 'vault_city', reward: { alloy: 3 } },
    ],
  },
  desert: {
    regions: [
      { id: 'dunes', name: 'Outer Dunes', desc: 'The open sand sea at the edge of the desert.', x: 0, z: 49, r: 12 },
      { id: 'shrine', name: 'Caravan Shrine', desc: 'An open shrine where the last caravan rested.', x: -25, z: 6, r: 12 },
      { id: 'ruins', name: 'Buried Ruins', desc: 'Walls and tombs uncovered by the storm.', x: 26, z: -18, r: 14 },
      { id: 'tombs', name: 'Sunken Tombs', desc: 'Burial chambers half swallowed by sand.', x: -24, z: -22, r: 13 },
      { id: 'temple', name: 'Sun Temple', desc: 'The buried temple with the Sun Mirror.', x: 0, z: -42, r: 14 },
    ],
    tasks: [
      { id: 'd_ruins', kind: 'region', title: 'Chart the buried ruins', desc: 'Explore the ruins east of the Sun Mirror.', event: 'region:ruins', reward: { alloy: 2 } },
      { id: 'd_tombs', kind: 'region', title: 'Enter the sunken tombs', desc: 'Find the tomb chambers west of the avenue.', event: 'region:tombs', reward: { upgrade: 'oxygen', amount: 10 } },
      { id: 'd_gear', kind: 'puzzle', title: 'Gearworks of the sand', desc: 'Repair the gear machine in the western dunes.', event: 'solve_gear_desert', reward: { skill: 1 } },
      { id: 'd_vault', kind: 'vault', title: 'The buried treasury', desc: 'Open the cracked wall in the north-east ruins.', event: 'vault_desert', reward: { upgrade: 'chrono', amount: 10 } },
    ],
  },
  hollow: {
    regions: [
      { id: 'mouth', name: 'Mountain Mouth', desc: 'The cave entrance from the high pass.', x: 0, z: 46, r: 12 },
      { id: 'river', name: 'Underground River', desc: 'Dark water that cuts the cavern in two.', x: 0, z: -2, r: 10 },
      { id: 'lift', name: 'Miner’s Lift', desc: 'An ancient crystal lift and the ledge above it.', x: -26, z: -10, r: 12 },
      { id: 'gallery', name: 'Crystal Gallery', desc: 'A cathedral of glowing crystal light.', x: 26, z: -20, r: 12 },
      { id: 'sanctuary', name: 'Mountain Sanctuary', desc: 'The sanctuary at the back of the cavern.', x: 0, z: -42, r: 13 },
    ],
    tasks: [
      { id: 'h_lift', kind: 'region', title: 'Ride the miner’s lift', desc: 'Find the crystal lift in the western cavern.', event: 'region:lift', reward: { alloy: 2 } },
      { id: 'h_gallery', kind: 'region', title: 'Chart the crystal gallery', desc: 'Explore the crystal-lit cavern east of the sanctuary.', event: 'region:gallery', reward: { upgrade: 'chrono', amount: 10 } },
      { id: 'h_gear', kind: 'puzzle', title: 'The old mining gears', desc: 'Repair the mining machinery in the eastern cavern.', event: 'solve_gear_hollow', reward: { skill: 1 } },
      { id: 'h_vault', kind: 'vault', title: 'The foreman’s vault', desc: 'Open the cracked wall deep in the western cave.', event: 'vault_hollow', reward: { upgrade: 'oxygen', amount: 10 } },
    ],
  },
  frost: {
    regions: [
      { id: 'lake', name: 'Frozen Lake', desc: 'A black mirror of ice below the peaks.', x: 25, z: 25, r: 11 },
      { id: 'village', name: 'Frozen Village', desc: 'A snow-buried village of the first observers.', x: -28, z: 8, r: 13 },
      { id: 'ridge', name: 'West Ridge', desc: 'A wind-scoured ridge above the trail.', x: -18, z: 42, r: 12 },
      { id: 'ruins', name: 'Frozen Ruins', desc: 'Tall walls swallowed by glacier ice.', x: 26, z: -28, r: 13 },
      { id: 'summit', name: 'Summit Observatory', desc: 'The observatory pointed at a vanished sky.', x: 0, z: -46, r: 14 },
    ],
    tasks: [
      { id: 'f_lake', kind: 'region', title: 'Walk the frozen lake', desc: 'Cross the ice lake in the east.', event: 'region:lake', reward: { alloy: 2 } },
      { id: 'f_village', kind: 'region', title: 'Chart the frozen village', desc: 'Find the snow-buried village in the west.', event: 'region:village', reward: { upgrade: 'oxygen', amount: 10 } },
      { id: 'f_ruins', kind: 'region', title: 'Chart the frozen ruins', desc: 'Explore the ice-covered ruins east of the bridge.', event: 'region:ruins', reward: { skill: 1 } },
      { id: 'f_gear', kind: 'puzzle', title: 'Mechanism under the ice', desc: 'Repair the frozen gear machine on the west ridge.', event: 'solve_gear_frost', reward: { upgrade: 'chrono', amount: 10 } },
      { id: 'f_vault', kind: 'vault', title: 'The sealed ice vault', desc: 'Open the cracked wall south-east of the lake.', event: 'vault_frost', reward: { alloy: 3 } },
    ],
  },
  temple: {
    regions: [
      { id: 'approach', name: 'Colossal Approach', desc: 'The colonnade that leads to the Great Hall.', x: 0, z: 38, r: 13 },
      { id: 'hall', name: 'Great Hall of Time', desc: 'The hall of rings, seals and the great clock.', x: 0, z: 2, r: 10 },
      { id: 'archives', name: 'Forgotten Archives', desc: 'A side wing of steles and records.', x: -22, z: 10, r: 12 },
      { id: 'cloister', name: 'East Cloister', desc: 'A ring of pillars open to the void.', x: 22, z: 12, r: 12 },
      { id: 'gateway', name: 'Inner Gate', desc: 'The threshold to the Underwater Gateway.', x: 0, z: -12, r: 9 },
    ],
    tasks: [
      { id: 't_archives', kind: 'region', title: 'Chart the forgotten archives', desc: 'Find the western side wing of the temple grounds.', event: 'region:archives', reward: { upgrade: 'chrono', amount: 15 } },
      { id: 't_cloister', kind: 'region', title: 'Chart the east cloister', desc: 'Find the eastern ring of pillars.', event: 'region:cloister', reward: { alloy: 3 } },
      { id: 't_gear', kind: 'puzzle', title: 'Gears of the great clock', desc: 'Repair the gear machine in the east cloister.', event: 'solve_gear_temple', reward: { skill: 1 } },
      { id: 't_vault', kind: 'vault', title: 'The astronomer’s vault', desc: 'Open the cracked wall in the archives.', event: 'vault_temple', reward: { upgrade: 'oxygen', amount: 15 } },
    ],
  },
  coral: {
    regions: [
      { id: 'outpost', name: 'Sunlit Shelf', desc: 'The bright shallows where the explorer arrives.', x: 0, z: 46, r: 12 },
      { id: 'court', name: 'Coral Court', desc: 'The court of the Tide Mechanism.', x: 0, z: -12, r: 11 },
      { id: 'garden', name: 'Reef Garden', desc: 'A reef of soft coral and the survey probe.', x: -22, z: 12, r: 11 },
      { id: 'market', name: 'Sunken Market', desc: 'Stalls and arches of a drowned market street.', x: 24, z: 0, r: 12 },
      { id: 'temple', name: 'Tide Temple', desc: 'The outpost temple above the coral court.', x: 0, z: -28, r: 13 },
    ],
    tasks: [
      { id: 'k_market', kind: 'region', title: 'Chart the sunken market', desc: 'Explore the ruins east of the coral court.', event: 'region:market', reward: { alloy: 2 } },
      { id: 'k_garden', kind: 'region', title: 'Chart the reef garden', desc: 'Explore the reef west of the court.', event: 'region:garden', reward: { upgrade: 'oxygen', amount: 15 } },
      { id: 'k_song', kind: 'puzzle', title: 'Song of the reef', desc: 'Repeat the tones of the Choir Stones in the southern shelf.', event: 'solve_song_coral', reward: { skill: 1 } },
      { id: 'k_vault', kind: 'vault', title: 'The tide vault', desc: 'Open the cracked wall in the eastern garden.', event: 'vault_coral', reward: { upgrade: 'chrono', amount: 10 } },
    ],
  },
  lab: {
    regions: [
      { id: 'entry', name: 'Entry Hub', desc: 'The flooded entrance module of the facility.', x: 0, z: 50, r: 11 },
      { id: 'hall', name: 'Research Hall', desc: 'Aisles of consoles and the security cipher.', x: 0, z: 14, r: 14 },
      { id: 'deck', name: 'Service Deck', desc: 'The eastern seabed where the power conduits run.', x: 16, z: 36, r: 12 },
      { id: 'generator', name: 'Generator Wing', desc: 'The module that feeds the facility grid.', x: 14, z: -27, r: 10 },
      { id: 'trench', name: 'Trench Deck', desc: 'The elevator dais above the deep trench.', x: 0, z: -40, r: 12 },
    ],
    tasks: [
      { id: 'l_deck', kind: 'region', title: 'Chart the service deck', desc: 'Explore the seabed east of the entry hub.', event: 'region:deck', reward: { alloy: 2 } },
      { id: 'l_generator', kind: 'region', title: 'Chart the generator wing', desc: 'Find the generator module east of the control room.', event: 'region:generator', reward: { upgrade: 'oxygen', amount: 10 } },
      { id: 'l_plates', kind: 'puzzle', title: 'Pressure seals of the facility', desc: 'Hold both pressure seals outside the control room.', event: 'solve_plates_lab', reward: { skill: 1 } },
      { id: 'l_vault', kind: 'vault', title: 'The sealed lab store', desc: 'Open the cracked wall east of the entry hub.', event: 'vault_lab', reward: { upgrade: 'chrono', amount: 10 } },
    ],
  },
  drowned: {
    regions: [
      { id: 'outer', name: 'Outer District', desc: 'Broken houses and tombs outside the palace avenue.', x: -24, z: -4, r: 12 },
      { id: 'plaza', name: 'Palace Plaza', desc: 'The plaza of the Abyss Rings and the colossal statues.', x: 0, z: -12, r: 13 },
      { id: 'palace', name: 'The Drowned Palace', desc: 'The palace of the last king of the waterworld.', x: 0, z: -44, r: 18 },
      { id: 'tombs', name: 'Royal Tombs', desc: 'Burial halls of the drowned kings.', x: -24, z: -34, r: 12 },
      { id: 'gardens', name: 'Eastern Gardens', desc: 'Palace gardens overgrown with deep coral.', x: 24, z: 8, r: 12 },
    ],
    tasks: [
      { id: 'w_outer', kind: 'region', title: 'Chart the outer district', desc: 'Explore the ruined houses west of the avenue.', event: 'region:outer', reward: { alloy: 3 } },
      { id: 'w_tombs', kind: 'region', title: 'Chart the royal tombs', desc: 'Find the tomb halls west of the palace.', event: 'region:tombs', reward: { upgrade: 'oxygen', amount: 15 } },
      { id: 'w_gardens', kind: 'region', title: 'Chart the eastern gardens', desc: 'Explore the coral gardens east of the avenue.', event: 'region:gardens', reward: { upgrade: 'chrono', amount: 15 } },
      { id: 'w_gear', kind: 'puzzle', title: 'The royal water gears', desc: 'Repair the gear machine in the outer district.', event: 'solve_gear_drowned', reward: { skill: 1 } },
      { id: 'w_vault', kind: 'vault', title: 'The royal vault', desc: 'Open the cracked wall in the eastern gardens.', event: 'vault_drowned', reward: { upgrade: 'chrono', amount: 15 } },
    ],
  },
};

export const TASK_REWARD_LABEL = (r) => {
  if (!r) return '';
  if (r.skill) return `+${r.skill} skill point`;
  if (r.alloy) return `+${r.alloy} Ancient Alloy`;
  if (r.upgrade) return `+${r.amount} ${r.upgrade === 'oxygen' ? 'oxygen capacity' : 'Chrono capacity'}`;
  return '';
};
