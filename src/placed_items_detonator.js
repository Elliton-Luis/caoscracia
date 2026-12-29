// A tecla da C4: detona em vez de arremessar enquanto a C4 do jogador existe.
import { MSG } from './network/protocol.js';
import { explodeItem } from './placed_items_damage.js';
import { handsBusy } from './stun.js';

const C4_ARM_MS = 500;
// O pedido do convidado chega com a variação da rede.
const C4_HOST_ARM_MS = 450;

const findC4 = (placed, ownerId) =>
  [...placed.items.values()].find((item) => item.itemType === 'c4' && item.ownerId === ownerId);

const findFlyingC4 = (placed, ownerId) =>
  [...(placed.game.world?.grenades?.values?.() ?? [])].find((g) => g.grenadeType === 'c4' && g.ownerId === ownerId);

const hasC4 = (placed, ownerId) => Boolean(findC4(placed, ownerId) || findFlyingC4(placed, ownerId));

// Devolve true quando a tecla é da detonação, mesmo cedo demais para explodir.
export function pressDetonator(placed, grenadeId) {
  const { game } = placed;
  const localId = game.localPlayer.id;
  if (grenadeId !== 'c4' || !hasC4(placed, localId)) return false;
  const thrownAt = game._lastUtilityThrowAt.get('c4') ?? -Infinity;
  if (game._gameTimeMs - thrownAt < C4_ARM_MS) return true;
  if (game.isHost) detonateC4(placed, localId);
  else game.net.broadcastEvent({ type: MSG.PLACED_DETONATE });
  return true;
}

export function detonateC4(placed, ownerId) {
  const { game } = placed;
  const owner = game.players.get(ownerId);
  if (!owner?.alive || handsBusy(owner, game._gameTimeMs) || game._matchEnded) return;
  if (game._chaosEffects.forcedWeapon || game.objective.limitsWeapons || game.coup.blocksActions) return;
  const item = findC4(placed, ownerId);
  if (item) {
    if (game._gameTimeMs - (item.thrownAt ?? -Infinity) < C4_HOST_ARM_MS) return;
    placed.remove(item.id);
    explodeItem(placed, item, ownerId, { x: item.x, y: item.y, z: item.z });
    return;
  }
  const flying = findFlyingC4(placed, ownerId);
  if (flying && flying.age * 1000 >= C4_HOST_ARM_MS) explodeInFlight(placed, flying, ownerId);
}

export function explodeInFlight(placed, grenade, attackerId) {
  const { id, grenadeType, ownerId, x, y, z } = grenade;
  placed.game.world.removeGrenade(id);
  explodeItem(placed, { id, itemType: grenadeType, ownerId }, attackerId, { x, y, z });
}

export function updateDetonatorHud(placed) {
  const local = placed.game.localPlayer;
  const ready = Boolean(local?.alive && hasC4(placed, local.id));
  if (ready === placed.detonatorReady) return;
  placed.detonatorReady = ready;
  placed.game.ui.setDetonatorReady?.(ready);
}
