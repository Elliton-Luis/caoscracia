// Task 58, comportamento 8: o raio contra Muro, Bolha, Escudo, companheiros, proteção, encolhido,
// objetos, utilitárias, Caçador e chefe. Cada recusa tem o controle ao lado.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CRYSTAL_BOSS_ID } from '../src/company.js';
import { HUNTER_ID } from '../src/hunter.js';
import { height, hold as equip, face, shrunk } from './pack_weapons_6_range.js';
import {
  assertStill, backWall, ID, laser, player, PULSE, pulse, putItem, RADIUS, ROLES, seconds, setAll, typeCode,
} from './chaos_laser_range.js';

function assertHit(game) {
  assert.equal(game.health(), 100 - PULSE, 'controle: o raio não feriu');
  // A parede está a 0,05 m: o corpo recua até ela e a velocidade zera.
  assert.ok(game.body(game.targetId).z < -6.02, 'controle: o raio não empurrou');
}

// Alvo sólido de mentira (Caçador ou chefe) a 6 m, com o identificador que o tiro lê.
function monster(game, playerId) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshBasicMaterial());
  mesh.position.set(0, 1, -6);
  mesh.updateMatrixWorld(true);
  mesh.userData.playerId = playerId;
  game.put(game.targetId, 20, 0);
  return mesh;
}

for (const [role, id] of ROLES) {
  for (const item of ['instant_wall', 'bubble']) {
    test(`T-58 comp. 8: o raio do ${role} para no objeto ${item}`, async (t) => {
      const game = await laser(t, id);
      backWall(game);
      pulse(game);
      assertHit(game);
      // O voo do controle acaba antes da medida.
      game.frames(seconds(2));
      game.put(game.targetId, 0, -6);
      game.heal();
      putItem(game, item, 0, item === 'bubble' ? -6 : -3);
      game.frames(10);
      game.aim(0, 1, -6);
      pulse(game);
      assert.equal(game.health(), 100);
      assertStill(game);
    });
  }

  for (const [from, yaw] of [['de frente', Math.PI], ['de costas', 0]]) {
    test(`T-58 comp. 8: o Escudo ${from} contra o raio do ${role}`, async (t) => {
      const game = await laser(t, id);
      backWall(game);
      equip(game, game.targetId, 'melee', 'riot_shield');
      face(game, game.targetId, yaw);
      game.frames(2);
      pulse(game);
      if (yaw === 0) return assertHit(game);
      assert.equal(game.health(), 100);
      assertStill(game);
      assert.equal(player(game.peers[0], game.targetId).oddStatus.shield.health, 200 - 8);
    });
  }

  for (const [name, values] of [['companheiro', { teamId: 'blue' }],
    ['protegido do respawn', { spawnProtectionTimer: 5, hasMovedSinceSpawn: false }]]) {
    test(`T-58 comp. 8: o ${name} não é empurrado nem ferido pelo ${role}`, async (t) => {
      const game = await laser(t, id);
      backWall(game);
      pulse(game);
      assertHit(game);
      game.frames(seconds(2));
      game.put(game.targetId, 0, -6);
      game.heal();
      if (values.teamId) setAll(game, id, values);
      setAll(game, game.targetId, values);
      game.aim(0, 1, -6);
      pulse(game);
      assert.equal(game.health(), 100);
      assertStill(game);
    });
  }

  for (const small of [false, true]) {
    test(`T-58 comp. 8: parede a 0,42 m do centro do rival ${small ? 'encolhido' : 'normal'} (${role})`, async (t) => {
      let game;
      if (small) {
        typeCode(t, 'LASERCAOS');
        game = { ...(await shrunk(t, id)), shooterId: id };
        setAll(game, id, { weaponSwitchReadyAt: 0 });
        equip(game, id, 'primary', ID);
        for (const peer of game.peers) if (peer.id !== game.targetId) height(peer, game.targetId);
      } else game = await laser(t, id);
      game.put(game.targetId, 0, -6);
      game.wall({ x: [RADIUS + 0.12, 2], z: [-9, -4] });
      game.heal();
      game.aim(0, small ? 0.5 : 1, -6);
      pulse(game);
      assert.ok(game.body(game.targetId).vz < -10, 'controle: o raio não chegou');
      // O encolhido (raio 0,15) está a 0,27 m da parede: longe demais.
      assert.equal(game.health() < 100, !small, `vida ${game.health()}`);
    });
  }

  test(`T-58 comp. 8: o raio do ${role} fere o objeto colocado como um tiro de 8`, async (t) => {
    const game = await laser(t, id);
    game.put(game.targetId, 20, 0);
    const wall = putItem(game, 'instant_wall', 0, -4);
    game.aim(0, 1.3, -4);
    pulse(game);
    assert.equal(wall().health, 300 - 8);
  });

  test(`T-58 comp. 8: o raio do ${role} joga a granada a 35 m/s na linha do tiro`, async (t) => {
    const game = await laser(t, id);
    game.put(game.targetId, 20, 0);
    const spot = { x: 0.013, y: 1.2, z: -4 };
    for (const peer of game.peers) {
      peer.game.world.spawnGrenade({ id: 'u', shooterId: 'c', grenadeType: 'frag', origin: { ...spot },
        velocity: { x: 0, y: 0, z: 0 }, fuse: 30 });
    }
    const still = () => game.peers.forEach((peer) => Object.assign(peer.game.world.grenades.get('u'),
      { ...spot, vx: 0, vy: 0, vz: 0 }));
    game.frames(20, {}, still);
    still();
    game.aim(spot.x, spot.y, spot.z);
    game.frames(1, { [id]: { fire: true } });
    game.frames(1);
    const { vz } = game.peers[0].game.world.grenades.get('u');
    // Task 63: o raio desvia a granada em vez de dar o empurrão de um tiro.
    assert.ok(vz < -34, `vz ${vz}`);
  });

  test(`T-58 comp. 8: o raio do ${role} dá 8 por pulso no chefe`, async (t) => {
    const game = await laser(t, id);
    const mesh = monster(game, CRYSTAL_BOSS_ID);
    const hits = [];
    const boss = { x: 0, y: 0, z: -6 };
    for (const peer of game.peers) {
      peer.game.world.company = new Proxy({ getHitMeshes: (out) => out.push(mesh), getTarget: () => boss,
        hit: (target, damage) => { if (peer === game.peers[0]) hits.push([target, damage]); } },
      { get: (object, key) => object[key] ?? (() => {}) });
    }
    game.aim(0, 1.2, -6);
    pulse(game);
    assert.deepEqual(hits, [[CRYSTAL_BOSS_ID, 8]]);
  });

  test(`T-58 comp. 8: o raio do ${role} não empurra o Caçador`, async (t) => {
    const game = await laser(t, id);
    const mesh = monster(game, HUNTER_ID);
    let pushed = 0;
    for (const peer of game.peers) {
      peer.game.world.hunter = new Proxy({ x: 0, y: 0, z: -6, hitMesh: mesh, repel: () => { pushed++; } },
        { get: (object, key) => object[key] ?? (() => {}) });
    }
    game.aim(0, 1.2, -6);
    pulse(game);
    assert.equal(pushed, 0);
    // Controle: a AK, no mesmo alvo, empurra.
    setAll(game, id, { weaponSwitchReadyAt: 0 });
    game.peerOf(id).game._requestWeaponSwitch('primary', 'ak47');
    game.frames(60);
    game.trigger();
    game.frames(3);
    assert.ok(pushed > 0, 'controle: o Caçador de mentira não é alvo');
  });
}
