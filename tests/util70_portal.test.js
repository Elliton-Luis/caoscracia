// Task 70, Portal, no jogo real no host e no convidado. Suposição: cada porta é um objeto colocado "portal".
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { idleInput } from './fake_party_game.js';
import { PROTECTED } from './cow_drop_range.js';
import { exists, listing, utility } from './util70_range.js';

const ID = 'portal';
listing(ID, 'Portal', 35);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

async function doors(t, options) {
  exists(ID);
  const game = await utility(t, options);
  const blue = game.put(ID, { by: 'a', from: [0, 0] });
  const orange = game.put(ID, { by: 'a', from: [12, 0] });
  game.stand('a', -22, -22);
  // Põe "id" na porta e espera um pouco.
  const enter = (id, door) => {
    game.stand(id, door.point.x, door.point.z);
    game.wait(0.3);
    return { x: game.own(id).x, z: game.own(id).z };
  };
  return { ...game, blue, orange, enter };
}

for (const [id, role] of [['b', 'convidado'], ['a', 'host']]) {
  test(`T-70 Portal: o ${role} entra numa porta e sai pela outra, nas duas telas`, async (t) => {
    const game = await doors(t);
    const at = game.enter(id, game.blue);
    assert.ok(flat(at, game.orange.point) < 3, `parou em ${at.x}, ${at.z}`);
    for (const peer of game.peers) {
      assert.ok(flat(peer.game.players.get(id), game.orange.point) < 3, `${peer.id} não vê a saída`);
    }
  });

  test(`T-70 Portal: o ${role} espera 0,8 s antes de entrar de novo`, async (t) => {
    const game = await doors(t);
    game.enter(id, game.blue);
    assert.ok(flat(game.enter(id, game.orange), game.orange.point) < 1, 'voltou antes de 0,8 s');
    game.stand(id, 22, 22);
    game.wait(1);
    assert.ok(flat(game.enter(id, game.orange), game.blue.point) < 3, 'não entrou depois de 1 s');
  });
}

test('T-70 Portal: pessoas de todos os times passam', async (t) => {
  const game = await doors(t);
  game.teams({ a: 0, b: 0, c: 1 });
  assert.ok(flat(game.enter('b', game.blue), game.orange.point) < 3);
});

test('T-70 Portal Nunca: o host aceita a posição nova do convidado e recusa a antiga', async (t) => {
  const game = await doors(t);
  let old = null;
  game.guest.game.net.broadcastState = (msg) => { old ??= structuredClone(msg); game.guest.states.push(structuredClone(msg)); };
  game.stand('b', 20, 20);
  game.wait(0.2);
  game.enter('b', game.blue);
  assert.ok(old, 'sem estado do convidado');
  game.host.game._onStateMessage('b', old);
  game.wait(0.2);
  assert.ok(flat(game.host.game.players.get('b'), game.orange.point) < 3, 'voltou à posição antiga');
});

test('T-70 Portal: uma porta só não leva; sem a 2ª em 15 s ela some e a recarga começa', async (t) => {
  exists(ID);
  const game = await utility(t);
  const blue = game.put(ID, { by: 'a', from: [0, 0] });
  game.stand('a', -22, -22);
  game.stand('b', blue.point.x, blue.point.z);
  game.wait(0.3);
  assert.ok(flat(game.own('b'), blue.point) < 0.5);
  game.stand('b', 22, 22);
  game.wait(12);
  assert.ok(game.alive(blue), 'sumiu cedo');
  game.wait(3.5);
  assert.ok(!game.alive(blue), 'ficou');
  assert.ok(game.cooldown(ID) > 25, `recarga ${game.cooldown(ID)}`);
});

test('T-70 Portal: ligadas, as portas duram 20 s', async (t) => {
  const game = await doors(t);
  game.wait(18);
  assert.equal(game.items(ID).length, 2, 'sumiram cedo');
  game.wait(2.5);
  assert.equal(game.items(ID).length, 0);
});

test('T-70 Portal: porta com 100 de vida aguenta 2 tiros de AK-47; o 3º tira as duas', async (t) => {
  const game = await doors(t);
  game.infinite();
  game.shoot(game.blue, 'a');
  game.shoot(game.blue, 'a');
  assert.equal(game.items(ID).length, 2, 'caiu cedo');
  game.shoot(game.blue, 'a');
  assert.equal(game.items(ID).length, 0);
});

test('T-70 Portal: a velocidade de quem sai aponta para a frente da saída', async (t) => {
  exists(ID);
  const game = await utility(t);
  const blue = game.put(ID, { by: 'a', from: [0, 0] });
  // A 2ª porta é jogada para -x: a frente dela fica no eixo x.
  const orange = game.put(ID, { by: 'a', from: [12, 0], look: [-0.7, -0.7, 0] });
  game.stand('a', -22, -22);
  game.stand('b', blue.point.x, blue.point.z + 1.5);
  const peer = game.guest.game;
  peer.camera.quaternion.set(0, 0, 0, 1);
  peer.input.getMoveInput = () => ({ ...idleInput(), moveZ: 1 });
  const out = () => flat(game.own('b'), orange.point) < 3;
  for (let i = 0; i < 40 && !out(); i++) game.step();
  assert.ok(out(), 'não saiu pela outra porta');
  const { vx, vz } = game.own('b');
  assert.ok(Math.abs(vx) > 3 && Math.abs(vx) > 3 * Math.abs(vz), `velocidade ${vx}, ${vz}`);
});

test('T-70 Portal: a granada não passa', async (t) => {
  const game = await doors(t);
  for (const peer of game.peers) {
    peer.game.world.spawnGrenade({ id: 'g', shooterId: 'c', grenadeType: 'frag', velocity: { x: 0, y: 2, z: -6 },
      origin: { x: game.blue.point.x, y: 0.6, z: game.blue.point.z + 1.5 }, fuse: 20 });
  }
  game.wait(0.6);
  for (const peer of game.peers) assert.ok(flat(peer.game.world.grenades.get('g'), game.orange.point) > 5, peer.id);
});

for (const [name, spoil] of [
  ['sólido', (peer, spot) => peer.game.world.colliders.push({ minX: spot.x - 4, maxX: spot.x + 4, minY: 0, maxY: 5,
    minZ: spot.z - 4, maxZ: spot.z + 4 })],
  ['um buraco', (peer, spot) => { peer.game.mapData.groundHoles = [{ minX: spot.x - 4, maxX: spot.x + 4,
    minZ: spot.z - 4, maxZ: spot.z + 4 }]; }],
]) {
  test(`T-70 Portal Nunca: com a saída tomada por ${name}, nada acontece`, async (t) => {
    const game = await doors(t);
    for (const peer of game.peers) spoil(peer, game.orange.point);
    assert.ok(flat(game.enter('b', game.blue), game.blue.point) < 0.6);
  });
}

for (const [name, protect] of Object.entries(PROTECTED)) {
  test(`T-70 Portal Nunca: a porta não cobre ${name}`, async (t) => {
    exists(ID);
    const game = await utility(t);
    const probe = game.put(ID, { by: 'a', from: [0, 0] });
    const spot = { x: probe.point.x, y: 0, z: probe.point.z };
    game.infinite();
    game.stand('a', -22, -22);
    game.wait(36);
    protect(game, spot);
    game.toss(ID, { by: 'a', from: [0, 0] });
    game.wait(3);
    for (const door of game.items(ID)) assert.ok(flat(door.point, spot) > 0.9, `porta a ${flat(door.point, spot)} m`);
  });
}

for (const [name, leave] of [['a morte do dono', (game) => game.host.game._hostProcessHit('a', 'b', 999, false, false, 'ak47')],
  ['a saída do dono', (game) => game.leave()], ['a troca de mapa', (game) => game.changeMap()]]) {
  test(`T-70 Portal Nunca: ${name} não deixa porta`, async (t) => {
    exists(ID);
    const game = await utility(t, { shooterId: 'b' });
    game.put(ID, { by: 'b', from: [0, 0] });
    game.put(ID, { by: 'b', from: [12, 0] });
    leave(game);
    game.wait(0.3);
    assert.equal(game.host.game.placed.items.size, 0);
  });
}

test('T-70 Portal forjado: o convidado não coloca porta por mensagem', async (t) => {
  exists(ID);
  const game = await utility(t);
  game.host.game._onEventMessage('b', { type: MSG.PLACED_ADD, id: 'x', itemType: ID, ownerId: 'b',
    point: { x: 0, y: 0, z: 0 }, yaw: 0 });
  game.wait(0.3);
  assert.equal(game.host.game.placed.items.size, 0);
});
