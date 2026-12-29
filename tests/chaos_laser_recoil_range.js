// Estande da task 60, sobre o do laser. O atirador está em [0, 0], olho a 1,6 m, e o rival longe.
import { laser, seconds } from './chaos_laser_range.js';

export async function solo(t, id) {
  const game = await laser(t, id);
  game.floor();
  game.put(game.targetId, 20, -20);
  return game;
}

export const me = (game) => game.body(game.shooterId);
export const down = (game) => game.aim(0, 0, me(game).z - 0.001);
export const diagonal = (game) => game.aim(0, 0, -1.6);
export const tap = (game) => game.frames(1, { [game.shooterId]: { fire: true } });
export const still = (game) => Math.hypot(me(game).vx, me(game).vy, me(game).vz) < 0.5;

// Maior altura dos pés enquanto o voo dura; "held" são as teclas de quem atira.
export function fly(game, time, held = {}) {
  let highest = me(game).y;
  game.frames(seconds(time), { [game.shooterId]: held }, () => { highest = Math.max(highest, me(game).y); });
  return highest;
}

// Parede com a face a "distance" m à frente, e um toque na horizontal.
export function atWall(game, distance) {
  game.wall({ x: [-3, 3], z: [-distance - 1, -distance] });
  game.aim(0, 1.6, -distance);
  tap(game);
}
