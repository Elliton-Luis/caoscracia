// Task 73: no arremesso reto, a ponta do voo fica a no máximo 1 m além do alcance.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS } from '../src/config.js';
import { apart, lone, ROLES, tracker } from './boomerang_bounce_range.js';
import { arena, skill } from './pack_weapons_6_range.js';

// O Lança-Bumerangues vai até 20 m (task 68); o alcance do arremesso está na ficha.
const WEAPONS_UNDER_TEST = [
  ['Lança-Bumerangues', 20, async (t, id) => {
    const game = await lone(t, id);
    game.aim(0, 1.6, -30);
    return { ...game, toss: () => game.track.fire() };
  }],
  ['Bumerangue de arremesso', WEAPONS.boomerang.skill.range, async (t, id) => {
    const game = await arena(t, id, 'boomerang', { distance: 10 });
    game.put(game.targetId, 25, 25);
    game.aim(0, 1.6, -30);
    game.frames(2);
    const track = tracker(game);
    return { ...game, track, toss: () => skill(game, id) };
  }],
];

for (const [role, id] of ROLES) {
  for (const [name, range, build] of WEAPONS_UNDER_TEST) {
    test(`T-73 alcance: o ${name} do ${role} vai a ${range} m, vira com no máximo 1 m a mais e volta`, async (t) => {
      const game = await build(t, id);
      game.toss();
      game.track.run(5);
      for (const peer of game.peers) {
        const [path] = game.track.paths(peer);
        const far = Math.max(...path.map((p) => apart(p, { x: 0, z: 0 })));
        assert.ok(far >= range - 1.5, `${peer.id}: só chegou a ${far.toFixed(1)} m`);
        assert.ok(far <= range + 1, `${peer.id}: foi a ${far.toFixed(1)} m`);
        assert.equal(game.track.air(peer), 0, `${peer.id}: ainda no ar`);
        assert.ok(apart(path.at(-1), { x: 0, z: 0 }) < 2.5, `${peer.id}: acabou em ${path.at(-1).z.toFixed(1)}`);
      }
    });
  }
}
