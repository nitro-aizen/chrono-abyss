import { buildVerdant, buildCity, buildDesert, buildHollow, buildFrost, buildTemple } from './outerBuilders.js';
import { buildCoral, buildLab, buildDrowned } from './underwaterBuilders.js';
import { buildBase } from './base.js';

export const BUILDERS = {
  jungle: buildVerdant,
  city: buildCity,
  desert: buildDesert,
  cave: buildHollow,
  snow: buildFrost,
  temple: buildTemple,
  coral: buildCoral,
  lab: buildLab,
  drowned: buildDrowned,
  base: buildBase,
};
