// Task 53, comportamento 5: Cama Elástica.
import assert from 'node:assert/strict';
import test from 'node:test';
import { idleInput, player } from './fake_party_game.js';
import { FRAME, yard } from './placed_items_range.js';

// Anda os quadros e devolve a maior subida e a velocidade horizontal antes e depois do salto.
function bounce(game, id, input = {}) {
  const peer = game.peerOf(id);
  const body = player(peer, id);
  peer.game.input.getMoveInput = () => ({ ...idleInput(), ...input });
  const seen = { top: 0, before: 0, after: 0 };
  let flat = 0;
  game.step(96, FRAME, () => {
    const now = Math.hypot(body.vx, body.vz);
    if (body.vy > 10 && seen.top <= 10) Object.assign(seen, { before: flat, after: now });
    seen.top = Math.max(seen.top, body.vy);
    flat = now;
  });
  return seen;
}

for (const [owner, jumper] of [['a', 'a'], ['a', 'b'], ['b', 'b'], ['b', 'a']]) {
  test(`T-53 comp. 5: cama de "${owner}", "${jumper}" cai em cima e sobe com 15 m/s`, async (t) => {
    const game = await yard(t, { shooterId: owner });
    const bed = game.put('trampoline');
    game.stand(jumper, bed.point.x, bed.point.z, 2);
    const { top } = bounce(game, jumper);
    assert.ok(top >= 14 && top <= 15.5, `subida ${top}`);
  });
}

test('T-53 comp. 5: quem só pisa (andando) sobe e mantém a velocidade horizontal', async (t) => {
  const game = await yard(t);
  const bed = game.put('trampoline');
  game.stand('a', bed.point.x, bed.point.z + 3);
  player(game.host, 'a').yaw = 0;
  const { top, before, after } = bounce(game, 'a', { moveZ: 1 });
  assert.ok(top >= 14 && top <= 15.5, `subida ${top}`);
  assert.ok(before > 2, `chegou parado: ${before}`);
  assert.ok(after > before * 0.85 && after < before * 1.15, `${before} virou ${after}`);
});

test('T-53 comp. 5: longe da cama ninguém sobe; removida, ela não lança', async (t) => {
  const game = await yard(t);
  const bed = game.put('trampoline');
  game.stand('a', bed.point.x + 3, bed.point.z, 1);
  assert.ok(bounce(game, 'a').top < 1);
  game.wait(16);
  game.stand('a', bed.point.x, bed.point.z, 1);
  assert.ok(bounce(game, 'a').top < 1);
});
