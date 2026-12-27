// Task 53, decisões (tabela), comportamentos 1 e 10.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { sentOf } from './fake_party_game.js';
import { ADD, sceneMeshes, TYPES, yard } from './placed_items_range.js';

const TABLE = [['frog_mine', 30, 60], ['c4', 35, 45], ['instant_wall', 30, 12], ['trampoline', 25, 15]];

for (const [type, cooldown, life] of TABLE) {
  for (const shooterId of ['a', 'b']) {
    test(`T-53 tabela: ${type} de "${shooterId}" vira objeto, dura ${life} s e sai das duas telas`, async (t) => {
      const game = await yard(t, { shooterId });
      const item = game.put(type);
      assert.equal(item.ownerId, shooterId);
      assert.ok(item.meshes.get(game.host).length, 'host sem malha');
      assert.ok(item.meshes.get(game.guest).length, 'convidado sem malha');
      for (const peer of game.peers) {
        assert.equal(item.meshes.get(peer).filter((mesh) => mesh.visible).length, 1, `${peer.id}: mais de 1 draw call`);
      }
      game.wait(life - 2);
      assert.ok(game.alive(item), 'sumiu cedo');
      game.wait(4);
      assert.ok(!game.alive(item), 'não sumiu');
      for (const peer of game.peers) {
        const left = item.meshes.get(peer).filter((mesh) => sceneMeshes(peer).includes(mesh) && mesh.visible);
        assert.equal(left.length, 0, `malha sobrou em ${peer.id}`);
        assert.equal(game.colliders(peer).length, 0, `colisor sobrou em ${peer.id}`);
      }
    });
  }

  test(`T-53 tabela: ${type} recarrega em ${cooldown} s`, async (t) => {
    const game = await yard(t);
    game.toss(type);
    const thrown = () => sentOf(game.host, MSG.GRENADE_THROW).length;
    assert.equal(thrown(), 1, `${type} não saiu pela tecla`);
    game.wait(cooldown - 2);
    // A C4 parada detona com a tecla; por isso a conta é só de arremessos.
    game.toss(type);
    game.wait(0.1);
    game.toss(type);
    assert.equal(thrown(), 1, 'saiu antes da recarga');
    game.wait(3);
    game.toss(type);
    assert.equal(thrown(), 2, 'não recarregou');
  });
}

for (const [type, cooldown] of TABLE) {
  test(`T-53 tabela: o host impõe a recarga de ${cooldown} s ao ${type} forjado pelo convidado`, async (t) => {
    const game = await yard(t);
    const forge = (id) => {
      game.host.game._onEventMessage('b', { type: MSG.GRENADE_THROW, id, shooterId: 'b', grenadeType: type,
        origin: { x: 0, y: 1.6, z: 0 }, velocity: { x: 0, y: -8, z: -8 } });
      game.wait(0.2);
      return sentOf(game.host, MSG.GRENADE_THROW).map((msg) => msg.id);
    };
    assert.deepEqual(forge('gr-b-1'), ['gr-b-1'], 'o primeiro foi recusado');
    assert.deepEqual(forge('gr-b-2'), ['gr-b-1'], 'repetiu na hora');
    // Folga de 10% para o atraso da rede, como na munição infinita.
    game.wait(cooldown * 0.85);
    assert.deepEqual(forge('gr-b-3'), ['gr-b-1'], 'repetiu antes da recarga');
    game.wait(cooldown * 0.15);
    assert.deepEqual(forge('gr-b-4'), ['gr-b-1', 'gr-b-4'], 'não recarregou');
  });
}

for (const [type, limit] of [['frog_mine', 2], ['instant_wall', 1], ['trampoline', 1]]) {
  test(`T-53 comp. 1 e 10: com munição infinita, ${type} acima de ${limit} tira o mais antigo sem efeito`, async (t) => {
    const game = await yard(t);
    game.infinite();
    const items = [];
    for (let i = 0; i < limit; i++) items.push(game.put(type, { from: [i * 6 - 6, 0] }));
    assert.equal(game.live(type).length, limit);
    // Um rival ao alcance do mais antigo prova que a remoção não explode.
    game.stand('c', items[0].point.x + 3, items[0].point.z);
    const newest = game.put(type, { from: [8, 0] });
    assert.deepEqual(game.live(type).map((i) => i.id), [...items.slice(1).map((i) => i.id), newest.id]);
    assert.equal(game.health('c'), 100);
  });
}

test('T-53 comp. 1 e 10: o convidado que força dois arremessos de C4 fica com uma só, a nova', async (t) => {
  const game = await yard(t, { shooterId: 'b' });
  game.infinite();
  game.toss('c4');
  const forged = structuredClone(sentOf(game.shooter, MSG.GRENADE_THROW)[0]
    ?? { type: MSG.GRENADE_THROW, id: 'x', shooterId: 'b', grenadeType: 'c4', origin: { x: 0, y: 1.6, z: 0 },
      velocity: { x: 0, y: -10, z: -10 } });
  game.wait(3);
  game.host.game._onEventMessage('b', { ...forged, id: 'gr-b-77' });
  game.wait(3);
  assert.equal(game.adds('c4').length, 2);
  assert.deepEqual(game.live('c4').map((i) => i.id), [game.adds('c4')[1].id]);
});

test('T-53 comp. 1: o limite é por pessoa; o objeto de outro não sai', async (t) => {
  const game = await yard(t);
  const mine = game.put('trampoline');
  const theirs = game.put('trampoline', { by: 'b', from: [8, 0] });
  assert.deepEqual(game.live('trampoline').map((i) => i.id), [mine.id, theirs.id]);
});

const BANS = [
  ['arma forçada', (game) => { game._chaosEffects = { forcedWeapon: 'knife' }; }],
  ['objetivo que limita armas', (game) => Object.defineProperty(game.objective, 'limitsWeapons', { value: true })],
];
for (const [label, ban] of BANS) {
  test(`T-53 comp. 10: com ${label}, nenhuma das quatro sai, nem forçada pelo convidado`, async (t) => {
    const game = await yard(t);
    const placed = game.put('trampoline', { from: [10, 0] });
    game.peers.forEach((peer) => ban(peer.game));
    game.host.outbox.length = 0;
    for (const type of TYPES) {
      game.toss(type);
      game.host.game._onEventMessage('b', { type: MSG.GRENADE_THROW, id: `gr-b-${type}`, shooterId: 'b',
        grenadeType: type, origin: { x: 0, y: 1.6, z: 0 }, velocity: { x: 0, y: -8, z: -8 } });
    }
    game.wait(3);
    assert.equal(sentOf(game.host, ADD).length, 0);
    assert.ok(game.alive(placed), 'o que já estava no mapa saiu');
  });
}

test('T-53 comp. 10: na preparação do Golpe (ações bloqueadas) a tecla não arremessa', async (t) => {
  const game = await yard(t);
  game.put('trampoline', { from: [10, 0] });
  Object.defineProperty(game.host.game.coup, 'blocksActions', { value: true });
  game.host.outbox.length = 0;
  for (const type of TYPES) game.toss(type);
  game.wait(3);
  assert.equal(sentOf(game.host, ADD).length, 0);
});
