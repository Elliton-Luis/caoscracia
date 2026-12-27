// Task 56 junto das tasks 53 e 55: objetos colocados e armas do grupo 5 contra o encolhido, o Bumerangue e o Escudo.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { player } from './fake_party_game.js';
import { arena, face, hold, ROLES, seconds, shrunk, skill } from './pack_weapons_6_range.js';

const SMALL = 0.15; // raio do encolhido
const THICK = 0.175; // meia espessura do Muro

// O host cria o objeto no ponto; o convidado recebe pela rede. Os caches são os do construtor do World.
function put(game, itemType, x, z, { y = 0, ownerId = 'c' } = {}) {
  for (const peer of game.peers) {
    peer.game.world._geoCache ??= new Map();
    peer.game.world._matCache ??= new Map();
  }
  const id = `${itemType}-${x}-${z}`;
  game.peers[0].game.placed.create({ id, itemType, ownerId, point: { x, y, z }, yaw: 0, thrownAt: 0 });
  game.frames(1);
  return () => game.peers[0].game.placed.items.get(id);
}

for (const [role, id] of ROLES) {
  for (const [name, offset, expected] of [['nasce sobre ele', 0.1, THICK + SMALL], ['fica encostado', 0.36, 0.36]]) {
    test(`T-56 encontro 1: o Muro que ${name} (encolhido pelo ${role}) usa o raio e a altura de encolhido`, async (t) => {
      const game = await shrunk(t, id);
      // Laje baixa: só o corpo encolhido cabe ao lado do Muro.
      game.wall({ x: [-3, 3], y: [1.1, 3], z: [-8, -4] });
      const wall = put(game, 'instant_wall', 0, -6 - offset);
      game.frames(30);
      assert.ok(wall(), 'o Muro sumiu: o host usou o tamanho normal');
      for (const peer of game.peers) {
        const body = player(peer, game.targetId);
        assert.equal(body.y, 0, `${peer.id}: subiu no Muro`);
        const away = body.z - (-6 - offset);
        assert.ok(Math.abs(away - expected) < 0.02, `${peer.id}: a ${away} m do meio do Muro, esperado ${expected}`);
        assert.ok(Math.abs(body.x) < 0.01);
      }
    });
  }

  test(`T-56 encontro 2: a Mina de Sapo dispara para o encolhido pelo ${role}`, async (t) => {
    const game = await shrunk(t, id);
    game.heal(500);
    const mine = put(game, 'frog_mine', 1.8, -6, { ownerId: id });
    game.frames(seconds(2));
    assert.equal(mine(), undefined, 'a mina não disparou');
    assert.ok(game.health() < 500, `vida ${game.health()}`);
  });

  test(`T-56 encontro 3: o Bumerangue do ${role} fere o Muro só no voo, uma vez`, async (t) => {
    const game = await arena(t, id, 'boomerang', { distance: 25 });
    game.put(game.targetId, 20, 0);
    const wall = put(game, 'instant_wall', 0, -18);
    game.aim(0, 1.3, -30);
    skill(game, id);
    assert.equal(wall().health, 300, 'feriu na hora');
    game.frames(seconds(3.3));
    assert.equal(wall().health, 255);
  });

  test(`T-56 encontro 3: o Bumerangue do ${role} detona a C4 só quando chega nela`, async (t) => {
    const game = await arena(t, id, 'boomerang', { distance: 25 });
    game.put(game.targetId, 20, 0);
    const charge = put(game, 'c4', 0, -18, { y: 1.55 });
    game.aim(0, 1.55, -30);
    skill(game, id);
    game.frames(seconds(0.3));
    assert.equal(charge()?.health, 30, 'feriu antes de o Bumerangue chegar');
    game.frames(seconds(3));
    assert.equal(charge(), undefined);
  });

  test(`T-56 encontro 3: a investida do ${role} não fere na hora o Muro longe e para nele`, async (t) => {
    const game = await arena(t, id, 'riot_shield', { distance: 25 });
    game.put(game.targetId, 20, 0);
    const wall = put(game, 'instant_wall', 0, -4);
    game.aim(0, 1.3, -30);
    skill(game, id);
    assert.equal(wall().health, 300, 'feriu na hora');
    game.frames(seconds(1));
    const { z } = game.body(id);
    assert.ok(z > -4 + THICK + 0.2 && z < -2.5, `parou em z=${z}`);
    assert.equal(wall().health, 300, 'a investida feriu o Muro');
  });

  test(`T-56 encontro 4: o golpe do ${role} com o Bumerangue no ar não fere objeto`, async (t) => {
    const game = await arena(t, id, 'boomerang', { distance: 25 });
    game.put(game.targetId, 20, 0);
    const wall = put(game, 'instant_wall', 0, -1.6);
    game.aim(30, 1.3, 0);
    skill(game, id);
    game.frames(4);
    const [host] = game.peers;
    // O golpe que um convidado enviaria mesmo com o Bumerangue no ar.
    const swing = () => {
      if (id === 'b') {
        host.game._handleIncomingMelee('b', { type: MSG.MELEE_ATTACK, weaponId: 'boomerang', isSkill: false,
          dir: { x: 0, y: 0, z: -1 }, hits: [] });
      }
    };
    game.aim(0, 1.3, -1.6);
    game.trigger();
    swing();
    game.frames(2);
    assert.equal(wall().health, 300);
    // Controle: com o Bumerangue de volta, o mesmo golpe fere.
    game.frames(seconds(3.3));
    game.aim(0, 1.3, -1.6);
    game.trigger();
    game.frames(2);
    assert.equal(wall().health, 266);
  });

  for (const [weaponId, run] of [
    ['saw_launcher', (game) => { game.aim(0, 1.3, -20); game.trigger(); game.frames(seconds(1)); }],
    ['harpoon', (game) => { game.aim(0, 1.3, -6); game.trigger(); game.frames(seconds(1.5)); }],
    ['gauss', (game) => { game.aim(0, 1.3, -6); game.charge(seconds(1.4) + 4); game.frames(5); }],
  ]) {
    test(`T-56 encontro 5: o Escudo de frente para o tiro de ${weaponId} do ${role}`, async (t) => {
      const game = await arena(t, id, weaponId);
      hold(game, game.targetId, 'melee', 'riot_shield');
      face(game, game.targetId, Math.PI);
      game.put('c', 0, -10);
      game.frames(seconds(1));
      run(game);
      assert.equal(game.health(), 100, 'feriu');
      const rival = game.body(game.targetId);
      assert.ok(Math.hypot(rival.x, rival.z + 6) < 0.1, `puxado para ${rival.x}, ${rival.z}`);
      if (weaponId === 'saw_launcher') {
        for (const peer of game.peers) assert.equal(game.discs(peer).length, 0, `o disco ficou em ${peer.id}`);
        assert.equal(game.health('c'), 100, 'o disco passou');
      }
      // O Escudo perdeu vida: o tiro chegou nele.
      const state = player(game.peers[0], game.targetId).oddStatus.shield;
      assert.ok(state.health < 200, `o tiro não chegou ao Escudo (${state.health})`);
    });
  }
}
