// Task 63, comportamentos 11 (empurrão próprio da rajada) e 13 (luz e som).
import assert from 'node:assert/strict';
import test from 'node:test';
import { skill } from './pack_weapons_6_range.js';
import { player, ROLES, seconds } from './chaos_laser_range.js';
import { ready } from './chaos_laser_blast_range.js';

for (const [role, id] of ROLES) {
  test(`T-63 comp. 11: a rajada no chão joga o ${role} para cima e para trás`, async (t) => {
    const game = await ready(t, id, { x: 20, z: 0 });
    game.floor();
    game.aim(0, 0, -3);
    game.frames(2);
    skill(game, id);
    game.frames(1);
    const own = game.body(id);
    assert.ok(own.vy > 8 && own.vz > 8, `${own.vy}, ${own.vz}`);
  });

  test(`T-63 comp. 11: na parede a 8 m a rajada empurra o ${role} 1,3 vez o raio; no vazio, nada`, async (t) => {
    const game = await ready(t, id, { x: 20, z: 0 });
    const eye = player(game.peerOf(id), id).getEyePosition();
    const kick = (act) => {
      game.put(id, 0, 0);
      game.aim(0, eye.y, -20);
      game.frames(2);
      act();
      game.frames(1);
      return game.body(id).vz;
    };
    const empty = kick(() => skill(game, id));
    assert.ok(Math.abs(empty) < 0.5, `no vazio: ${empty}`);
    game.wall({ x: [-5, 5], z: [-9, -8] });
    game.frames(seconds(2));
    const ray = kick(() => game.frames(1, { [id]: { fire: true } }));
    game.frames(seconds(2));
    const blast = kick(() => skill(game, id));
    assert.ok(ray > 4, `controle, o raio não empurrou: ${ray}`);
    assert.ok(blast / ray > 1.15 && blast / ray < 1.45, `raio ${ray}, rajada ${blast}`);
  });

  test(`T-63 comp. 11: a rajada do ${role} no chão não passa de 20 m de altura`, async (t) => {
    const game = await ready(t, id, { x: 20, z: 0 });
    game.floor();
    game.aim(0, 0, -0.5);
    game.frames(2);
    skill(game, id);
    let highest = 0;
    game.frames(seconds(4), {}, () => { highest = Math.max(highest, game.body(id).y); });
    assert.ok(highest > 8 && highest <= 20.5, `subiu ${highest}`);
  });

  test(`T-63 comp. 13: a rajada do ${role} tem luz curta e som em todas as telas, sem criar objeto a cada uso`, async (t) => {
    const game = await ready(t, id, { x: 20, z: 0 });
    const count = (visibleOnly) => game.peers.map((peer) => {
      let total = 0;
      for (const scene of new Set([peer.game.scene, peer.game.world.scene])) {
        scene[visibleOnly ? 'traverseVisible' : 'traverse'](() => { total++; });
      }
      return total;
    });
    const quiet = count(true);
    const sounds = () => game.peers.map((peer) => game.sound(peer).oscillators.length);
    const silent = sounds();
    skill(game, id);
    game.frames(2);
    count(true).forEach((total, i) => assert.ok(total > quiet[i], `sem luz na tela ${i}`));
    sounds().forEach((total, i) => assert.ok(total > silent[i], `sem som na tela ${i}`));
    game.frames(seconds(1.6));
    assert.deepEqual(count(true), quiet, 'a luz ficou');
    const objects = count(false);
    for (let i = 0; i < 3; i++) { skill(game, id); game.frames(seconds(1.6)); }
    assert.deepEqual(count(false), objects);
  });
}
