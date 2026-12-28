// Batida do Raio do Caos: o host acompanha o empurrado pelas posições que tem e fere quem bate.
import { isPinned } from './chaos_laser_contact.js';
import { WEAPONS } from './config.js';
import { areAllies } from './teams.js';

const SLAM_WINDOW_MS = 1500;
const MIN_FLIGHT = 3;
const FULL_FLIGHT = 20;
const MIN_DAMAGE = 40;
const MAX_DAMAGE = 80;
// Entre dois passos do host, um salto maior que isto é teleporte.
const TELEPORT_DISTANCE = 20;

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const positionOf = ({ x, y, z }) => ({ x, y, z });

// Um voo por vez: o pulso no meio dele só renova o prazo. Depois da batida, só quem se soltou voa de novo.
// `isFree` falso: o voo começa encostado, e só um toque novo conta como batida.
export function trackLaserFlight(game, attackerId, victim, isFree) {
  const flights = (game._beamFlights ??= new Map());
  const flight = flights.get(victim.id);
  const now = game._gameTimeMs;
  if (flight?.hasSlammed && !isFree) return;
  if (flight && !flight.hasSlammed && now - flight.pulsedAt <= SLAM_WINDOW_MS) {
    Object.assign(flight, { attackerId, pulsedAt: now });
    return;
  }
  flights.set(victim.id, { attackerId, pulsedAt: now, hasSlammed: false,
    isTouching: !isFree, origin: positionOf(victim), last: positionOf(victim) });
}

function slam(game, victim, flight) {
  const attacker = game.players.get(flight.attackerId);
  if (!attacker || areAllies(attacker, victim) || victim.spawnProtectionTimer > 0) return;
  const share = Math.min(1, (distance(victim, flight.origin) - MIN_FLIGHT) / (FULL_FLIGHT - MIN_FLIGHT));
  // O efeito sai antes do dano: depois da morte ele não aparece.
  game._emitOddWeaponEffect({ kind: 'beam_slam', targetId: victim.id, weaponId: 'chaos_laser' });
  game._hostProcessHit(attacker.id, victim.id, Math.round(MIN_DAMAGE + (MAX_DAMAGE - MIN_DAMAGE) * share),
    false, false, 'chaos_laser');
}

// O voo acaba no primeiro toque. A distância vale nesse instante: subir colado na parede não conta.
function checkImpact(game, victim, flight) {
  const isTouching = isPinned(game, victim);
  const hasImpact = isTouching && !flight.isTouching;
  flight.isTouching = isTouching;
  if (!hasImpact) return;
  flight.hasSlammed = true;
  if (distance(victim, flight.origin) >= MIN_FLIGHT) slam(game, victim, flight);
}

export function stepLaserSlams(game) {
  if (game._matchEnded) return;
  for (const [victimId, flight] of game._beamFlights ?? []) {
    const victim = game.players.get(victimId);
    const isExpired = game._gameTimeMs - flight.pulsedAt > SLAM_WINDOW_MS && !flight.hasSlammed;
    if (!victim?.alive || isExpired || distance(victim, flight.last) > TELEPORT_DISTANCE) {
      game._beamFlights.delete(victimId);
      continue;
    }
    flight.last = positionOf(victim);
    if (!flight.hasSlammed) checkImpact(game, victim, flight);
  }
}

export function showLaserSlam(game, victim) {
  const center = { x: victim.x, y: victim.y + 0.9, z: victim.z };
  game.world.addImpactSparks(center, null, WEAPONS.chaos_laser.tracerColor, 24);
  game.world.addImpactSparks(center, null, 0x22d3ee, 12);
  game.audio.playExplosion(false, victim === game.localPlayer ? null : center);
}
