export const SKILLS = [
  { id: 'vitality', name: 'Field Medicine', branch: 'Survival', description: '+25 maximum health per level.', max: 3, glyph: '✚' },
  { id: 'endurance', name: 'Long Stride', branch: 'Survival', description: '+22 maximum stamina per level.', max: 3, glyph: '≋' },
  { id: 'lungs', name: 'Aether Lungs', branch: 'Survival', description: '+25 maximum oxygen per level.', max: 3, glyph: '◉' },
  { id: 'agility', name: 'Pathfinder', branch: 'Movement', description: '+8% movement and swim speed per level.', max: 3, glyph: '➤' },
  { id: 'climber', name: 'Sure Grip', branch: 'Movement', description: 'Faster climbing and +20% stamina recovery.', max: 2, glyph: '⇧' },
  { id: 'shadow', name: 'Quiet Step', branch: 'Stealth', description: 'Enemies detect you 16% more slowly per level.', max: 3, glyph: '◐' },
  { id: 'resonance', name: 'Resonant Bolt', branch: 'Combat', description: '+22% Aether device damage per level.', max: 3, glyph: '✦' },
  { id: 'chrono', name: 'Core Capacity', branch: 'Time', description: '+20 maximum Chrono energy per level.', max: 3, glyph: '⟳' },
  { id: 'echo', name: 'Echo Memory', branch: 'Time', description: '+3 seconds of clone duration per level.', max: 3, glyph: '⧉' },
  { id: 'recall', name: 'Deep Recall', branch: 'Time', description: '+2 seconds of rewind history per level.', max: 3, glyph: '↶' },
  { id: 'scanner', name: 'Pulse Lens', branch: 'Exploration', description: '+3 m pulse range and faster energy regeneration.', max: 2, glyph: '◎' },
];

export const SKILL_BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s]));

export function skillCost(level) {
  return level + 1; // level 0 -> cost 1, level 1 -> 2, level 2 -> 3
}

export const ITEM_DEFS = {
  'Verdant Fragment': { type: 'fragment', description: 'A warm emerald shard of the Chrono Core. It hums when plants are near.' },
  'City Fragment': { type: 'fragment', description: 'A bronze-gold fragment engraved with a gear that never stops turning.' },
  'Desert Fragment': { type: 'fragment', description: 'A sun-coloured fragment that stores heat from noon.' },
  'Mountain Fragment': { type: 'fragment', description: 'A resonant crystal shard. It rings softly against stone.' },
  'Frost Fragment': { type: 'fragment', description: 'A pale blue fragment with frost forming on its surface.' },
  'Coral Fragment': { type: 'fragment', description: 'A pearlescent fragment grown through with living coral.' },
  'Research Fragment': { type: 'fragment', description: 'A fractured data-crystal carrying Meridian’s final calculations.' },
  'Origin Key': { type: 'key', description: 'The last piece of the Core. It opens the Origin Chamber.' },
  'Ancient Alloy': { type: 'material', description: 'Aetherian metal that never corrodes. Used to improve equipment.' },
  'Maya’s Field Journal': { type: 'document', description: 'The expedition’s field notes, water-damaged but readable.' },
  'Merchant’s Strongbox': { type: 'document', description: 'A sealed ledger of the city’s last trading days.' },
  'Caravan Log': { type: 'document', description: 'The route of the final caravan before the storm.' },
  'Foreman’s Note': { type: 'document', description: 'A warning from the crystal mines.' },
  'Frozen Supply Cache': { type: 'document', description: 'Supplies, a map and a note that says “do not go below the lake”.' },
  'Survey Probe Cache': { type: 'document', description: 'The expedition probe’s memory core with a map of the facility entrance.' },
  'Royal Treasury': { type: 'relic', description: 'Crowns and sea-glass from the last king of the waterworld.' },
  'First Astronomer’s Record': { type: 'document', description: 'The first Aetherian account of the sky changing.' },
  'Ancient Relic': { type: 'relic', description: 'A relic of the first jungle builders, hidden behind a sealed wall.' },
  'Ancient Mason’s Kit': { type: 'relic', description: 'Chisels and measuring cords of the city’s masons, still sharp after four thousand years.' },
  'Sun Reliquary': { type: 'relic', description: 'A gold case that holds the warmth of noon even in the coldest sand.' },
  'Miner’s Resonance Coil': { type: 'relic', description: 'A crystal coil the miners used to test the singing stone.' },
  'Frostbitten Astrolabe': { type: 'relic', description: 'An ice-cold instrument that points at a star that is no longer there.' },
  'Astronomer’s Star Chart': { type: 'document', description: 'A chart of the night sky before the sky changed. One constellation is circled in red.' },
  'Tidecaller’s Conch': { type: 'relic', description: 'A conch horn that still carries the sound of the old tides.' },
  'Meridian Maintenance Key': { type: 'relic', description: 'A sealed maintenance key from the facility stores. Its tag is stamped VOSS, E.' },
  'Crown of the Deep': { type: 'relic', description: 'The crown of the last king of the waterworld, grown through with white coral.' },
};
