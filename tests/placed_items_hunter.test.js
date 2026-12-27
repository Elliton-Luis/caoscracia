// Task 53, comportamento 9: o Caçador contorna o Muro. A rota dele já existe quando o Muro aparece.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ImmortalHunter } from '../src/hunter.js';
import { MSG } from '../src/network/protocol.js';
import { sentOf } from './fake_party_game.js';
import { yard } from './placed_items_range.js';

test('T-53 comp. 9: o Caçador não fica preso no Muro que surgiu no caminho', async (t) => {
  const game = await yard(t);
  const { world, scene } = game.host.game;
  const hunter = new ImmortalHunter(scene, { x: 0, y: 0, z: -14 });
  world.hunter = hunter;
  // Alvo longe, para a rota nascer sem o Caçador alcançar ninguém.
  game.stand('c', 27, -14);
  game.wait(1.5);
  game.put('instant_wall', { by: 'a' });
  const box = game.boxOf(game.colliders());
  const x = (box.min.x + box.max.x) / 2;
  game.park();
  Object.assign(hunter, { x, z: box.min.z - 4, vx: 0, vz: 0, wakeTime: 0 });
  game.heal();
  game.stand('c', x, box.max.z + 3);
  game.host.outbox.length = 0;
  game.wait(7);
  assert.ok(box.max.y > 2, 'sem Muro');
  const caught = sentOf(game.host, MSG.DEATH).some((msg) => msg.victimId === 'c' && msg.cause === 'hunter');
  assert.ok(caught, `parou em ${hunter.x.toFixed(1)}, ${hunter.z.toFixed(1)}`);
});
