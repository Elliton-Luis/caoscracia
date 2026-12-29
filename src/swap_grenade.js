// Granada Troca-Troca: quem jogou e o rival mais perto da explosão trocam de lugar.
import { BUBBLE_RADIUS } from './bubble_shell.js';
import { GRENADES } from './config.js';
import { isClear } from './chaos_laser_deflect.js';
import { MSG } from './network/protocol.js';
import { bodyScaleOf } from './shrink.js';
import { areAllies } from './teams.js';
import { isSafeSpot, setUtilityCooldown, warpPlayer } from './utility_warp.js';

const COLOR = 0xc084fc;

const chestOf = (player) => ({ x: player.x, y: player.y + 0.9 * bodyScaleOf(player), z: player.z });

const distanceBetween = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

const isInBubble = (game, player) =>
  [...(game.world.bubbles?.values() ?? [])].some((center) => distanceBetween(center, chestOf(player)) <= BUBBLE_RADIUS);

const isCarrier = (game, player) => [game.flagRound?.carrierId, game.coup.round?.carrierId].includes(player.id);

const canSwap = (game, player) => Boolean(player?.alive) && !(player.spawnProtectionTimer > 0) &&
  !player.cloakInvisible && !isInBubble(game, player) && !isCarrier(game, player);

function findRival(game, owner, point) {
  const inReach = [...game.players.values()].filter((player) => player !== owner && !areAllies(owner, player) &&
    canSwap(game, player) && distanceBetween(point, chestOf(player)) <= GRENADES.swap_grenade.radius &&
    isClear(game, point, chestOf(player)));
  return inReach.sort((a, b) => distanceBetween(point, chestOf(a)) - distanceBetween(point, chestOf(b)))[0];
}

function swapPlaces(game, owner, rival) {
  const ownerSpot = { x: owner.x, y: owner.y, z: owner.z };
  const rivalSpot = { x: rival.x, y: rival.y, z: rival.z };
  // Ou os dois trocam, ou ninguém sai do lugar.
  if (!isSafeSpot(game, rivalSpot, owner) || !isSafeSpot(game, ownerSpot, rival)) return false;
  const still = { x: 0, z: 0 };
  warpPlayer(game, owner, rivalSpot, still, COLOR);
  warpPlayer(game, rival, ownerSpot, still, COLOR);
  return true;
}

export function detonateSwap(game, grenade, point) {
  const owner = game.players.get(grenade.ownerId ?? grenade.shooterId);
  // A explosão aparece mesmo que ninguém troque.
  const event = { type: MSG.GRENADE_EXPLODE, id: grenade.id, grenadeType: 'swap_grenade', point, color: COLOR,
    radius: GRENADES.swap_grenade.radius };
  game._applyGrenadeExplode(event);
  game.net.broadcastEvent(event);
  if (!owner?.alive || game._matchEnded) return;
  const rival = canSwap(game, owner) ? findRival(game, owner, point) : null;
  const swapped = rival ? swapPlaces(game, owner, rival) : false;
  // Sem rival, a recarga vale a metade.
  if (!swapped) setUtilityCooldown(game, owner.id, 'swap_grenade', Math.max(0, GRENADES.swap_grenade.cooldown / 2 - (grenade.age || 0)));
}

export function showSwap(game, { point }) {
  game.world.addWindBurst?.(point, GRENADES.swap_grenade.radius, COLOR);
  game.world.addImpactSparks(point, null, COLOR, 24);
  game.audio.playSweep({ from: 1100, to: 220, seconds: 0.35, type: 'square', position: point, volume: 0.1 });
}
