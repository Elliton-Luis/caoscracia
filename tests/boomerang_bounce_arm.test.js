// Task 73, comportamentos 1 a 5 no Bumerangue de arremesso (botão direito).
import assert from 'node:assert/strict';
import test from 'node:test';
import { player } from './fake_party_game.js';
import { apart, clean, ROLES, span, tracker } from './boomerang_bounce_range.js';
import { arena, skill } from './pack_weapons_6_range.js';

async function thrown(t, id) {
  const game = await arena(t, id, 'boomerang', { distance: 10 });
  game.put(game.targetId, 25, 25);
  game.aim(0, 1.3, -30);
  game.frames(2);
  const track = tracker(game);
  const toss = () => { skill(game, id); track.run(1 / 16); };
  const inHand = () => player(game.peerOf(id), id).viewmodelWeapon.visible;
  return { ...game, track, toss, inHand };
}

for (const [role, id] of ROLES) {
  for (const [name, walls, when, move] of [
    ['uma parede na ida', [{ x: [-6, 6], z: [-10, -9.6] }], 0, null],
    ['uma parede que aparece na volta', [{ x: [-3, 3], z: [-7, -6.6] }], 0.9, null],
    ['o canto, com o dono atrás da parede', [{ x: [4, 4.4], z: [-8, 4] }], 0.6, { x: 8, z: 0 }],
  ]) {
    test(`T-73 comp. 1 a 4: o arremesso do ${role} com ${name} não cruza nada e volta à mão`, async (t) => {
      const game = await thrown(t, id);
      if (!when) walls.forEach((wall) => game.wall(wall));
      game.toss();
      assert.equal(game.inHand(), false, 'controle: não saiu');
      if (when) {
        game.track.run(when - 0.1);
        walls.forEach((wall) => game.wall(wall));
        if (move) game.put(id, move.x, move.z);
      }
      game.track.run(6.5);
      assert.equal(game.inHand(), true, 'a mão continua vazia');
      for (const peer of game.peers) {
        const [path] = game.track.paths(peer);
        assert.ok(path?.length > 5, `${peer.id}: nada no ar`);
        clean(game, peer, path);
        assert.ok(apart(path.at(-1), move ?? { x: 0, z: 0 }) < 2.5, `${peer.id}: acabou em ${path.at(-1).x}, ${path.at(-1).z}`);
        assert.ok(span(path) < 6.2, `${peer.id}: ${span(path)} s`);
      }
    });
  }

  test(`T-73 comp. 5: sem caminho, o arremesso do ${role} some em 6 s e volta à mão`, async (t) => {
    const game = await thrown(t, id);
    game.toss();
    game.track.run(0.6);
    for (const wall of [{ x: [-5, -4.6], z: [-5, 5] }, { x: [4.6, 5], z: [-5, 5] }, { x: [-5, 5], z: [-5, -4.6] },
      { x: [-5, 5], z: [4.6, 5] }, { x: [-5, 5], y: [7, 7.4], z: [-5, 5] }]) game.wall(wall);
    game.track.run(3);
    assert.equal(game.inHand(), false, 'sumiu cedo');
    game.track.run(3);
    assert.equal(game.inHand(), true);
    for (const peer of game.peers) clean(game, peer, game.track.paths(peer)[0]);
  });
}
