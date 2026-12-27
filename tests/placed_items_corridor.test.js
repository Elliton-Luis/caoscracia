// Task 53: num corredor de 1,4 m com laje a 3 m, a Cama não põe a cabeça de ninguém na laje.
import assert from 'node:assert/strict';
import test from 'node:test';
import { PLAYER } from '../src/config.js';
import { idleInput, player } from './fake_party_game.js';
import { FRAME, yard } from './placed_items_range.js';

const CEILING = 3;
const corridor = [
  { x: -9.9, y: 1.5, z: 14, w: 0.4, h: 3, d: 14, mat: 'crate' },
  { x: -8.1, y: 1.5, z: 14, w: 0.4, h: 3, d: 14, mat: 'crate' },
  { x: -9, y: 3.2, z: 14, w: 2.2, h: 0.4, d: 14, mat: 'crate' },
];
const ramp = { minX: -9.7, maxX: -8.3, minZ: 9, maxZ: 13.5, yLow: 0, yHigh: 1, dir: '-z', mat: 'wood' };

for (const [label, ramps] of [['no plano', []], ['perto de rampa', [ramp]]]) {
  for (const id of ['a', 'b']) {
    test(`T-53 comp. 5: "${id}" na Cama do corredor ${label} não entra na laje`, async (t) => {
      const game = await yard(t, { shooterId: id, map: { obstacles: corridor, ramps } });
      const bed = game.put('trampoline', { from: [-9, 16.5] });
      const peer = game.peerOf(id);
      const body = player(peer, id);
      game.stand(id, -9, bed.point.z + 2.2);
      body.yaw = 0;
      peer.game.input.getMoveInput = () => ({ ...idleInput(), moveZ: 1 });
      let head = 0;
      let lift = 0;
      game.step(192, FRAME, () => {
        head = Math.max(head, body.y + PLAYER.HEIGHT);
        lift = Math.max(lift, body.vy);
      });
      assert.ok(lift > 8, `a Cama não lançou: ${lift}`);
      assert.ok(head <= CEILING + 0.02, `cabeça a ${head} m`);
      assert.ok(body.y + PLAYER.HEIGHT <= CEILING + 0.02 && body.y >= -0.01, `parou em ${body.y}`);
    });
  }
}
