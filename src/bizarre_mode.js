// Só Bizarrice: o host sorteia armas malucas a cada vida; todos equipam o que ele avisou.
import { UTILITY_IDS, WEAPONS, WEAPON_CATEGORIES } from './config.js';
import { WEAPON_GROUPS, WEIRD_UTILITIES } from './weapon_groups.js';

const SLOTS = ['primary', 'secondary', 'melee'];

const pick = (pool, random) => pool[Math.floor(random() * pool.length)];

// Sem o Raio do Caos (arma secreta) e sem repetir a arma da vida anterior.
export function drawBizarreKit(previous = null, random = Math.random) {
  const loadout = {};
  for (const slot of SLOTS) {
    loadout[slot] = pick(WEAPON_GROUPS.weird.weapons.filter((id) => WEAPON_CATEGORIES[slot].includes(id) &&
      !WEAPONS[id].secret && id !== previous?.loadout[slot]), random);
  }
  const pool = WEIRD_UTILITIES.filter((id) => UTILITY_IDS.includes(id));
  const first = pick(pool, random);
  const second = pick(pool.filter((id) => id !== first), random);
  return { life: (previous?.life ?? 0) + 1, loadout, utilities: [first, second] };
}

export const findKit = (state, playerId) => state?.kits?.find(([id]) => id === playerId)?.[1] ?? null;

// Rodada do host. A vitória é por eliminações, como no Mata-mata: não há pontos próprios.
export class BizarreRound {
  constructor() {
    this.kits = new Map();
    this.winnerId = null;
  }

  addPlayer(id) {
    if (!this.kits.has(id)) this.draw(id);
  }

  removePlayer(id) {
    this.kits.delete(id);
  }

  draw(id) {
    this.kits.set(id, drawBizarreKit(this.kits.get(id)));
  }

  score() {
    return 0;
  }

  recordKill() {
    return false;
  }

  snapshot() {
    return { objective: 'bizarre', scores: [], leaderId: null, winnerId: null, kits: [...this.kits] };
  }
}

export function equipBizarreKit(game, player, kit) {
  // O sorteio escreve no loadout; a escolha da pessoa volta na próxima partida.
  player.ownLoadout ??= { ...player.loadout };
  Object.assign(player.loadout, kit.loadout);
  const weaponId = kit.loadout.primary;
  if (player !== game.localPlayer) {
    if (player.weaponId !== weaponId) player.setWeaponModel(weaponId);
    return;
  }
  game._pendingWeaponChoice = null;
  game.activeLoadoutSlot = 'primary';
  game.equippedUtilities = [...kit.utilities];
  game.weapon.reset();
  if (game.weapon.config.id !== weaponId || player.weaponId !== weaponId) game._switchLocalWeapon(weaponId);
  game.ui.updateLoadoutDisplay(game.loadout, 'primary', game.equippedUtilities);
  game.ui.updateGrenadeCooldowns(game._grenadeCooldowns, Boolean(game._chaosEffects.infiniteAmmo), game.equippedUtilities);
  game.ui.updateWeapon(game.weapon.hudAmmo, false, 0, game.weapon.hudReserve);
}
