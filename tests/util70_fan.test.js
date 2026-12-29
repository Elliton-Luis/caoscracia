// Task 70, Ventilador, no jogo real no host e no convidado. Suposição: é um objeto colocado.
// Jogado de [0, 0] olhando para -z, ele fica virado para -z.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { sentOf } from './fake_party_game.js';
import { exists, listing, utility } from './util70_range.js';

const ID = 'fan';
listing(ID, 'Ventilador', 28);

async function blowing(t, owner = 'a', options = {}) {
  exists(ID);
  const game = await utility(t, { shooterId: owner, ...options });
  const item = game.put(ID, { by: owner });
  const { x, z } = item.point;
  game.stand(owner, -22, -22);
  // Quanto "id" anda sozinho em 1 s, a partir de (dx, dz) do ventilador.
  const pushed = (id, dx, dz) => {
    game.stand(id, x + dx, z + dz);
    game.walk(id, 1, {});
    const body = game.own(id);
    const moved = { x: body.x - (x + dx), z: body.z - (z + dz) };
    game.stand(id, 22, 22);
    return moved;
  };
  return { ...game, item, x, z, pushed };
}

for (const [role, id, owner] of [['convidado', 'b', 'a'], ['host', 'a', 'b'], ['dono', 'a', 'a']]) {
  test(`T-70 Ventilador: empurra o ${role} à frente, para longe, sem passar de 9 m`, async (t) => {
    const game = await blowing(t, owner);
    const moved = game.pushed(id, 0, -3);
    assert.ok(moved.z < -4.5 && moved.z > -6.5, `andou ${moved.z}`);
    assert.ok(Math.abs(moved.x) < 0.5, `desviou ${moved.x}`);
  });
}

for (const [name, y] of [['no chão', 0], ['no ar', 1.5]]) {
  test(`T-70 Ventilador: ${name}, 13 m/s perto e metade a 7,5 m`, async (t) => {
    const game = await blowing(t);
    // Distância percorrida pelo convidado em "seconds", a partir de "metres" do ventilador.
    const carried = (metres, seconds) => {
      game.stand('b', game.x, game.z - metres, y);
      game.wait(seconds);
      return game.z - metres - game.own('b').z;
    };
    const near = carried(2, 0.2);
    assert.ok(near > 2.2 && near < 2.8, `${near} m em 0,2 s`);
    game.stand('b', 22, 22);
    game.wait(1);
    const far = carried(7.5, 0.1);
    assert.ok(far > 0.35 && far < 0.85, `${far} m em 0,1 s`);
  });
}

for (const [role, id] of [['convidado', 'b'], ['host', 'a']]) {
  for (const sprint of [false, true]) {
    test(`T-70 Ventilador: o ${role} ${sprint ? 'que corre' : 'que anda'} contra o vento vai para trás`, async (t) => {
      const game = await blowing(t, id === 'a' ? 'b' : 'a');
      game.stand(id, game.x, game.z - 4);
      // O olhar fica em -z: "para trás" leva na direção do ventilador.
      game.walk(id, 0.3, { moveZ: -1, sprint });
      assert.ok(game.own(id).z < game.z - 5, `chegou a ${game.own(id).z - game.z}`);
    });
  }
}

for (const [name, fan] of [['sem ventilador, a galinha vai até o rival', false], ['o vento leva a galinha para trás', true]]) {
  test(`T-70 Ventilador: ${name}`, async (t) => {
    exists(ID);
    const game = await utility(t);
    game.infinite();
    const { x, z } = game.put(ID, { from: [0, 0] }).point;
    if (!fan) game.wait(13);
    // O rival fica atrás do ventilador: a galinha anda contra o vento.
    game.stand('b', x, z + 20);
    const chicken = game.put('chicken_bomb', { from: [x, z - 2] });
    game.stand('a', -22, -22);
    game.wait(1);
    const at = game.boxCenter(game.host, chicken.meshes.get(game.host));
    assert.ok(at, 'a galinha sumiu');
    assert.ok(fan ? at.z < z - 5 : at.z > z - 2, `galinha em ${at.z - z}`);
  });
}

for (const [name, dx, dz] of [['atrás', 0, 3], ['ao lado do corredor', 2.2, -4], ['a mais de 9 m', 0, -10]]) {
  test(`T-70 Ventilador: não empurra quem está ${name}`, async (t) => {
    const game = await blowing(t, 'a');
    const moved = game.pushed('b', dx, dz);
    assert.ok(Math.hypot(moved.x, moved.z) < 0.3, `${moved.x}, ${moved.z}`);
  });
}

for (const [name, y] of [['no chão', 0], ['no ar', 1.5]]) {
  test(`T-70 Ventilador: uma parede corta o vento para quem está ${name}`, async (t) => {
    const game = await blowing(t);
    for (const peer of game.peers) {
      peer.game.world.colliders.push({ minX: game.x - 3, maxX: game.x + 3, minY: 0, maxY: 4,
        minZ: game.z - 2.2, maxZ: game.z - 2 });
    }
    game.stand('b', game.x, game.z - 4, y);
    game.wait(0.3);
    assert.ok(Math.abs(game.own('b').z - (game.z - 4)) < 0.3, `${game.own('b').z - game.z}`);
  });
}

test('T-70 Ventilador: empurra a granada em voo, nas duas telas', async (t) => {
  const game = await blowing(t);
  for (const peer of game.peers) {
    peer.game.world.spawnGrenade({ id: 'g', shooterId: 'c', grenadeType: 'frag', velocity: { x: 0, y: 3, z: 0 },
      origin: { x: game.x, y: 1, z: game.z - 3 }, fuse: 20 });
  }
  game.wait(0.6);
  for (const peer of game.peers) {
    const z = peer.game.world.grenades.get('g').z;
    assert.ok(z < game.z - 3.5, `${peer.id}: ${z - game.z}`);
  }
});

test('T-70 Ventilador: desvia o foguete que cruza o corredor', async (t) => {
  const game = await blowing(t);
  game.equip('primary', 'bazooka');
  game.wait(2);
  game.stand('a', game.x + 8, game.z - 4);
  game.trigger({ x: game.x - 8, y: 1.4, z: game.z - 4 }, 'a');
  game.wait(2);
  const [blast] = sentOf(game.host, MSG.ROCKET_EXPLODE);
  // Sem vento ele estoura em z - 4. Ele passa pelo corredor de 2,4 m em poucos quadros: desvia pouco.
  assert.ok(blast && blast.point.z < game.z - 4.1, `z ${blast && blast.point.z - game.z}`);
});

test('T-70 Ventilador: fica 12 s; o 2º da mesma pessoa tira o 1º', async (t) => {
  const game = await blowing(t);
  game.wait(10);
  assert.ok(game.alive(game.item), 'sumiu cedo');
  game.wait(2.5);
  assert.ok(!game.alive(game.item), 'ficou');
  game.infinite();
  const first = game.put(ID, { from: [0, 0] });
  const second = game.put(ID, { from: [10, 0] });
  assert.deepEqual([game.alive(first), game.alive(second)], [false, true]);
});

test('T-70 Ventilador: 80 de vida, aguenta 2 tiros de AK-47 e cai no 3º', async (t) => {
  const game = await blowing(t);
  game.infinite();
  game.shoot(game.item, 'a');
  game.shoot(game.item, 'a');
  assert.ok(game.alive(game.item), 'caiu cedo');
  game.shoot(game.item, 'a');
  assert.ok(!game.alive(game.item), 'não caiu');
});

for (const [name, leave] of [['a morte do dono', (game) => game.host.game._hostProcessHit('a', 'b', 999, false, false, 'ak47')],
  ['a saída do dono', (game) => game.leave()], ['a troca de mapa', (game) => game.changeMap()]]) {
  test(`T-70 Ventilador Nunca: ${name} não deixa ventilador`, async (t) => {
    const game = await blowing(t, 'b');
    leave(game);
    game.wait(0.3);
    assert.equal(game.host.game.placed.items.size, 0);
  });
}

test('T-70 Ventilador forjado: o convidado não coloca ventilador por mensagem', async (t) => {
  exists(ID);
  const game = await utility(t);
  game.host.game._onEventMessage('b', { type: MSG.PLACED_ADD, id: 'x', itemType: ID, ownerId: 'b',
    point: { x: 0, y: 0, z: 0 }, yaw: 0 });
  game.wait(0.3);
  assert.equal(game.host.game.placed.items.size, 0);
});
