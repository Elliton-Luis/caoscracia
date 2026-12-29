// Granada Cola-Tudo: o host escolhe em quem ou onde ela gruda; todas as máquinas a seguram no lugar.
import { isCloakedFromView } from './cloak.js';
import { PLAYER } from './config.js';
import { MSG } from './network/protocol.js';
import { bodyScaleOf } from './shrink.js';
import { areAllies } from './teams.js';

export const STICKY_ID = 'sticky_grenade';
export const STICKY_FUSE = 2;
const TOUCH_SLACK = 0.2;
const CARRY_HEIGHT = 0.95;
const CARRY_GAP = 0.08;
const SWEEP_STEP = 0.2;

export const isCarried = (grenade) => Boolean(grenade.stuck?.playerId);

// Primeiro rival vivo no caminho deste passo.
function findTouchedPlayer(game, grenade) {
  const from = grenade.from ?? grenade;
  const owner = game.players.get(grenade.ownerId);
  const length = Math.hypot(grenade.x - from.x, grenade.y - from.y, grenade.z - from.z);
  const steps = Math.max(1, Math.ceil(length / SWEEP_STEP));
  for (let i = 1; i <= steps; i++) {
    const at = (axis) => from[axis] + (grenade[axis] - from[axis]) * (i / steps);
    const x = at('x'), y = at('y'), z = at('z');
    for (const player of game.players.values()) {
      if (!player.alive || player.id === grenade.ownerId || areAllies(owner, player)) continue;
      const scale = bodyScaleOf(player);
      if (Math.hypot(x - player.x, z - player.z) <= PLAYER.RADIUS * scale + TOUCH_SLACK && y >= player.y - 0.1 &&
          y <= player.y + PLAYER.HEIGHT * scale + 0.15 && !game.world.isShieldedFrom(from, player)) {
        return { player, side: Math.atan2(x - player.x, z - player.z) - player.yaw };
      }
    }
  }
  return null;
}

function carry(grenade, player) {
  const angle = player.yaw + grenade.stuck.side;
  const scale = bodyScaleOf(player);
  const reach = PLAYER.RADIUS * scale + CARRY_GAP;
  grenade.x = player.x + Math.sin(angle) * reach;
  grenade.y = player.y + CARRY_HEIGHT * scale;
  grenade.z = player.z + Math.cos(angle) * reach;
  grenade.group.position.set(grenade.x, grenade.y, grenade.z);
}

// O pavio só reinicia na primeira vez que gruda.
function attach(grenade, stuck) {
  grenade.stuck = stuck;
  if (!grenade.armed) grenade.fuse = STICKY_FUSE;
  grenade.armed = true;
}

function announce(game, grenade) {
  const { id, x, y, z, fuse, ownerId } = grenade;
  const { playerId, side } = grenade.stuck;
  game.net.broadcastEvent({ type: MSG.GRENADE_STICK, id, ownerId, playerId, side, fuse, point: { x, y, z } });
}

// Convidado: segue o que o host decidiu.
export function receiveStick(game, { id, ownerId, playerId, side, fuse, point }) {
  if (![point?.x, point?.y, point?.z, fuse].every(Number.isFinite)) return;
  const grenade = game.world.grenades.get(id) ?? game.world.spawnGrenade({
    id, shooterId: ownerId, grenadeType: STICKY_ID, origin: point, velocity: { x: 0, y: 0, z: 0 }, fuse, color: 0xd946ef,
  });
  Object.assign(grenade, point, { vx: 0, vy: 0, vz: 0, stuck: { playerId, side }, armed: true, fuse });
  grenade.group.position.set(point.x, point.y, point.z);
}

function stepGrenade(game, grenade) {
  if (game.isHost && !grenade.stuck) {
    const hit = findTouchedPlayer(game, grenade);
    if (hit) attach(grenade, { playerId: hit.player.id, side: hit.side });
    else if (grenade.touched) attach(grenade, { playerId: null, side: 0 });
    if (grenade.stuck) {
      if (hit) carry(grenade, hit.player);
      announce(game, grenade);
    }
    return;
  }
  if (!isCarried(grenade)) return;
  const player = game.players.get(grenade.stuck.playerId);
  if (player?.alive) carry(grenade, player);
  else grenade.stuck.playerId = null;
}

function updateCountdown(placed, carried) {
  const seconds = carried.length ? Math.max(0, Math.ceil(Math.min(...carried) * 10) / 10) : null;
  if (seconds === placed.stickySeconds) return;
  placed.stickySeconds = seconds;
  placed.game.ui.setStickyCountdown?.(seconds);
}

export function stepStickyGrenades(placed) {
  const { game } = placed;
  const local = game.localPlayer;
  const carried = [];
  for (const grenade of game.world?.grenades?.values?.() ?? []) {
    if (grenade.grenadeType !== STICKY_ID) continue;
    stepGrenade(game, grenade);
    // Presa em quem está camuflado, a granada entregaria o lugar. Continua acertável.
    const carrier = isCarried(grenade) ? game.players.get(grenade.stuck.playerId) : null;
    if (grenade.group) grenade.group.visible = !isCloakedFromView(game, carrier);
    if (local?.alive && grenade.stuck?.playerId === local.id) carried.push(grenade.fuse);
  }
  updateCountdown(placed, carried);
}

export function clearStickyGrenades(placed) {
  for (const grenade of [...(placed.game.world?.grenades?.values?.() ?? [])]) {
    if (grenade.grenadeType === STICKY_ID) placed.game.world.removeGrenade(grenade.id);
  }
  updateCountdown(placed, []);
}

// Quem carrega a granada recebe a explosão no centro do corpo.
export function findStickyBlastPoint(game, grenade, point) {
  const player = isCarried(grenade) && game.players.get(grenade.stuck.playerId);
  return player?.alive ? { x: player.x, y: player.y + 0.9 * bodyScaleOf(player), z: player.z } : point;
}
