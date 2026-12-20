// Each objective is completed by a gameplay event from the active world.
export const MISSIONS = {
  verdant: {
    main: {
      id: 'm_verdant', title: 'The Vanishing', subtitle: 'Main objective',
      description: 'Follow the missing expedition into the Verdant Expanse and find what woke beneath the temple.',
      objectives: [
        { id: 'camp', text: 'Find the abandoned expedition camp', event: 'reach_camp' },
        { id: 'seal', text: 'Solve the Vine Seal on the temple approach', event: 'solve_seal' },
        { id: 'root_gate', text: 'Repair the root-bound gear machine in the west grove', event: 'solve_root_gate' },
        { id: 'song', text: 'Repeat the Choir Stones near the east trail', event: 'solve_song_verdant' },
        { id: 'river', text: 'Cross the Jade River bridge', event: 'cross_river' },
        { id: 'ward', text: 'Hold the temple ward seal with a time echo: record [T], let the echo touch it', event: 'solve_ward' },
        { id: 'fragment', text: 'Recover the Verdant Chrono Core fragment', event: 'fragment' },
        { id: 'gate', text: 'Enter the temple gate', event: 'gateway' },
      ],
    },
    side: {
      id: 's_verdant', title: 'The Lost Survey', subtitle: 'Optional exploration',
      description: 'Dr. Maya Chen kept a field journal. Find it before the jungle does.',
      objectives: [{ id: 'lore', text: 'Find Maya Chen’s field journal', event: 'side_lore' }],
    },
  },
  city: {
    main: {
      id: 'm_city', title: 'Clockwork Silence', subtitle: 'Main objective',
      description: 'The Forgotten City still runs. Restore one of its sun mechanisms and learn why its people left.',
      objectives: [
        { id: 'reach', text: 'Enter the city through the south plaza', event: 'reach_city' },
        { id: 'mechanism', text: 'Restore the Sun Mechanism in the central district', event: 'solve_mechanism' },
        { id: 'city_conduit', text: 'Channel the Aether Conduits in the east quarter', event: 'solve_conduit_city' },
        { id: 'city_glyphs', text: 'Match the glyph monoliths in the west quarter', event: 'solve_symbols_city' },
        { id: 'city_echo', text: 'Open the temple district gate with an echo on its seal [T]', event: 'solve_echo_city' },
        { id: 'fragment', text: 'Recover the City Chrono Core fragment', event: 'fragment' },
        { id: 'gate', text: 'Open the collapsed bridge gate', event: 'gateway' },
      ],
    },
    side: {
      id: 's_city', title: 'A Merchant’s Cache', subtitle: 'Optional exploration',
      description: 'A hidden strongbox was left behind the eastern houses.',
      objectives: [{ id: 'cache', text: 'Find the hidden strongbox', event: 'side_cache' }],
    },
  },
  desert: {
    main: {
      id: 'm_desert', title: 'The Buried Sun', subtitle: 'Main objective',
      description: 'A sandstorm has uncovered a tomb. Something inside is still drawing power from the sun.',
      objectives: [
        { id: 'reach', text: 'Reach the buried Sun Temple', event: 'reach_temple' },
        { id: 'tomb', text: 'Solve the Sun Mirror mechanism', event: 'solve_tomb' },
        { id: 'plates', text: 'Weigh down the Burden Stones in the western dunes', event: 'solve_plates_desert' },
        { id: 'tones', text: 'Repeat the Choir Stones in the eastern ruins', event: 'solve_sound_desert' },
        { id: 'glyphs', text: 'Match the glyph monoliths beside the sunken tombs', event: 'solve_symbols_desert' },
        { id: 'fragment', text: 'Recover the Desert Chrono Core fragment', event: 'fragment' },
        { id: 'gate', text: 'Open the Sand Gate', event: 'gateway' },
      ],
    },
    side: {
      id: 's_desert', title: 'Unknown Caravan', subtitle: 'Optional exploration',
      description: 'A survey marker points to a lost caravan log near the western ruins.',
      objectives: [{ id: 'lore', text: 'Find the caravan log', event: 'side_lore' }],
    },
  },
  hollow: {
    main: {
      id: 'm_hollow', title: 'Light in the Deep', subtitle: 'Main objective',
      description: 'The miners used crystal resonance to cut stone. Align the light and cross the underground river.',
      objectives: [
        { id: 'reach', text: 'Cross the underground river', event: 'reach_deep' },
        { id: 'crystal', text: 'Align the Crystal Resonance mirrors', event: 'solve_crystal' },
        { id: 'ledge', text: 'Ride the crystal lift and read the rune on the high ledge', event: 'reach_ledge_hollow' },
        { id: 'mirror', text: 'Align the light mirrors in the crystal gallery', event: 'solve_mirror_hollow' },
        { id: 'tones', text: 'Repeat the Choir Stones in the western cave', event: 'solve_song_hollow' },
        { id: 'echo', text: 'Hold the sanctuary echo seal with a time clone [T]', event: 'solve_echo_hollow' },
        { id: 'fragment', text: 'Recover the Mountain Chrono Core fragment', event: 'fragment' },
        { id: 'gate', text: 'Open the Deep Gate', event: 'gateway' },
      ],
    },
    side: {
      id: 's_hollow', title: 'The Miner’s Last Note', subtitle: 'Optional exploration',
      description: 'A foreman’s note was left beside the old mine lift.',
      objectives: [{ id: 'lore', text: 'Find the foreman’s note', event: 'side_lore' }],
    },
  },
  frost: {
    main: {
      id: 'm_frost', title: 'A Sky Without Stars', subtitle: 'Main objective',
      description: 'Reach the frozen observatory and use time phase to wake its frozen path.',
      objectives: [
        { id: 'reach', text: 'Reach the Frost Observatory', event: 'reach_observatory' },
        { id: 'phase', text: 'Restore the frozen causeway with Time Phase [Q]', event: 'phase_puzzle' },
        { id: 'mirror', text: 'Align the frozen mirrors east of the bridge', event: 'solve_mirror_frost' },
        { id: 'plates', text: 'Weigh down the snow-covered plates below the ridge', event: 'solve_plates_frost' },
        { id: 'echo', text: 'Open the summit ward with an echo on its seal [T]', event: 'solve_echo_frost' },
        { id: 'fragment', text: 'Recover the Frost Chrono Core fragment', event: 'fragment' },
        { id: 'gate', text: 'Open the Ice Gate', event: 'gateway' },
      ],
    },
    side: {
      id: 's_frost', title: 'Frozen Cache', subtitle: 'Optional exploration',
      description: 'A supply cache was abandoned on the western ridge during the evacuation.',
      objectives: [{ id: 'cache', text: 'Find the frozen supply cache', event: 'side_cache' }],
    },
  },
  temple: {
    main: {
      id: 'm_temple', title: 'The Door Beneath', subtitle: 'Main objective',
      description: 'The Temple of Time’s rings have stopped. Wake them, open the descent, and use your own echo to do it.',
      objectives: [
        { id: 'reach', text: 'Enter the Great Hall of Time', event: 'reach_hall' },
        { id: 'rings', text: 'Align the Great Chrono Rings', event: 'solve_rings' },
        { id: 'glyphs', text: 'Match the glyph monoliths on the colossal approach', event: 'solve_symbols_temple' },
        { id: 'conduit', text: 'Channel the Aether Conduits in the east cloister', event: 'solve_conduit_temple' },
        { id: 'tones', text: 'Repeat the Choir Stones in the west archives', event: 'solve_sound_temple' },
        { id: 'echo', text: 'Hold the Echo Seal with a time clone: record [T], interact, replay [T]', event: 'solve_echo' },
        { id: 'gate', text: 'Open the Underwater Gateway', event: 'gateway' },
      ],
    },
    side: {
      id: 's_temple', title: 'The First Astronomer', subtitle: 'Optional exploration',
      description: 'A sealed record waits in the western alcove of the hall.',
      objectives: [{ id: 'lore', text: 'Recover the First Astronomer’s record', event: 'side_lore' }],
    },
  },
  coral: {
    main: {
      id: 'm_coral', title: 'What the Tide Kept', subtitle: 'Main objective',
      description: 'Both civilisations were one. Explore the Coral Kingdom and wake the tide engine that feeds the deep facility.',
      objectives: [
        { id: 'reach', text: 'Find the drowned outpost', event: 'reach_ruins' },
        { id: 'tide', text: 'Awaken the Tide Mechanism in the coral court', event: 'solve_tide' },
        { id: 'plates', text: 'Weigh down the pressure seals in the reef garden', event: 'solve_plates_coral' },
        { id: 'conduit', text: 'Channel the Aether Conduits in the sunken market', event: 'solve_conduit_coral' },
        { id: 'echo', text: 'Open the tide temple ward with an echo on its seal [T]', event: 'solve_echo_coral' },
        { id: 'fragment', text: 'Recover the Coral Chrono Core fragment', event: 'fragment' },
        { id: 'gate', text: 'Enter the Abyssal Research Facility', event: 'gateway' },
      ],
    },
    side: {
      id: 's_coral', title: 'The Diver’s Strongbox', subtitle: 'Optional exploration',
      description: 'The expedition sent a probe down here months ago. Its cache is still on the reef.',
      objectives: [{ id: 'cache', text: 'Recover the survey probe cache', event: 'side_cache' }],
    },
  },
  lab: {
    main: {
      id: 'm_lab', title: 'The Meridian Experiment', subtitle: 'Main objective',
      description: 'The facility is still under quarantine. Restore its power, break its security and learn what Meridian was meant to do.',
      objectives: [
        { id: 'power', text: 'Restore power at the facility generator', event: 'restore_power' },
        { id: 'hack', text: 'Break the security cipher at the control terminal', event: 'hack_security' },
        { id: 'conduit', text: 'Channel the external service conduits on the east seabed', event: 'solve_conduit_lab' },
        { id: 'glyphs', text: 'Match the research glyph monoliths west of the entry hub', event: 'solve_symbols_lab' },
        { id: 'echo', text: 'Open the trench deck seal with an echo on its seal [T]', event: 'solve_echo_lab' },
        { id: 'fragment', text: 'Recover the Research Chrono Core fragment', event: 'fragment' },
        { id: 'gate', text: 'Unlock the Trench Elevator', event: 'gateway' },
      ],
    },
    side: {
      id: 's_lab', title: 'Subject Zero', subtitle: 'Optional exploration',
      description: 'One research terminal still holds a private recording from the lead scientist.',
      objectives: [{ id: 'lore', text: 'Play Dr. Voss’s private recording', event: 'side_lore' }],
    },
  },
  drowned: {
    main: {
      id: 'm_drowned', title: 'The Truth in the Deep', subtitle: 'Main objective',
      description: 'The Drowned Kingdom holds the Origin Chamber. The Prime Guardian has waited a very long time for you.',
      objectives: [
        { id: 'reach', text: 'Enter the Drowned Palace', event: 'reach_palace' },
        { id: 'rings', text: 'Align the Abyss Rings at the palace gate', event: 'solve_abyss' },
        { id: 'mirror', text: 'Align the mirrors in the outer district', event: 'solve_mirror_drowned' },
        { id: 'tones', text: 'Repeat the Choir Stones in the eastern gardens', event: 'solve_song_drowned' },
        { id: 'conduit', text: 'Channel the Aether Conduits in the royal tombs', event: 'solve_conduit_drowned' },
        { id: 'plates', text: 'Weigh down the royal pressure seals outside the palace', event: 'solve_plates_drowned' },
        { id: 'boss', text: 'Defeat the Prime Guardian', event: 'boss_defeated' },
        { id: 'fragment', text: 'Recover the Origin Key from the inner sanctum', event: 'fragment' },
        { id: 'gate', text: 'Enter the Origin Chamber and make your choice', event: 'gateway' },
      ],
    },
    side: {
      id: 's_drowned', title: 'Voices of the Capital', subtitle: 'Optional exploration',
      description: 'A royal record and a sealed treasury remain in the western district.',
      objectives: [
        { id: 'lore', text: 'Recover the last royal record', event: 'side_lore' },
        { id: 'cache', text: 'Open the sealed royal treasury', event: 'side_cache' },
      ],
    },
  },
};
