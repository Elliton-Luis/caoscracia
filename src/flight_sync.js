// O host decide o voo: manda ponto e direção a cada quicada e a cada décimo de segundo, e o fim.
import { showBounce } from './bounce_flight.js';
import { MSG } from './network/protocol.js';

const SYNC_SECONDS = 0.1;
const AXES = ['x', 'y', 'z'];

const round = (vector) => ({ x: +vector.x.toFixed(3), y: +vector.y.toFixed(3), z: +vector.z.toFixed(3) });
const isVector = (v) => AXES.every((axis) => Number.isFinite(v?.[axis]));

export function publishBounce(game, flight, point) {
  showBounce(game, point, flight.ownerId);
  flight.bounced = round(point);
}

export function publishFlight(game, flight, dt) {
  if (!game.isHost) return;
  flight.sinceSync = (flight.sinceSync ?? SYNC_SECONDS) + dt;
  if (!flight.bounced && flight.sinceSync < SYNC_SECONDS) return;
  flight.step = ((flight.step ?? 0) + 1) & 0xffff;
  const effect = { kind: 'fight_flight', id: flight.id, ownerId: flight.ownerId, step: flight.step,
    position: round(flight.position), direction: round(flight.direction), returning: flight.returning,
    speed: flight.speed };
  // A quicada é confiável; a correção periódica pode se perder.
  if (flight.bounced || !game.net.broadcastFlight) {
    game._emitOddWeaponEffect({ ...effect, ...(flight.bounced ? { bounced: flight.bounced } : {}) });
  } else game.net.broadcastFlight({ type: MSG.WEAPON_EFFECT, ...effect });
  flight.sinceSync = 0;
  flight.bounced = null;
}

export function publishEnd(game, flight, expired) {
  if (game.isHost) {
    game._emitOddWeaponEffect({ kind: 'fight_flight_end', id: flight.id, ownerId: flight.ownerId,
      point: round(flight.position), expired });
  }
}

// No convidado: o voo local segue o do host. `startReturn` prepara a volta que o host já começou.
export function followHost(game, flight, effect, startReturn) {
  if (!isVector(effect.position) || !isVector(effect.direction)) return;
  if (isVector(effect.bounced)) showBounce(game, effect.bounced, flight.ownerId);
  // Os dois canais não têm ordem entre si: correção mais velha que a última não puxa o voo para trás.
  if (Number.isFinite(effect.step)) {
    if (flight.lastStep !== undefined && ((effect.step - flight.lastStep) & 0xffff) > 0x8000) return;
    flight.lastStep = effect.step;
  }
  if (effect.returning && !flight.returning) startReturn(flight, effect.speed);
  Object.assign(flight.position, effect.position);
  Object.assign(flight.direction, effect.direction);
  if (Number.isFinite(effect.speed)) flight.speed = effect.speed;
}

// O brilho de quem não conseguiu voltar.
export function showExpired(game, point) {
  if (!isVector(point)) return;
  game.world.addImpactSparks(point, null, 0xffffff, 18);
  game.audio.playBounce(point);
}
