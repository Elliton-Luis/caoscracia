// Task 60, comportamentos 5 a 7 e os "Nunca": dano próprio, pulsos sem empurrão, convidado e barreiras.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CRYSTAL_BOSS_ID } from '../src/company.js';
import { hold as equip } from './pack_weapons_6_range.js';
import { ID, player, putItem, RADIUS, ROLES, seconds, setAll } from './chaos_laser_range.js';
import { atWall, diagonal, down, fly, me, solo, still, tap } from './chaos_laser_recoil_range.js';

for (const [role, id] of ROLES) {
  // [nome, preparo]: o empurrão joga o atirador contra algo, ou ele atira encostado.
  const CRASHES = [
    ['bate de costas', (game) => { game.wall({ x: [-5, 5], z: [6, 7] }); atWall(game, 1.5); }],
    ['atira prensado', (game) => { game.wall({ x: [-5, 5], z: [RADIUS + 0.05, 2] }); atWall(game, 1.5); }],
    ['bate no teto', (game) => { game.wall({ x: [-5, 5], y: [4, 5], z: [-5, 5] }); down(game); tap(game); }],
  ];
  for (const [name, crash] of CRASHES) {
    test(`T-60 comp. 5: quando o ${role} ${name}, não leva dano`, async (t) => {
      const game = await solo(t, id);
      crash(game);
      fly(game, 3);
      assert.equal(game.health(id), 100);
    });
  }

  test(`T-60 comp. 5: o voo próprio não apaga o voo que o ${role} causou no rival`, async (t) => {
    const game = await solo(t, id);
    const rival = game.targetId;
    setAll(game, rival, { weaponSwitchReadyAt: 0 });
    equip(game, rival, 'primary', ID);
    game.put(rival, 0, -6);
    game.wall({ x: [-10, 10], y: [0, 30], z: [-19, -18] });
    game.heal(200);
    game.aim(0, -500, -6, rival);
    game.aim(0, 1.2, -6);
    tap(game);
    game.frames(1);
    game.frames(1, { [rival]: { fire: true } });
    assert.ok(game.body(rival).vy > 8, `controle: o rival não se empurrou (${game.body(rival).vy})`);
    assert.ok(game.body(rival).vz < -60, `perdeu o voo: vz ${game.body(rival).vz}`);
    game.frames(seconds(2));
    assert.ok(game.health() <= 190, `sem batida: ${game.health()}`);
  });

  test(`T-60 comp. 5: atirar no chão antes não muda a altura a que o raio do ${role} joga o rival`, async (t) => {
    // O rival está a 3 m de altura, quase em cima do atirador: o raio sobe e o joga bem acima de 12 m.
    const launch = async (shootsFloor) => {
      const game = await solo(t, id);
      const rival = game.targetId;
      setAll(game, rival, { weaponSwitchReadyAt: 0 });
      equip(game, rival, 'primary', ID);
      game.put(rival, 0, -1, 3);
      game.heal(1000);
      game.aim(0, 0, -1.001, rival);
      game.frames(1, { [rival]: { fire: shootsFloor } });
      game.frames(1);
      const body = game.body(rival);
      const before = body.vy;
      game.aim(body.x, body.y + 0.9, body.z);
      tap(game);
      let highest = 0;
      let flat = 0;
      game.frames(seconds(5), {}, (i) => {
        highest = Math.max(highest, game.body(rival).y);
        if (i === seconds(0.5)) flat = game.body(rival).vz;
      });
      return { before, highest, flat };
    };
    const plain = await launch(false);
    const own = await launch(true);
    assert.ok(own.before > 5 && plain.highest > 20, `controle: ${own.before} m/s, ${plain.highest} m`);
    assert.ok(Math.abs(own.highest - plain.highest) < 1.5, `com o próprio tiro ${own.highest} m, sem ele ${plain.highest} m`);
    // O corpo que se empurrou está um pouco mais alto: o raio sobe mais e a parte horizontal muda.
    assert.ok(plain.flat < -10 && own.flat < -10, `voo: ${own.flat} m/s, sem o próprio tiro ${plain.flat}`);
  });

  // [alvo, preparo]: a mira desce 1,1 m em 3 m e, sem o alvo, acharia o chão a 4,6 m.
  const TARGETS = [
    ['um jogador', (game) => game.put(game.targetId, 0, -3)],
    ['um objeto colocado', (game) => putItem(game, 'instant_wall', 0, -3)],
    ['um chefe', (game) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshBasicMaterial());
      mesh.position.set(0, 1, -3);
      mesh.updateMatrixWorld(true);
      mesh.userData.playerId = CRYSTAL_BOSS_ID;
      for (const peer of game.peers) {
        peer.game.world.company = new Proxy({ getHitMeshes: (out) => out.push(mesh), getTarget: () => ({ x: 0, y: 0, z: -3 }) },
          { get: (object, key) => object[key] ?? (() => {}) });
      }
    }],
    ['nada', (game) => game.aim(0, 30, -3)],
    [null, () => {}],
  ];
  for (const [name, build] of TARGETS) {
    test(`T-60 comp. 6: pulso em ${name ?? 'chão (controle)'} ${name ? 'não ' : ''}empurra o ${role}`, async (t) => {
      const game = await solo(t, id);
      game.aim(0, 0.5, -3);
      build(game);
      game.frames(2);
      tap(game);
      assert.equal(still(game), Boolean(name), `v = ${me(game).vy}, ${me(game).vz}`);
    });
  }

  test(`T-60 comp. 6: o ${role} atordoado não é empurrado`, async (t) => {
    const game = await solo(t, id);
    down(game);
    game.peers[0].game._emitOddWeaponEffect({ kind: 'stun', targetId: id, weaponId: 'taser', durationMs: 3000 });
    game.frames(2);
    tap(game);
    assert.ok(fly(game, 0.5) < 0.05, `subiu ${me(game).y}`);
  });

  test(`T-60 comp. 6: o segundo clique do ${role} dentro da cadência não empurra de novo`, async (t) => {
    const speeds = [];
    for (const again of [false, true]) {
      const game = await solo(t, id);
      down(game);
      tap(game);
      game.frames(1);
      game.frames(1, { [id]: { fire: again } });
      speeds.push(me(game).vy);
    }
    assert.ok(speeds[0] > 8, `controle: ${speeds}`);
    assert.ok(Math.abs(speeds[0] - speeds[1]) < 0.01, `${speeds}`);
  });

  test(`T-60 Nunca: outra arma do ${role} no chão não empurra`, async (t) => {
    const game = await solo(t, id);
    setAll(game, id, { weaponSwitchReadyAt: 0 });
    equip(game, id, 'primary', 'ak47');
    down(game);
    tap(game);
    assert.ok(still(game), `v = ${me(game).vy}`);
  });

  // [nome, preparo, mira, medida que não pode passar do limite, limite]
  const BARRIERS = [
    ['o teto', (game) => game.wall({ x: [-5, 5], y: [4, 4.05], z: [-5, 5] }), down, (b) => b.y + 1.8, 4],
    ['a parede', (game) => game.wall({ x: [-10, 10], z: [3, 3.05] }), diagonal, (b) => b.z, 3],
    ['a rampa', (game) => game.peers.forEach((peer) => peer.game.world.ramps.push(
      { minX: -4, maxX: 4, minZ: 3, maxZ: 7, yLow: 0, yHigh: 3, dir: '-z' })), diagonal, (b) => b.z, 3],
    ['o Muro', (game) => putItem(game, 'instant_wall', 0, 3), diagonal, (b) => b.z, 3],
    ['a borda', (game) => game.peers.forEach((peer) => {
      peer.game.world.colliders.splice(0, 4);
      peer.game.mapData.size = 10;
    }), diagonal, (b) => b.z, 5],
  ];
  for (const [name, build, aim, reach, limit] of BARRIERS) {
    test(`T-60 Nunca: com passo de 0,25 s o ${role} não atravessa ${name}`, async (t) => {
      const game = await solo(t, id);
      build(game);
      aim(game);
      tap(game);
      game.frames(1);
      let farthest = reach(me(game));
      for (let i = 0; i < 6; i++) {
        game.peerOf(id).game._fixedUpdate(0.25);
        farthest = Math.max(farthest, reach(me(game)));
      }
      assert.ok(farthest > limit - 2, `controle: não chegou (${farthest})`);
      assert.ok(farthest <= limit + 0.01, `atravessou: ${farthest}`);
    });
  }
}

test('T-60 comp. 7: o convidado sobe, o host não o puxa, renova a tolerância e não há mensagem nova', async (t) => {
  // Tipos de mensagem de um toque do convidado e as tolerâncias que o host renovou.
  const run = async (aim, stunnedOnHost = false) => {
    const game = await solo(t, 'b');
    const [host, guest] = game.peers;
    const types = new Set();
    const forgiven = [];
    const receive = host.game._onEventMessage.bind(host.game);
    host.game._onEventMessage = (peerId, msg) => { types.add(msg.type); receive(peerId, msg); };
    host.game.party.shoved = (playerId) => forgiven.push(playerId);
    aim(game);
    if (stunnedOnHost) player(host, 'b').oddStatus.stun = host.game._gameTimeMs + 3000;
    if (stunnedOnHost) host.game._hostValidateAmmoAndCadence = () => false;
    tap(game);
    let fall = 0;
    let last = me(game).y;
    let apart = 0;
    game.frames(seconds(0.6), {}, () => {
      fall = Math.max(fall, last - me(game).y);
      last = me(game).y;
      apart = Math.max(apart, Math.abs(player(host, 'b').y - player(guest, 'b').y));
    });
    return { types: [...types].sort(), forgiven, height: me(game).y, fall, apart };
  };
  const up = await run(down);
  const sky = await run((game) => game.aim(0, 30, -3));
  const refused = await run(down, true);
  assert.ok(up.height > 4 && up.fall < 0.5, `altura ${up.height}, queda brusca ${up.fall}`);
  assert.ok(up.apart < 0.5, `o host vê ${up.apart} m de diferença`);
  assert.ok(up.forgiven.includes('b'), 'o host não renovou a tolerância');
  assert.equal(refused.forgiven.includes('b'), false, 'renovou com pulso recusado');
  assert.deepEqual(up.types, sky.types);
});
