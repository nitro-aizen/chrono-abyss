export const LOCATIONS = [
  {
    id: 'verdant', index: 0, numeral: 'I', name: 'VERDANT EXPANSE', short: 'Verdant Expanse',
    region: 'The Forgotten Surface', biome: 'jungle', underwater: false,
    tagline: 'Where the expedition vanished',
    description: 'A rainforest swallowing an older world. Waterfalls, giant roots and moss-covered stone mark the first step of the expedition.',
    fragment: 'Verdant Fragment', map: { x: 12, y: 55 },
  },
  {
    id: 'city', index: 1, numeral: 'II', name: 'THE FORGOTTEN CITY', short: 'Forgotten City',
    region: 'The Forgotten Surface', biome: 'city', underwater: false,
    tagline: 'A city that kept its clocks wound',
    description: 'Terraces, towers and silent plazas built by the Aetherians. Mechanical sentinels still walk the streets after four thousand years.',
    fragment: 'City Fragment', map: { x: 26, y: 31 },
  },
  {
    id: 'desert', index: 2, numeral: 'III', name: 'SANDVEIL DESERT', short: 'Sandveil Desert',
    region: 'The Forgotten Surface', biome: 'desert', underwater: false,
    tagline: 'The dunes remember every step',
    description: 'Half-buried temples rise from shifting sand. Sandstorms erase the horizon while tombs below hold a sun-powered mechanism.',
    fragment: 'Desert Fragment', map: { x: 43, y: 52 },
  },
  {
    id: 'hollow', index: 3, numeral: 'IV', name: 'HOLLOW MOUNTAINS', short: 'Hollow Mountains',
    region: 'The Forgotten Surface', biome: 'cave', underwater: false,
    tagline: 'Stone that sings when struck by light',
    description: 'Immense caverns, underground rivers and crystal seams. The first miners harnessed light as a power source here.',
    fragment: 'Mountain Fragment', map: { x: 56, y: 24 },
  },
  {
    id: 'frost', index: 4, numeral: 'V', name: 'FROSTBOUND PEAKS', short: 'Frostbound Peaks',
    region: 'The Forgotten Surface', biome: 'snow', underwater: false,
    tagline: 'An observatory pointed at a vanished sky',
    description: 'Glaciers have swallowed the high observatories. Blizzards hide frozen mechanisms that time can still wake.',
    fragment: 'Frost Fragment', map: { x: 68, y: 38 },
  },
  {
    id: 'temple', index: 5, numeral: 'VI', name: 'THE TEMPLE OF TIME', short: 'Temple of Time',
    region: 'The Forgotten Surface', biome: 'temple', underwater: false,
    tagline: 'The door beneath the world',
    description: 'The central engine of the Aetherian network. Enormous rings, echo seals and a gateway that descends into the sea.',
    fragment: null, map: { x: 84, y: 60 },
  },
  {
    id: 'coral', index: 6, numeral: 'VII', name: 'CORAL KINGDOM', short: 'Coral Kingdom',
    region: 'The Waterworld', biome: 'coral', underwater: true,
    tagline: 'A kingdom that learned to breathe water',
    description: 'Coral palaces and drowned avenues spread across a sunlit shelf. The ocean hides a second half of the same civilisation.',
    fragment: 'Coral Fragment', map: { x: 14, y: 75 },
  },
  {
    id: 'lab', index: 7, numeral: 'VIII', name: 'ABYSSAL RESEARCH FACILITY', short: 'Abyssal Facility',
    region: 'The Waterworld', biome: 'lab', underwater: true,
    tagline: 'The experiment that emptied two worlds',
    description: 'A flooded research station built by the last Aetherians. Security drones still patrol corridors filled with their final recordings.',
    fragment: 'Research Fragment', map: { x: 45, y: 78 },
  },
  {
    id: 'drowned', index: 8, numeral: 'IX', name: 'THE DROWNED KINGDOM', short: 'Drowned Kingdom',
    region: 'The Waterworld', biome: 'drowned', underwater: true,
    tagline: 'Where the Chrono Core was born',
    description: 'The capital of the waterworld: colossal statues, palace terraces and the Origin Chamber at the bottom of the trench.',
    fragment: 'Origin Key', map: { x: 78, y: 82 },
  },
];

export const BASE_LOCATION = { id: 'base', index: 0, numeral: 'HQ', name: 'EXPEDITION BASE', short: 'Expedition Base', region: 'Helix-7 Forward Camp', biome: 'base', tagline: 'The camp between worlds', description: 'A fortified forward camp with ten expedition facilities. Rest, upgrade, plan and study here between regions.', fragment: '', map: { x: 50, y: 50 } };
export const LOCATION_BY_ID = Object.fromEntries(LOCATIONS.map((l) => [l.id, l]));
LOCATION_BY_ID.base = BASE_LOCATION;
export const NEXT_LOCATION = Object.fromEntries(LOCATIONS.map((l, i) => [l.id, LOCATIONS[i + 1]?.id ?? null]));
