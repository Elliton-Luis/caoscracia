// O que os objetos colocados fazem com quem anda: o Muro expulsa e a Cama Elástica lança.
import { PLAYER } from './config.js';
import { getRampHeightAt } from './physics.js';
import { bodyTouchesBox, PLACED_TYPES } from './placed_item_shapes.js';
import { getRampCeilingOver } from './ramp_solid.js';

const LAUNCH_SPEED = 15;
// Cobre o pequeno quique da aterrissagem sem lançar de novo quem já está subindo.
const MAX_LANDING_SPEED = 5;
const CONTACT_SLACK = 0.01;
const STEP_HEIGHT = 0.42;

export function launchFromTrampolines(body, items) {
  for (const item of items) {
    if (item.itemType !== 'trampoline') continue;
    const { half } = PLACED_TYPES.trampoline;
    const above = body.y - item.y;
    if (Math.abs(body.x - item.x) > half || Math.abs(body.z - item.z) > half) continue;
    if (above < -0.1 || above > 0.4 || (body.vy || 0) > MAX_LANDING_SPEED) continue;
    body.vy = LAUNCH_SPEED;
    body.grounded = false;
  }
}

// Ninguém fica dentro do Muro: sai pelo lado em que está, pelo outro lado ou por cima.
// Devolve os Muros sem saída nenhuma.
export function ejectFromWalls(body, walls, colliders, arenaHalf, radius = PLAYER.RADIUS, height = PLAYER.HEIGHT) {
  const trapping = [];
  for (const box of walls) {
    if (!bodyTouchesBox(body, box, radius - CONTACT_SLACK, height)) continue;
    const axis = box.maxX - box.minX < box.maxZ - box.minZ ? 'x' : 'z';
    const min = axis === 'x' ? box.minX : box.minZ;
    const max = axis === 'x' ? box.maxX : box.maxZ;
    const velocity = axis === 'x' ? 'vx' : 'vz';
    const side = Math.sign(body[axis] - (min + max) / 2) || -Math.sign(body[velocity] || 0) || 1;
    const here = { x: body.x, y: body.y, z: body.z };
    const exit = [side, -side]
      .map((direction) => ({ ...here, [axis]: direction > 0 ? max + radius : min - radius }))
      .concat({ ...here, y: box.maxY })
      .find((spot) => isFreeSpot(spot, colliders, arenaHalf, radius, height));
    if (!exit) trapping.push(box);
    else if (exit.y !== body.y) Object.assign(body, { y: exit.y, vy: 0 });
    else Object.assign(body, { x: exit.x, z: exit.z, [velocity]: 0 });
  }
  return trapping;
}

export function isFreeSpot(spot, colliders, arenaHalf, radius, height) {
  if (Math.abs(spot.x) > arenaHalf - radius + CONTACT_SLACK || Math.abs(spot.z) > arenaHalf - radius + CONTACT_SLACK) return false;
  if (colliders.some((box) => box.maxY - spot.y > STEP_HEIGHT && bodyTouchesBox(spot, box, radius - CONTACT_SLACK, height))) return false;
  return !(colliders.ramps ?? []).some((ramp) => isInsideRamp(spot, ramp, radius, height));
}

function isInsideRamp(spot, ramp, radius, height) {
  const x = Math.max(ramp.minX, Math.min(ramp.maxX, spot.x));
  const z = Math.max(ramp.minZ, Math.min(ramp.maxZ, spot.z));
  if (Math.hypot(spot.x - x, spot.z - z) >= radius || spot.y >= getRampHeightAt(ramp, x, z) - STEP_HEIGHT) return false;
  const ceiling = getRampCeilingOver(ramp, spot.x, spot.z, radius);
  return ceiling === null || spot.y + height > ceiling;
}
