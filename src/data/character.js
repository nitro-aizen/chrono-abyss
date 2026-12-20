// Character creation options. Every entry maps to a real change on the character model or its materials.
export const GENDERS = [
  { id: 'male', name: 'Male Explorer', note: 'Broad build · field explorer kit' },
  { id: 'female', name: 'Female Explorer', note: 'Athletic build · field explorer kit' },
];

export const SKIN_TONES = [
  { name: 'Fair', color: 0xffe3cc }, { name: 'Light', color: 0xf2c7a5 }, { name: 'Tan', color: 0xd9a377 },
  { name: 'Olive', color: 0xb07a52 }, { name: 'Brown', color: 0x8a5a3c }, { name: 'Deep', color: 0x5e3d2a },
];
export const FACES = [
  { name: 'Balanced', scale: [1, 1, 1] }, { name: 'Angular', scale: [1.12, 0.94, 1.03] },
  { name: 'Soft', scale: [0.92, 1.07, 0.98] }, { name: 'Weathered', scale: [1.05, 1.08, 1.06] },
];
export const HAIR_STYLES = ['Short', 'Long', 'Buns', 'Ponytail', 'Shaved'];
export const HAIR_COLORS = [
  { name: 'Black', color: 0x1c1714 }, { name: 'Dark Brown', color: 0x3a2618 }, { name: 'Chestnut', color: 0x5b3620 },
  { name: 'Auburn', color: 0x7a3b1e }, { name: 'Blonde', color: 0xc79a52 }, { name: 'Silver', color: 0xcfcbc4 }, { name: 'Crimson', color: 0x7a1f28 },
];
export const BEARDS = ['Clean', 'Stubble', 'Short Beard', 'Full Beard', 'Goatee', 'Moustache'];
export const EYE_COLORS = [
  { name: 'Brown', color: 0x5a3a22 }, { name: 'Blue', color: 0x3d6fa8 }, { name: 'Green', color: 0x3f7a4a },
  { name: 'Hazel', color: 0x8a6a32 }, { name: 'Grey', color: 0x8d97a0 }, { name: 'Amber', color: 0xb9792a },
];
export const EYEBROWS = ['Natural', 'Bold', 'Thin', 'None'];

export const JACKETS = [
  { name: 'Field Jacket', shell: 'full', sleeves: true },
  { name: 'Long Coat', shell: 'long', sleeves: true },
  { name: 'Explorer Vest', shell: 'full', sleeves: false },
  { name: 'Cropped Jacket', shell: 'short', sleeves: true },
];
export const CLOTH_COLORS = [
  { name: 'Olive', color: 0x77694c }, { name: 'Sand', color: 0xb9a37a }, { name: 'Rust', color: 0x9a4b32 },
  { name: 'Navy', color: 0x2f3e52 }, { name: 'Forest', color: 0x3f5a3a }, { name: 'Slate', color: 0x4a4f55 },
  { name: 'Crimson', color: 0x7a2c2c }, { name: 'Ivory', color: 0xd8cdb6 },
];
export const LEATHER_COLORS = [
  { name: 'Brown', color: 0x5b4531 }, { name: 'Dark', color: 0x2f2419 }, { name: 'Tan', color: 0x8a6a44 },
  { name: 'Oxblood', color: 0x4c2626 }, { name: 'Black', color: 0x1d1c1b },
];
export const PACKS = ['Field Pack', 'Expedition Rucksack', 'Compact Satchel'];
export const ACCESSORIES = ['None', 'Goggles', 'Headlamp', 'Bandolier'];
export const CORE_COLORS = [
  { name: 'Teal', color: 0x6ae6d8, emissive: 0x37d8cb }, { name: 'Gold', color: 0xf2c46a, emissive: 0xd69a35 },
  { name: 'Violet', color: 0xa88cff, emissive: 0x7a5cff }, { name: 'Crimson', color: 0xff7a6a, emissive: 0xe0463a },
  { name: 'Emerald', color: 0x6fe8a0, emissive: 0x2fcf7e },
];

export const CHARACTER_DEFAULTS = {
  gender: 'male', skin: 0, face: 0, hairStyle: 0, hairColor: 1, beard: 0, eyeColor: 0, eyebrows: 0,
  jacket: 0, jacketColor: 0, trouserColor: 0, bootColor: 0, gloveColor: 0, beltColor: 1,
  scarf: true, scarfColor: 2, hat: true, hatColor: 0, pack: 0, packColor: 0,
  accessory: 0, coreColor: 0, diving: false, armor: 0,
};

export function normalizeCharacter(look) {
  const out = { ...CHARACTER_DEFAULTS, ...(look && typeof look === 'object' ? look : {}) };
  if (!['male', 'female'].includes(out.gender)) out.gender = 'male';
  return out;
}
