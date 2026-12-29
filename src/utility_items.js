// Ligação das utilitárias da task 70 com o resto do jogo: passo, teclas e avisos.
import { applyBananaSlip, applySlide, stepBanana } from './banana_peel.js';
import { applyFanPull, stepFans } from './fan.js';
import { clearPortals, stepPendingPortals, stepPortal } from './portal.js';
import { detonateSwap } from './swap_grenade.js';
import { areAllies } from './teams.js';
import { applyUtilityCooldown, applyWarp } from './utility_warp.js';

const STEPS = { banana_peel: (placed, item) => stepBanana(placed, item, areAllies), fan: null,
  portal: stepPortal };

// No host: o que a pessoa deixou some quando ela morre ou sai.
export function stepUtilityItem(placed, item, dt) {
  if (!(item.itemType in STEPS)) return;
  const owner = placed.game.players.get(item.ownerId);
  item.ownerDeaths ??= owner?.deaths;
  if (!owner?.alive || owner.deaths !== item.ownerDeaths) placed.remove(item.id);
  else STEPS[item.itemType]?.(placed, item, dt);
}

export function stepUtilities(game, dt) {
  stepFans(game, dt);
  if (game.isHost && !game._matchEnded) stepPendingPortals(game);
}

export const clearUtilities = (game) => clearPortals(game);

// No host: a utilitária que age ao explodir, sem dano.
export function detonateUtility(game, grenade, point) {
  if (grenade.grenadeType !== 'swap_grenade') return false;
  detonateSwap(game, grenade, point);
  return true;
}

export function applyUtilityInput(game, body, input, dt) {
  applyFanPull(game, body, input, dt);
  applySlide(game, body, input);
}

export const UTILITY_EFFECTS = { fight_banana: applyBananaSlip, fight_warp: applyWarp,
  fight_cooldown: applyUtilityCooldown };
