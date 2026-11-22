import type { ExtraHeroId, HeroVisualSpec } from './allHeroesData';
import type { HeroPrimaryAttribute } from './types';

export type FacialFeatureKind =
  | 'standard'
  | 'orc_tusks'
  | 'stitched_butcher'
  | 'void_faceless'
  | 'skull'
  | 'dual_heads'
  | 'twin_dragon'
  | 'frog_bard'
  | 'avian_beak'
  | 'puppet_jaw'
  | 'demon_shadow'
  | 'cosmic_nebula'
  | 'wisp_star'
  | 'snake_hood'
  | 'dragon_helm'
  | 'visor_slit'
  | 'goggles_eyes'
  | 'mask_visor'
  | 'masked_ninja'
  | 'cat_whiskers'
  | 'bear_snout'
  | 'shark_jaw'
  | 'scorpion'
  | 'goblin_grin'
  | 'water_elemental';

export type PortraitAuraKind =
  | 'embers'
  | 'frost'
  | 'lightning'
  | 'arcane'
  | 'void'
  | 'nature'
  | 'venom'
  | 'gold'
  | 'blood';

export interface HeroPortraitTraits {
  hairColor?: string;
  hairStyle?: 'none' | 'long' | 'mohawk' | 'wild' | 'ponytail' | 'medusa_snakes' | 'flame_crest';
  beard?: 'none' | 'full' | 'mustache' | 'goatee';
  beardColor?: string;
  facial: FacialFeatureKind;
  hatStyle?: 'tricorn' | 'top_hat' | 'conical' | 'sombrero' | 'cavalier' | 'pilot_cap';
  furCollar?: string;
  scarfColor?: string;
  thirdEye?: string;
  auraStyle: PortraitAuraKind;
}

const EXPLICIT_TRAITS: Partial<Record<ExtraHeroId, Partial<HeroPortraitTraits>>> = {
  // === STRENGTH ===
  alchemist: { facial: 'goblin_grin', hairStyle: 'none', hatStyle: 'pilot_cap', auraStyle: 'venom' },
  axe: { facial: 'orc_tusks', hairStyle: 'mohawk', hairColor: '#0f172a', auraStyle: 'blood' },
  bristleback: { facial: 'orc_tusks', hairStyle: 'flame_crest', hairColor: '#fef08a', furCollar: '#78350f', auraStyle: 'gold' },
  centaur_warrunner: { facial: 'orc_tusks', beard: 'full', beardColor: '#1e293b', furCollar: '#7c2d12', auraStyle: 'embers' },
  chaos_knight: { facial: 'visor_slit', auraStyle: 'blood' },
  dawnbreaker: { facial: 'standard', hairStyle: 'long', hairColor: '#fef08a', auraStyle: 'gold' },
  doom: { facial: 'demon_shadow', auraStyle: 'embers' },
  dragon_knight: { facial: 'dragon_helm', auraStyle: 'embers' },
  earth_spirit: { facial: 'standard', beard: 'goatee', beardColor: '#10b981', auraStyle: 'nature' },
  elder_titan: { facial: 'orc_tusks', beard: 'full', beardColor: '#94a3b8', auraStyle: 'arcane' },
  huskar: { facial: 'orc_tusks', hairStyle: 'mohawk', hairColor: '#ea580c', auraStyle: 'embers' },
  kunkka: { facial: 'standard', hairStyle: 'long', hairColor: '#cbd5e1', beard: 'full', beardColor: '#64748b', hatStyle: 'tricorn', auraStyle: 'frost' },
  largo: { facial: 'frog_bard', scarfColor: '#dc2626', auraStyle: 'nature' },
  legion_commander: { facial: 'standard', hairStyle: 'ponytail', hairColor: '#1e293b', auraStyle: 'blood' },
  lifestealer: { facial: 'skull', auraStyle: 'blood' },
  mars: { facial: 'standard', beard: 'full', beardColor: '#1e293b', auraStyle: 'embers' },
  night_stalker: { facial: 'demon_shadow', auraStyle: 'void' },
  ogre_magi: { facial: 'dual_heads', auraStyle: 'embers' },
  omniknight: { facial: 'standard', hairStyle: 'long', hairColor: '#fde047', beard: 'full', beardColor: '#ca8a04', auraStyle: 'gold' },
  primal_beast: { facial: 'bear_snout', auraStyle: 'embers' },
  pudge: { facial: 'stitched_butcher', hairStyle: 'mohawk', hairColor: '#1e293b', auraStyle: 'venom' },
  slardar: { facial: 'shark_jaw', auraStyle: 'lightning' },
  spirit_breaker: { facial: 'orc_tusks', furCollar: '#1e3a8a', auraStyle: 'lightning' },
  tidehunter: { facial: 'shark_jaw', auraStyle: 'venom' },
  timbersaw: { facial: 'goblin_grin', hatStyle: 'pilot_cap', auraStyle: 'embers' },
  tiny: { facial: 'standard', auraStyle: 'nature' },
  treant_protector: { facial: 'standard', beard: 'full', beardColor: '#15803d', auraStyle: 'nature' },
  tusk: { facial: 'orc_tusks', beard: 'mustache', beardColor: '#9a3412', furCollar: '#e2e8f0', scarfColor: '#0284c7', auraStyle: 'frost' },
  underlord: { facial: 'orc_tusks', auraStyle: 'venom' },
  undying: { facial: 'skull', auraStyle: 'venom' },
  wraith_king: { facial: 'skull', beard: 'full', beardColor: '#6ee7b7', auraStyle: 'venom' },

  // === AGILITY ===
  anti_mage: { facial: 'masked_ninja', hairStyle: 'mohawk', hairColor: '#3b0764', scarfColor: '#6d28d9', auraStyle: 'arcane' },
  arc_warden: { facial: 'visor_slit', auraStyle: 'lightning' },
  bloodseeker: { facial: 'masked_ninja', auraStyle: 'blood' },
  bounty_hunter: { facial: 'masked_ninja', scarfColor: '#991b1b', auraStyle: 'gold' },
  broodmother: { facial: 'scorpion', auraStyle: 'void' },
  clinkz: { facial: 'skull', auraStyle: 'embers' },
  ember_spirit: { facial: 'standard', hairStyle: 'wild', hairColor: '#ea580c', beard: 'goatee', beardColor: '#7c2d12', scarfColor: '#f97316', auraStyle: 'embers' },
  faceless_void: { facial: 'void_faceless', auraStyle: 'void' },
  gyrocopter: { facial: 'goggles_eyes', beard: 'mustache', beardColor: '#e2e8f0', hatStyle: 'pilot_cap', auraStyle: 'embers' },
  hoodwink: { facial: 'cat_whiskers', furCollar: '#78350f', auraStyle: 'nature' },
  kez: { facial: 'avian_beak', hairStyle: 'flame_crest', hairColor: '#38bdf8', scarfColor: '#dc2626', auraStyle: 'lightning' },
  lone_druid: { facial: 'standard', beard: 'full', beardColor: '#cbd5e1', furCollar: '#713f12', auraStyle: 'nature' },
  luna: { facial: 'standard', hairStyle: 'long', hairColor: '#1e1b4b', auraStyle: 'arcane' },
  medusa: { facial: 'standard', hairStyle: 'medusa_snakes', hairColor: '#22c55e', auraStyle: 'venom' },
  meepo: { facial: 'goblin_grin', auraStyle: 'lightning' },
  mirana: { facial: 'standard', hairStyle: 'long', hairColor: '#1e293b', furCollar: '#e2e8f0', auraStyle: 'arcane' },
  monkey_king: { facial: 'standard', hairStyle: 'wild', hairColor: '#ea580c', beard: 'goatee', beardColor: '#c2410c', scarfColor: '#dc2626', auraStyle: 'gold' },
  morphling: { facial: 'water_elemental', auraStyle: 'frost' },
  naga_siren: { facial: 'shark_jaw', hairStyle: 'long', hairColor: '#2dd4bf', auraStyle: 'frost' },
  phantom_lancer: { facial: 'cat_whiskers', hairStyle: 'wild', hairColor: '#fde047', beard: 'mustache', beardColor: '#fde047', auraStyle: 'gold' },
  razor: { facial: 'visor_slit', auraStyle: 'lightning' },
  riki: { facial: 'standard', hairStyle: 'wild', hairColor: '#312e81', beard: 'goatee', beardColor: '#1e1b4b', scarfColor: '#4338ca', auraStyle: 'void' },
  shadow_fiend: { facial: 'demon_shadow', auraStyle: 'blood' },
  slark: { facial: 'shark_jaw', auraStyle: 'venom' },
  spectre: { facial: 'visor_slit', auraStyle: 'void' },
  templar_assassin: { facial: 'masked_ninja', hairStyle: 'ponytail', hairColor: '#1e1b4b', scarfColor: '#a21caf', auraStyle: 'arcane' },
  terrorblade: { facial: 'demon_shadow', auraStyle: 'frost' },
  troll_warlord: { facial: 'orc_tusks', hairStyle: 'mohawk', hairColor: '#0f172a', auraStyle: 'blood' },
  ursa: { facial: 'bear_snout', furCollar: '#78350f', auraStyle: 'blood' },
  vengeful_spirit: { facial: 'standard', hairStyle: 'wild', hairColor: '#93c5fd', auraStyle: 'arcane' },
  viper: { facial: 'snake_hood', auraStyle: 'venom' },
  weaver: { facial: 'scorpion', auraStyle: 'arcane' },

  // === INTELLIGENCE ===
  ancient_apparition: { facial: 'skull', auraStyle: 'frost' },
  chen: { facial: 'standard', hairStyle: 'none', beard: 'goatee', beardColor: '#1e293b', auraStyle: 'gold' },
  dark_seer: { facial: 'standard', beard: 'goatee', beardColor: '#c084fc', auraStyle: 'arcane' },
  dark_willow: { facial: 'standard', hairStyle: 'wild', hairColor: '#a855f7', auraStyle: 'arcane' },
  death_prophet: { facial: 'standard', hairStyle: 'long', hairColor: '#0f172a', auraStyle: 'venom' },
  disruptor: { facial: 'orc_tusks', beard: 'full', beardColor: '#1e293b', auraStyle: 'lightning' },
  enchantress: { facial: 'standard', hairStyle: 'long', hairColor: '#d97706', auraStyle: 'nature' },
  grimstroke: { facial: 'mask_visor', hairStyle: 'wild', hairColor: '#0f172a', scarfColor: '#991b1b', auraStyle: 'blood' },
  jakiro: { facial: 'twin_dragon', auraStyle: 'frost' },
  keeper_of_the_light: { facial: 'standard', hairStyle: 'long', hairColor: '#f8fafc', beard: 'full', beardColor: '#f8fafc', auraStyle: 'gold' },
  leshrac: { facial: 'standard', hairStyle: 'wild', hairColor: '#60a5fa', auraStyle: 'lightning' },
  lich: { facial: 'skull', auraStyle: 'frost' },
  lion: { facial: 'orc_tusks', hairStyle: 'mohawk', hairColor: '#1e293b', auraStyle: 'blood' },
  muerta: { facial: 'skull', hairStyle: 'long', hairColor: '#134e4a', hatStyle: 'sombrero', auraStyle: 'arcane' },
  necrophos: { facial: 'standard', beard: 'full', beardColor: '#e2e8f0', auraStyle: 'venom' },
  oracle: { facial: 'standard', thirdEye: '#fde047', auraStyle: 'arcane' },
  outworld_destroyer: { facial: 'demon_shadow', auraStyle: 'arcane' },
  puck: { facial: 'standard', auraStyle: 'arcane' },
  pugna: { facial: 'skull', auraStyle: 'venom' },
  queen_of_pain: { facial: 'standard', hairStyle: 'long', hairColor: '#1e1b4b', auraStyle: 'blood' },
  ringmaster: { facial: 'puppet_jaw', hatStyle: 'top_hat', scarfColor: '#dc2626', auraStyle: 'gold' },
  rubick: { facial: 'mask_visor', scarfColor: '#10b981', auraStyle: 'venom' },
  shadow_demon: { facial: 'demon_shadow', auraStyle: 'void' },
  shadow_shaman: { facial: 'mask_visor', hairStyle: 'flame_crest', hairColor: '#fbbf24', auraStyle: 'gold' },
  silencer: { facial: 'visor_slit', auraStyle: 'arcane' },
  skywrath_mage: { facial: 'standard', hairStyle: 'long', hairColor: '#f8fafc', auraStyle: 'lightning' },
  storm_spirit: { facial: 'standard', beard: 'mustache', beardColor: '#0f172a', hatStyle: 'conical', auraStyle: 'lightning' },
  tinker: { facial: 'goggles_eyes', hairStyle: 'wild', hairColor: '#cbd5e1', beard: 'mustache', beardColor: '#e2e8f0', auraStyle: 'lightning' },
  warlock: { facial: 'standard', beard: 'full', beardColor: '#451a03', auraStyle: 'embers' },
  winter_wyvern: { facial: 'twin_dragon', auraStyle: 'frost' },
  witch_doctor: { facial: 'mask_visor', hairStyle: 'mohawk', hairColor: '#e9d5ff', auraStyle: 'void' },

  // === UNIVERSAL ===
  abaddon: { facial: 'visor_slit', hairStyle: 'long', hairColor: '#e2e8f0', auraStyle: 'frost' },
  bane: { facial: 'void_faceless', auraStyle: 'void' },
  batrider: { facial: 'goggles_eyes', scarfColor: '#ea580c', auraStyle: 'embers' },
  beastmaster: { facial: 'standard', hairStyle: 'long', hairColor: '#451a03', beard: 'full', beardColor: '#451a03', furCollar: '#78350f', auraStyle: 'nature' },
  brewmaster: { facial: 'bear_snout', hatStyle: 'conical', auraStyle: 'gold' },
  clockwerk: { facial: 'visor_slit', auraStyle: 'embers' },
  dazzle: { facial: 'standard', hairStyle: 'mohawk', hairColor: '#f472b6', auraStyle: 'arcane' },
  enigma: { facial: 'cosmic_nebula', auraStyle: 'void' },
  io: { facial: 'wisp_star', auraStyle: 'lightning' },
  lycan: { facial: 'standard', hairStyle: 'wild', hairColor: '#1e293b', beard: 'full', beardColor: '#0f172a', furCollar: '#450a0a', auraStyle: 'blood' },
  magnus: { facial: 'orc_tusks', auraStyle: 'lightning' },
  marci: { facial: 'standard', hairStyle: 'ponytail', hairColor: '#78350f', scarfColor: '#b45309', auraStyle: 'gold' },
  natures_prophet: { facial: 'standard', beard: 'full', beardColor: '#cbd5e1', auraStyle: 'nature' },
  nyx_assassin: { facial: 'scorpion', auraStyle: 'void' },
  pangolier: { facial: 'cat_whiskers', beard: 'mustache', beardColor: '#1e293b', hatStyle: 'cavalier', scarfColor: '#991b1b', auraStyle: 'blood' },
  phoenix: { facial: 'avian_beak', hairStyle: 'flame_crest', hairColor: '#fde047', auraStyle: 'embers' },
  sand_king: { facial: 'scorpion', auraStyle: 'gold' },
  snapfire: { facial: 'goblin_grin', hairStyle: 'ponytail', hairColor: '#f8fafc', hatStyle: 'pilot_cap', auraStyle: 'embers' },
  techies: { facial: 'goblin_grin', hatStyle: 'pilot_cap', auraStyle: 'embers' },
  venomancer: { facial: 'snake_hood', auraStyle: 'venom' },
  visage: { facial: 'skull', auraStyle: 'frost' },
  void_spirit: { facial: 'standard', beard: 'goatee', beardColor: '#e2e8f0', hatStyle: 'conical', auraStyle: 'void' },
  windranger: { facial: 'standard', hairStyle: 'long', hairColor: '#ea580c', auraStyle: 'nature' },
};

function defaultAuraFor(spec: HeroVisualSpec, attr: HeroPrimaryAttribute): PortraitAuraKind {
  if (spec.body === 'demon') return 'blood';
  if (spec.body === 'undead') return 'venom';
  if (attr === 'strength') return 'embers';
  if (attr === 'agility') return 'nature';
  if (attr === 'intelligence') return 'arcane';
  return 'void';
}

function defaultFacialFor(spec: HeroVisualSpec): FacialFeatureKind {
  if (spec.head === 'skull') return 'skull';
  if (spec.head === 'goggles') return 'goggles_eyes';
  if (spec.head === 'helm') return 'visor_slit';
  if (spec.body === 'demon') return 'demon_shadow';
  if (spec.body === 'mech') return 'visor_slit';
  return 'standard';
}

export function getHeroPortraitTraits(
  heroId: ExtraHeroId,
  spec: HeroVisualSpec,
  attr: HeroPrimaryAttribute,
): HeroPortraitTraits {
  const ov = EXPLICIT_TRAITS[heroId];
  return {
    hairColor: ov?.hairColor,
    hairStyle: ov?.hairStyle ?? 'none',
    beard: ov?.beard ?? 'none',
    beardColor: ov?.beardColor,
    facial: ov?.facial ?? defaultFacialFor(spec),
    hatStyle: ov?.hatStyle,
    furCollar: ov?.furCollar,
    scarfColor: ov?.scarfColor,
    thirdEye: ov?.thirdEye,
    auraStyle: ov?.auraStyle ?? defaultAuraFor(spec, attr),
  };
}
