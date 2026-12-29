// Ajudas do Aspirador (task 65).
import { sentOf } from './fake_party_game.js';
import { MSG, ready, seconds, skill } from './fight_changers_range.js';

export async function vac(t, id) {
  const game = await ready(t, id, 'vacuum_gun');
  game.put(game.targetId, 20, 0);
  game.aim(0, 1.2, -6);
  game.frames(2);
  const booms = () => sentOf(game.peers[0], MSG.GRENADE_EXPLODE).length;
  return { ...game, booms };
}

export const suck = (game, time, id = game.shooterId) => {
  game.frames(seconds(time), { [id]: { fire: true } });
  game.frames(3);
};
export const spit = (game, id = game.shooterId) => { skill(game, id); game.frames(2); };
export const out = (game) => [...game.peers[0].game.world.grenades.values()];
