// Ventilador: vento num corredor à frente. Cada máquina empurra o que ela mesma move; a parede corta.
import { MSG } from './network/protocol.js';
import { hasLineOfSight } from './physics.js';

const LENGTH = 9;
const HALF_WIDTH = 1.2;
const HEIGHT = 2.6;
const WIND_SPEED = 13;
// Força cheia até aqui; depois cai até zero no fim do corredor.
const FULL_REACH = 6;
// No ar o freio das teclas é fraco: o vento acelera o corpo direto.
const AIR_PUSH = 60;
// Quanto o vento acelera por segundo o que voa.
const PUSH_RATE = 30;
const SMOKE_SPEED = 3;
const FAN_EYE = 0.7;
const CHICKEN_SEND_SECONDS = 0.1;
const GUST_SECONDS = 0.45;

export const windOf = (fan) => ({ x: -Math.sin(fan.yaw), z: -Math.cos(fan.yaw) });

const fansOf = (game) => [...game.placed.items.values()].filter((item) => item.itemType === 'fan');

// O rumo e a força do vento no ponto, ou nada fora do corredor e atrás de parede.
function windAt(game, fan, point) {
  const wind = windOf(fan);
  const dx = point.x - fan.x, dz = point.z - fan.z;
  const ahead = dx * wind.x + dz * wind.z;
  if (ahead < 0 || ahead > LENGTH || Math.abs(dx * wind.z - dz * wind.x) > HALF_WIDTH) return null;
  if (point.y < fan.y - 0.5 || point.y > fan.y + HEIGHT) return null;
  if (!hasLineOfSight(fan.x, fan.y + FAN_EYE, fan.z, point.x, Math.max(point.y, fan.y + FAN_EYE), point.z,
    game.world.getColliders())) return null;
  const speed = WIND_SPEED * Math.min(1, (LENGTH - ahead) / (LENGTH - FULL_REACH));
  return { ...wind, speed };
}

export function applyFanPull(game, body, input, dt) {
  for (const fan of fansOf(game)) {
    const wind = windAt(game, fan, { x: body.x, y: body.y + 0.1, z: body.z });
    if (!wind) continue;
    input.pullX = (input.pullX ?? 0) + wind.x * wind.speed;
    input.pullZ = (input.pullZ ?? 0) + wind.z * wind.speed;
    if (body.grounded) continue;
    const push = gain(wind, { x: body.vx, z: body.vz }, AIR_PUSH * dt);
    body.vx += wind.x * push;
    body.vz += wind.z * push;
  }
}

// Quanto somar no rumo do vento, sem passar da força dele.
function gain(wind, velocity, step) {
  const along = velocity.x * wind.x + velocity.z * wind.z;
  return Math.max(0, Math.min(step, wind.speed - along));
}

function pushFlying(game, fan, dt) {
  for (const grenade of game.world.grenades.values()) {
    const wind = windAt(game, fan, grenade);
    if (!wind || grenade.stuck) continue;
    const push = gain(wind, { x: grenade.vx, z: grenade.vz }, PUSH_RATE * dt);
    grenade.vx += wind.x * push;
    grenade.vz += wind.z * push;
  }
  for (const rocket of game.world.rockets?.values?.() ?? []) {
    const wind = windAt(game, fan, rocket);
    if (!wind || rocket.disc) continue;
    const speed = rocket.speed || 0;
    const velocity = { x: rocket.vx ?? rocket.dx * speed, y: rocket.vy ?? rocket.dy * speed, z: rocket.vz ?? rocket.dz * speed };
    const push = gain(wind, velocity, PUSH_RATE * dt);
    game.world.redirectProjectile(rocket, velocity.x + wind.x * push, velocity.y, velocity.z + wind.z * push);
    const total = Math.hypot(rocket.vx, rocket.vy, rocket.vz) || 1;
    Object.assign(rocket, { speed: total, dx: rocket.vx / total, dy: rocket.vy / total, dz: rocket.vz / total });
  }
}

// A galinha é do host: ele a leva e avisa onde ela ficou.
function pushChickens(placed, fan, dt) {
  const { game } = placed;
  for (const item of [...placed.items.values()]) {
    const wind = item.itemType === 'chicken_bomb' && windAt(game, fan, item);
    if (!wind) continue;
    item.x += wind.x * wind.speed * dt;
    item.z += wind.z * wind.speed * dt;
    placed.moveBody(item, 0.3, 0.75);
    item.windSendIn = (item.windSendIn ?? 0) - dt;
    if (item.windSendIn > 0) continue;
    item.windSendIn = CHICKEN_SEND_SECONDS;
    const { id, x, y, z, yaw } = item;
    game.net.broadcastEvent({ type: MSG.PLACED_MOVE, id, point: { x, y, z }, yaw });
  }
}

function showGust(game, fan, dt) {
  fan.gustIn = (fan.gustIn ?? 0) - dt;
  if (fan.gustIn > 0) return;
  fan.gustIn = GUST_SECONDS;
  const wind = windOf(fan);
  const reach = 1.5 + Math.random() * 4;
  game.world.addWindBurst?.({ x: fan.x + wind.x * reach, y: fan.y + 0.9, z: fan.z + wind.z * reach }, 0.9, 0xbae6fd);
  game.audio.playSweep({ from: 260, to: 420, seconds: 0.4, type: 'sine', position: fan, volume: 0.05 });
}

// Em todas as máquinas, a cada passo.
export function stepFans(game, dt) {
  for (const fan of fansOf(game)) {
    pushFlying(game, fan, dt);
    for (const cloud of game._smokeClouds?.values() ?? []) {
      const wind = windAt(game, fan, cloud.point);
      if (wind) {
        const drift = SMOKE_SPEED * (wind.speed / WIND_SPEED) * dt;
        cloud.point = { x: cloud.point.x + wind.x * drift, y: cloud.point.y, z: cloud.point.z + wind.z * drift };
      }
    }
    if (game.isHost) pushChickens(game.placed, fan, dt);
    showGust(game, fan, dt);
  }
}
