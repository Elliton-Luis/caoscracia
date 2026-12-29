// Ajudas do ricochete (task 63): parede lateral em x = 5 devolve o tiro mirado em [10, -8] para [0, -8].
import assert from 'node:assert/strict';
import { laser } from './chaos_laser_range.js';

export const RIGHT = { x: [5, 6], z: [-28, 2] };
export const LEFT = { x: [-6, -5], z: [-28, 2] };

export async function banked(t, id, { walls = [RIGHT], rival = -8, image = 10, height = 1.2 } = {}) {
  const game = await laser(t, id);
  for (const box of walls) game.wall(box);
  game.put(game.targetId, 0, rival);
  game.heal();
  game.aim(image, height, rival);
  return game;
}

export const fire = (game) => {
  game.frames(1, { [game.shooterId]: { fire: true } });
  game.frames(1);
  return game.body(game.targetId);
};

export function assertUntouched(game, z = -8) {
  const body = game.body(game.targetId);
  assert.ok(Math.hypot(body.vx, body.vz) < 0.01 && Math.hypot(body.x, body.z - z) < 0.01,
    `empurrado: ${body.vx}, ${body.vz} em ${body.x}, ${body.z}`);
  assert.equal(game.health(), 100);
}
