// Task 53, "Nunca preso": o Muro nasce ao longo de um corredor de 1,4 m com laje a 3 m, com uma pessoa dentro.
import assert from 'node:assert/strict';
import test from 'node:test';
import { PLAYER } from '../src/config.js';
import { player } from './fake_party_game.js';
import { FRAME, yard } from './placed_items_range.js';

const block = (x, y, z, w, h, d) => ({ x, y, z, w, h, d, mat: 'crate' });
const sides = [block(-9.9, 1.5, 14, 0.4, 3, 14), block(-8.1, 1.5, 14, 0.4, 3, 14), block(-9, 3.2, 14, 2.2, 0.4, 14)];
// Tampas rentes às pontas do Muro: quem está dentro não tem para onde sair.
const caps = [block(-9, 1.5, 11.9, 1.4, 3, 0.4), block(-9, 1.5, 16.1, 1.4, 3, 0.4)];
const CENTER = { x: -9, z: 14 };

// De lado para o corredor, quase para baixo: o Muro fica de frente para quem jogou, ao longo do corredor.
function throwAlong(game) {
  player(game.host, 'a').yaw = -Math.PI / 2;
  game.toss('instant_wall', { by: 'a', from: [-9.5, CENTER.z], look: [0.3, -1, 0] });
  game.stand('a', 22, 22);
}

function assertFree(game, peer, id, when) {
  const body = player(peer, id);
  assert.ok(body.y + PLAYER.HEIGHT <= 3.02, `${when}: cabeça na laje, y ${body.y}`);
  for (const box of game.colliders(peer)) {
    const inside = [['x', PLAYER.RADIUS, 'minX', 'maxX'], ['z', PLAYER.RADIUS, 'minZ', 'maxZ']]
      .every(([axis, reach, min, max]) => body[axis] + reach > box[min] + 0.02 && body[axis] - reach < box[max] - 0.02)
      && body.y + PLAYER.HEIGHT > box.minY + 0.02 && body.y < box.maxY - 0.02;
    assert.ok(!inside, `${when}: corpo na parede em ${body.x.toFixed(2)}, ${body.y.toFixed(2)}, ${body.z.toFixed(2)}`);
  }
}

test('T-53 Nunca preso: vazio, o corredor recebe o Muro ao comprido', async (t) => {
  const game = await yard(t, { map: { obstacles: sides } });
  throwAlong(game);
  game.wait(1);
  const box = game.boxOf(game.colliders());
  assert.ok(box.max.z - box.min.z > 3.5 && box.max.x - box.min.x < 0.4, JSON.stringify(box));
});

for (const [label, obstacles] of [['com saída', sides], ['sem saída', [...sides, ...caps]]]) {
  for (const [id, z] of [['a', 14], ['a', 15.4], ['b', 14], ['b', 15.4]]) {
    test(`T-53 Nunca preso: corredor ${label}, "${id}" em z ${z} não fica na parede nem na laje`, async (t) => {
      const game = await yard(t, { map: { obstacles } });
      game.stand(id, CENTER.x, z);
      throwAlong(game);
      game.stand(id, CENTER.x, z);
      game.step(192, FRAME, () => game.peers.forEach((peer) => assertFree(game, peer, id, peer.id)));
    });
  }

  test(`T-53 Nunca preso: corredor ${label}, convidado que o host ainda vê fora`, async (t) => {
    const game = await yard(t, { map: { obstacles } });
    throwAlong(game);
    // O host tem a posição velha; o convidado já está no lugar do Muro.
    Object.assign(player(game.host, 'b'), { x: 22, y: 0, z: -10 });
    Object.assign(player(game.guest, 'b'), { x: CENTER.x, y: 0, z: CENTER.z, vx: 0, vy: 0, vz: 0 });
    game.step(20, FRAME);
    const real = player(game.guest, 'b');
    Object.assign(player(game.host, 'b'), { x: real.x, y: real.y, z: real.z });
    game.wait(3);
    game.peers.forEach((peer) => assertFree(game, peer, 'b', `${peer.id} no fim`));
  });
}
