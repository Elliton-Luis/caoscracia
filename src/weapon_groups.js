// Categorias de armas que a sala liga e desliga. Não conhece DOM, rede nem Three.js.
import { WEAPONS, WEAPON_CATEGORIES } from './config.js';

const LISTED = {
  rifles: ['smg', 'ak47', 'm4', 'm4a1', 'p90', 'lmg', 'famas', 'minigun', 'uzi'],
  snipers: ['sniper', 'dmr', 'lever_rifle', 'crossbow', 'compound_bow', 'railgun', 'gauss'],
  shotguns: ['shotgun', 'auto_shotgun', 'double_barrel', 'shorty'],
  pistols: ['revolver', 'deagle', 'pistol9mm', 'burst_pistol', 'plasma_pistol', 'throwing_knives'],
  explosives: ['bazooka', 'rpg', 'grenade_launcher', 'recursion_launcher', 'heavy_mortar', 'mortar_pistol',
    'flare_pistol', 'flamethrower'],
};
const WEIRD_MELEE = ['spring_staff', 'boomerang', 'riot_shield', 'stop_sign', 'spring_umbrella', 'cast_iron_pan',
  'plunger', 'pizza_cutter', 'broken_keytar'];
// Preenchem os espaços Pequena e Branca que ficam sem arma.
const ALWAYS_AVAILABLE = ['pistol9mm', 'knife'];
const GROUPLESS_OBJECTIVES = ['gungame', 'bizarre'];

const listed = new Set(Object.values(LISTED).flat());
const plainMelee = WEAPON_CATEGORIES.melee.filter((id) => !WEIRD_MELEE.includes(id));
// O que não foi citado, inclusive arma nova, é maluco.
const weird = Object.keys(WEAPONS).filter((id) => !listed.has(id) && !plainMelee.includes(id));

export const WEAPON_GROUPS = {
  rifles: { label: 'Rifles e metralhadoras', weapons: LISTED.rifles },
  snipers: { label: 'Precisão', weapons: LISTED.snipers },
  shotguns: { label: 'Escopetas', weapons: LISTED.shotguns },
  pistols: { label: 'Pistolas', weapons: LISTED.pistols },
  explosives: { label: 'Explosivas e fogo', weapons: LISTED.explosives },
  melee: { label: 'Brancas comuns', weapons: plainMelee },
  weird: { label: 'Malucas', weapons: weird },
};

export const WEIRD_UTILITIES = ['frog_mine', 'trampoline', 'decoy', 'sticky_grenade', 'bubble', 'chicken_bomb',
  'impulse', 'vortex', 'cow_drop',
  'banana_peel', 'fan', 'swap_grenade', 'portal'];

const ALL_GROUPS = Object.keys(WEAPON_GROUPS);

export const groupOf = (weaponId) => ALL_GROUPS.find((id) => WEAPON_GROUPS[id].weapons.includes(weaponId)) ?? null;

export const hasPrimaryWeapon = (groupId) =>
  WEAPON_GROUPS[groupId].weapons.some((id) => WEAPON_CATEGORIES.primary.includes(id) && !WEAPONS[id].secret);

// Lista estranha ou sem arma Grande vale "todas ligadas".
export function normalizeWeaponGroups(list) {
  if (!Array.isArray(list) || !list.every((id) => ALL_GROUPS.includes(id)) || !list.some(hasPrimaryWeapon)) {
    return [...ALL_GROUPS];
  }
  return ALL_GROUPS.filter((id) => list.includes(id));
}

export function listHiddenWeapons(groups) {
  const enabled = normalizeWeaponGroups(groups);
  const hidden = ALL_GROUPS.filter((id) => !enabled.includes(id)).flatMap((id) => WEAPON_GROUPS[id].weapons);
  return new Set(hidden.filter((id) => !ALWAYS_AVAILABLE.includes(id)));
}

export const ignoresWeaponGroups = (objective) => GROUPLESS_OBJECTIVES.includes(objective);

// Separa os ids de uma aba pelas categorias, na ordem da tela.
export function splitByGroup(weaponIds) {
  return ALL_GROUPS
    .map((id) => ({ label: WEAPON_GROUPS[id].label, weapons: weaponIds.filter((weaponId) => groupOf(weaponId) === id) }))
    .filter((group) => group.weapons.length > 0);
}

export function describeRoomWeapons(objective, groups) {
  if (objective === 'bizarre') return 'Armas sorteadas a cada vida';
  if (ignoresWeaponGroups(objective)) return '';
  const enabled = normalizeWeaponGroups(groups);
  const names = enabled.length === ALL_GROUPS.length
    ? 'todas as categorias' : enabled.map((id) => WEAPON_GROUPS[id].label).join(' · ');
  return `Armas da sala: ${names}`;
}
