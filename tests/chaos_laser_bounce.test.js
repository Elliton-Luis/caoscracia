// Task 63, comportamentos 2 a 5. O atirador está em [0, 0]; a parede lateral em x = 5 devolve o raio
// mirado em [10, -8] para o rival em [0, -8], com a quicada em [5, -4].
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { face, hold as equip } from './pack_weapons_6_range.js';
import {
  laser, player, putItem, ROLES, seconds, SLAM, speed,
} from './chaos_laser_range.js';
import { assertUntouched, banked, fire, LEFT, RIGHT } from './chaos_laser_bounce_range.js';

for (const [role, id] of ROLES) {
  test(`T-63 comp. 2: o raio do ${role} quica na parede e empurra na direção do último trecho`, async (t) => {
    const game = await banked(t, id);
    const body = fire(game);
    assert.ok(body.vx < -45 && body.vz < -35, `empurrão ${body.vx}, ${body.vz}`);
    assert.ok(Math.abs(body.vz / body.vx - 0.8) < 0.1, `ângulo ${body.vz / body.vx}`);
    assert.equal(game.health(), 100, 'o empurrão no ar não fere');
    game.frames(seconds(2));
    assert.equal(game.health(), 100 - SLAM);
  });

  test(`T-63 comp. 2: controle, sem a parede o mesmo tiro do ${role} não acerta`, async (t) => {
    const game = await banked(t, id, { walls: [] });
    fire(game);
    assertUntouched(game);
  });

  for (const [bounces, image, hit] of [[3, 30, true], [4, 40, false]]) {
    test(`T-63 comp. 2: com ${bounces} quicadas o raio do ${role} ${hit ? '' : 'não '}chega`, async (t) => {
      const game = await banked(t, id, { walls: [RIGHT, LEFT], rival: -24, image });
      const body = fire(game);
      if (hit) assert.ok(speed(body) > 45, `velocidade ${speed(body)}`);
      else assertUntouched(game, -24);
    });
  }

  for (const [far, hit] of [[240, true], [260, false]]) {
    test(`T-63 comp. 2: o alcance soma os trechos: rival a ${far} m depois da quicada (${role})`, async (t) => {
      const game = await laser(t, id);
      for (const peer of game.peers) {
        peer.game.world.colliders.splice(0, 4);
        peer.game.world.solidMeshes.splice(0, 4);
        peer.game.mapData.size = 700;
      }
      game.wall({ x: [5, 6], z: [-200, 0] });
      game.put(game.targetId, 0, -far);
      game.heal();
      game.aim(10, 1.2, -far);
      const body = fire(game);
      if (hit) assert.ok(speed(body) > 45, `velocidade ${speed(body)}`);
      else assertUntouched(game, -far);
    });
  }

  test(`T-63 comp. 2 e 5: o raio do ${role} quica no chão, segue e empurra também quem atira`, async (t) => {
    const game = await laser(t, id);
    game.floor();
    game.put(game.targetId, 0, -8);
    game.heal();
    game.aim(0, 0, -4.5);
    const rival = fire(game);
    assert.ok(rival.vz < -40, `rival ${rival.vz}`);
    const own = game.body(id);
    assert.ok(own.vz > 10 && own.vy > 3, `atirador ${own.vz}, ${own.vy}`);
    assert.ok(speed(own) < 30, `atingido pelo próprio ricochete: ${speed(own)}`);
  });

  test(`T-63 comp. 5: o ricochete do ${role} volta por quem atira e só acerta quem está atrás`, async (t) => {
    const game = await laser(t, id);
    game.wall({ x: [-5, 5], z: [-16, -15] });
    game.put(game.targetId, 0, 4);
    game.heal();
    const eye = player(game.peerOf(id), id).getEyePosition();
    game.aim(0, eye.y, -15);
    const rival = fire(game);
    assert.ok(rival.vz > 40, `controle: o ricochete não passou pelo atirador (${rival.vz})`);
    const own = game.body(id);
    assert.ok(speed(own) < 0.5, `o atirador foi atingido: ${speed(own)}`);
    assert.equal(game.health(id), 100);
  });

  test(`T-63 comp. 3: os dois trechos e o brilho da quicada do raio do ${role} aparecem nas duas telas`, async (t) => {
    const game = await banked(t, id);
    game.wall({ x: [-15, 4], z: [-9, -8] });
    game.put(game.targetId, 20, 0);
    const bounce = new THREE.Vector3(5, 1.4, -4);
    const sparks = game.peers.map((peer) => {
      const points = [];
      peer.game.world.addImpactSparks = (point) => points.push(new THREE.Vector3(point.x, point.y, point.z));
      return points;
    });
    const glows = (peer, i) => {
      let found = sparks[i].some((point) => point.distanceTo(bounce) < 0.7);
      for (const scene of new Set([peer.game.scene, peer.game.world.scene])) {
        scene.updateMatrixWorld(true);
        scene.traverseVisible((object) => {
          if (!(object.isMesh || object.isSprite || object.isPoints)) return;
          const box = new THREE.Box3().setFromObject(object, true);
          const size = box.getSize(new THREE.Vector3());
          found ||= Math.max(size.x, size.y, size.z) < 3 && box.distanceToPoint(bounce) < 0.6;
        });
      }
      return found;
    };
    assert.deepEqual(game.peers.map(glows), [false, false], 'controle: já havia brilho');
    game.frames(8, { [id]: { fire: true } });
    for (const peer of game.peers) {
      assert.ok(game.rope(peer, { x: 0, z: 0 }, { x: 5, z: -4 }), `1º trecho em ${peer.id}`);
      assert.ok(game.rope(peer, { x: 5, z: -4 }, { x: 0, z: -8 }), `2º trecho em ${peer.id}`);
    }
    assert.deepEqual(game.peers.map(glows), [true, true]);
  });

  test(`T-63 comp. 4: a Bolha para o raio do ${role} depois da quicada`, async (t) => {
    const game = await banked(t, id);
    putItem(game, 'bubble', 0, -8);
    game.frames(10);
    game.aim(10, 1.2, -8);
    fire(game);
    assertUntouched(game);
  });

  // De frente para a quicada, o Escudo fica a mais de 60 graus de quem atira.
  for (const [name, x, blocks] of [['virado para a quicada', 8, true], ['de costas para a quicada', -8, false]]) {
    test(`T-63 comp. 4: o Escudo ${name} contra o ricochete do ${role}`, async (t) => {
      const game = await banked(t, id, { walls: [{ x: [8, 9], z: [-20, 2] }], rival: -3, image: 16 });
      equip(game, game.targetId, 'melee', 'riot_shield');
      face(game, game.targetId, Math.atan2(-x, x > 0 ? -1.5 : 1.5));
      game.frames(2);
      const body = fire(game);
      if (!blocks) return assert.ok(body.vx < -40, `controle: ${body.vx}`);
      assertUntouched(game, -3);
      assert.equal(player(game.peers[0], game.targetId).oddStatus.shield.health, 200 - 8);
    });
  }
}
