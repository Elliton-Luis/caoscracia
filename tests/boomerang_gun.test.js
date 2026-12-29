// Task 68, voo e dano do Lança-Bumerangues, no jogo real no host e no convidado. Suposições: boomerang_gun_range.js.
import assert from 'node:assert/strict';
import test from 'node:test';
import { player } from './fake_party_game.js';
import { FAR, flight, left, meshes, ready, ROLES, seconds, team } from './boomerang_gun_range.js';
import { face, hold as holdWith } from './pack_weapons_6_range.js';

for (const [role, id] of ROLES) {
  test(`T-68 comp. 1: o gatilho do ${role} solta os 6 em menos de 0,8 s e recarrega 2,6 s`, async (t) => {
    const game = await ready(t, id);
    const times = [];
    game.frames(seconds(3), { [id]: { fire: true } }, () => {
      while (times.length < game.shots().length) times.push(game.host.game._gameTimeMs);
    });
    assert.equal(times.length, 6);
    assert.ok(times[5] - times[0] >= 550 && times[5] - times[0] < 800, `${times[5] - times[0]} ms`);
    game.hold(1.5);
    assert.ok(game.shots().length > 6, 'não voltou a atirar depois da recarga');
  });

  test(`T-68 comp. 1 e 9: o ${role} recarrega com bumerangues no ar e pegar não devolve munição`, async (t) => {
    const game = await ready(t, id);
    game.trigger();
    game.wait(2.5);
    assert.equal(game.shooter.game.weapon.ammo, 5);
    game.hold(0.8);
    assert.equal(game.shooter.game.weapon.reloading, true);
  });

  test(`T-68 comp. 4: um bumerangue do ${role} tira 12 na ida e 12 na volta, sem ferir o dono`, async (t) => {
    const game = await ready(t, id);
    game.trigger();
    game.wait(2.5);
    assert.equal(game.taken(), 24);
    assert.equal(game.health(id), 100);
  });

  test(`T-68 comp. 4: o tiro do ${role} na cabeça tira o mesmo`, async (t) => {
    const game = await ready(t, id);
    game.aim(0, 1.7, -FAR);
    game.trigger();
    game.wait(2.5);
    assert.equal(game.taken(), 24);
  });

  test(`T-68 comp. 2 e Nunca dois acertos: a rajada do ${role} tira 144, 24 de cada um`, async (t) => {
    const game = await ready(t, id);
    game.hold(0.9);
    game.wait(2.5);
    assert.equal(game.taken(), 144);
  });

  test(`T-68 comp. 4: o bumerangue do ${role} atravessa e fere quem está atrás`, async (t) => {
    const game = await ready(t, id, 18.5);
    game.put('c', 0, -19.8);
    game.trigger();
    game.wait(2.5);
    assert.deepEqual([game.taken(), game.taken('c')], [24, 24]);
  });

  test(`T-68 comp. 3: os bumerangues do ${role} saem por lados alternados, iguais nas duas telas`, async (t) => {
    const game = await ready(t, id);
    game.put(game.targetId, 25, 25);
    game.aim(0, 1.6, -20);
    const sides = [];
    for (let shot = 0; shot < 3; shot++) {
      const { paths } = flight(game);
      for (const peer of game.peers) {
        const path = paths.get(peer);
        const middle = path.find((point) => point.z < -10);
        const tip = path.reduce((far, point) => (point.z < far.z ? point : far), { x: 0, z: 0 });
        assert.ok(middle, `${peer.id}: não chegou ao meio`);
        assert.ok(Math.abs(middle.x) > 0.3 && Math.abs(middle.x) <= 2.2, `${peer.id}: meio em x ${middle.x}`);
        assert.ok(tip.z < -19 && tip.z > -21 && Math.abs(tip.x) < 0.8, `${peer.id}: ponta ${tip.x}, ${tip.z}`);
        sides.push(Math.sign(middle.x));
      }
    }
    // O primeiro sai pela direita de quem olha para -z.
    assert.deepEqual(sides, [1, 1, -1, -1, 1, 1]);
  });

  test(`T-68 comp. 2: o bumerangue volta para a mão do ${role} que andou`, async (t) => {
    const game = await ready(t, id);
    game.put(game.targetId, 25, 25);
    const { paths, before } = flight(game, 3, (i) => { if (i === 2) game.put(id, 8, 0); });
    for (const peer of game.peers) {
      const last = paths.get(peer).at(-1);
      assert.ok(Math.hypot(last.x - 8, last.z) < 2.5, `${peer.id}: sumiu em ${last.x}, ${last.z}`);
      assert.equal(left(peer, before), 0, `${peer.id}: sobrou malha`);
    }
  });

  test(`T-68 comp. 5: a parede faz o bumerangue do ${role} voltar antes dela`, async (t) => {
    const game = await ready(t, id);
    game.wall({ z: [-12, -11] });
    const { paths } = flight(game);
    for (const peer of game.peers) assert.ok(paths.get(peer).every((p) => p.z > -11.2), `${peer.id}: atravessou`);
    assert.equal(game.taken(), 0);
  });

  test(`T-68 comp. 5: na volta o bumerangue do ${role} passa pela parede`, async (t) => {
    const game = await ready(t, id);
    game.put(game.targetId, 25, 25);
    const { paths } = flight(game, 2.4, (i) => { if (i === seconds(0.9)) game.wall({ z: [-7, -6] }); });
    for (const peer of game.peers) assert.ok(paths.get(peer).at(-1).z > -3, `${peer.id}: parou na parede`);
  });

  for (const [name, angle, damage] of [['de frente', Math.PI, 0], ['de costas', 0, 24]]) {
    test(`T-68 comp. 5: o Escudo ${name} contra o ${role} deixa ${damage} de dano`, async (t) => {
      const game = await ready(t, id);
      holdWith(game, game.targetId, 'melee', 'riot_shield');
      face(game, game.targetId, angle);
      game.frames(1);
      game.trigger();
      game.wait(2.5);
      assert.equal(game.taken(), damage);
    });
  }

  test(`T-68 comp. 6: o aliado do ${role} não leva dano`, async (t) => {
    const game = await ready(t, id);
    team(game, { a: 0, b: 0 });
    game.trigger();
    game.wait(2.5);
    assert.equal(game.taken(), 0);
  });

  test(`T-68 comp. 6: o protegido de respawn não leva dano do ${role}`, async (t) => {
    const game = await ready(t, id);
    for (const peer of game.peers) player(peer, game.targetId).spawnProtectionTimer = 30;
    game.trigger();
    game.wait(2.5);
    assert.equal(game.taken(), 0);
  });

  test(`T-68 comp. 7: a morte do ${role} apaga o que está no ar, sem dano nem malha`, async (t) => {
    const game = await ready(t, id);
    const { before } = flight(game, 0.5, (i) => { if (i === 3) game.kill(id); });
    game.wait(2);
    assert.equal(game.taken(), 0);
    for (const peer of game.peers) assert.equal(left(peer, before), 0, `${peer.id}: sobrou malha`);
  });

  test(`T-68 comp. 7: a troca de arma do ${role} não apaga o que está no ar`, async (t) => {
    const game = await ready(t, id);
    game.trigger();
    game.equip('secondary', 'pistol9mm');
    assert.equal(game.shooter.game.weapon.config.id, 'pistol9mm');
    game.wait(2.5);
    assert.equal(game.taken(), 24);
  });

  test(`T-68 comp. 7: a troca de mapa apaga os bumerangues do ${role}`, async (t) => {
    const game = await ready(t, id);
    const { before } = flight(game, 0.2);
    const flying = game.peers.map((peer) => meshes(peer).filter((mesh) => !before.get(peer).has(mesh)));
    assert.ok(flying.every((list) => list.length > 0), 'nada no ar');
    game.changeMap();
    game.wait(0.2);
    game.peers.forEach((peer, i) => {
      const now = new Set();
      peer.game.scene.traverse((node) => now.add(node));
      assert.equal(flying[i].filter((mesh) => now.has(mesh)).length, 0, `${peer.id}: sobrou malha`);
    });
  });
}
