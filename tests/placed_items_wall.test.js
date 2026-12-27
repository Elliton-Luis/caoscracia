// Task 53, comportamentos 4 e 7; "Nunca um jogador fica preso".
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { idleInput, player, sentOf } from './fake_party_game.js';
import { attached, sceneMeshes, yard } from './placed_items_range.js';

async function walled(t, options) {
  const game = await yard(t, options);
  const wall = game.put('instant_wall');
  const box = game.boxOf(game.colliders());
  return { ...game, wall, box, mid: { x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2 } };
}

test('T-53 comp. 4: o Muro tem 3,6 x 2,4 x 0,35 m, de frente para o dono, nas duas telas', async (t) => {
  const game = await walled(t);
  for (const peer of game.peers) {
    const box = game.boxOf(game.colliders(peer));
    const size = [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z];
    [3.6, 2.4, 0.35].forEach((value, i) => assert.ok(Math.abs(size[i] - value) < 0.1, `${peer.id}: ${size}`));
  }
});

for (const shooterId of ['a', 'b']) {
  test(`T-53 comp. 4: o Muro para o corpo, a bala e o míssil de "${shooterId}"`, async (t) => {
    const game = await walled(t, { shooterId });
    const { box, mid } = game;
    game.stand('c', mid.x, box.min.z - 1);
    game.stand(shooterId, mid.x, box.max.z + 2);
    game.trigger({ x: mid.x, y: 1, z: box.min.z - 1 });
    assert.equal(game.health('c'), 100, 'a bala atravessou');
    game.equip('primary', 'bazooka');
    // O host conta a cadência da Bazuca desde o tiro anterior do convidado.
    game.wait(2);
    game.stand(shooterId, mid.x, box.max.z + 6);
    game.trigger({ x: mid.x, y: 1, z: box.max.z });
    // O míssil do convidado leva mais de 20 quadros para estourar na face do Muro.
    game.wait(2);
    // A área do míssil não confere linha de visão nos jogadores; o contrato só exige parar o projétil.
    const [blast] = sentOf(game.host, MSG.ROCKET_EXPLODE);
    assert.ok(blast.point.z > box.max.z - 0.3, `o míssil atravessou: ${blast.point.z}`);
    game.heal();
    const body = player(game.shooter, shooterId);
    game.stand(shooterId, mid.x, box.max.z + 2);
    body.yaw = 0;
    game.shooter.game.input.getMoveInput = () => ({ ...idleInput(), moveZ: 1 });
    game.wait(2);
    assert.ok(body.z > box.max.z, `atravessou andando: ${body.z}`);
  });
}

test('T-53 comp. 4: o Muro para a granada em voo', async (t) => {
  const game = await walled(t);
  const { box, mid } = game;
  for (const peer of game.peers) {
    peer.game.world.spawnGrenade({ id: 'ball', shooterId: 'c', grenadeType: 'frag', velocity: { x: 0, y: 2, z: -12 },
      origin: { x: mid.x, y: 1.2, z: box.max.z + 1.5 }, fuse: 5 });
  }
  game.wait(0.6);
  for (const peer of game.peers) assert.ok(peer.game.world.grenades.get('ball').z > box.max.z, peer.id);
});

for (const id of ['c', 'b', 'a']) {
  test(`T-53 comp. 4 e Nunca preso: com "${id}" no lugar o Muro espera; livre em menos de 2 s, aparece`, async (t) => {
    const game = await walled(t);
    const { mid } = game;
    game.wait(36);
    game.host.outbox.length = 0;
    game.guest.read = 0;
    game.toss('instant_wall');
    // O ocupante chega antes de o arremesso assentar.
    const occupy = () => game.stand(id, mid.x, mid.z);
    for (let i = 0; i < 24; i++) { occupy(); game.step(); }
    for (const peer of game.peers) assert.equal(game.colliders(peer).length, 0, `${peer.id}: preso`);
    game.stand(id, 22, 10);
    game.wait(0.5);
    for (const peer of game.peers) assert.ok(game.colliders(peer).length > 0, `${peer.id}: não apareceu`);
  });
}

test('T-53 comp. 4: ocupado por mais de 2 s, o Muro some e não aparece depois', async (t) => {
  const game = await walled(t);
  const { mid } = game;
  game.wait(36);
  const before = new Map(game.peers.map((peer) => [peer, sceneMeshes(peer).length]));
  game.toss('instant_wall');
  for (let i = 0; i < 80; i++) { game.stand('c', mid.x, mid.z); game.step(); }
  game.stand('c', 22, -22);
  game.wait(1);
  for (const peer of game.peers) {
    assert.equal(game.colliders(peer).length, 0, peer.id);
    assert.equal(sceneMeshes(peer).length, before.get(peer), `${peer.id}: malha sobrou`);
  }
});

// Math.random fica em 0 no estande e os uuid do three se repetem: compara os próprios objetos.
const numbers = new WeakMap();
let serial = 0;
const numberOf = (object) => {
  if (object && !numbers.has(object)) numbers.set(object, ++serial);
  return numbers.get(object);
};
const look = (game, peer) => sceneMeshes(peer)
  .filter((mesh) => game.wall.meshes.get(peer).includes(mesh) || !game.seen.get(peer).has(mesh))
  .filter((mesh) => attached(peer, mesh))
  .map((m) => [m, m.geometry, m.material, m.material.map].map(numberOf).join()).sort().join('|');

test('T-53 comp. 6 e 7: o Muro racha abaixo de 50% nas duas telas e cai no 9º tiro da AK-47', async (t) => {
  const game = await yard(t);
  const seen = new Map(game.peers.map((peer) => [peer, new Set(sceneMeshes(peer))]));
  game.wall = game.put('instant_wall');
  game.seen = seen;
  for (let i = 0; i < 4; i++) game.shoot(game.wall);
  const whole = game.peers.map((peer) => look(game, peer));
  game.shoot(game.wall);
  game.peers.forEach((peer, i) => assert.notEqual(look(game, peer), whole[i], `${peer.id}: sem rachadura`));
  for (let i = 0; i < 3; i++) game.shoot(game.wall);
  assert.ok(game.alive(game.wall), 'caiu com menos de 300 de dano');
  game.shoot(game.wall);
  assert.ok(!game.alive(game.wall), 'não caiu com 306 de dano');
  for (const peer of game.peers) assert.equal(game.colliders(peer).length, 0, peer.id);
});

// Estilingue e Sinalizadora voam como projétil: um quique ou acerto tira o dano uma vez (3 levam abaixo de 150).
for (const [weapon, damage, health] of [['slingshot', 68, 96], ['flare_pistol', 52, 144]]) {
  test(`T-53 comp. 6: cada quique ou acerto de ${weapon} tira ${damage} do Muro uma vez`, async (t) => {
    const game = await yard(t);
    game.infinite();
    game.equip('secondary', weapon);
    const wall = game.put('instant_wall');
    // A recarga da Sinalizadora passa de 1 s.
    for (let i = 0; i < 3; i++) { game.shoot(wall); game.wait(2.5); }
    assert.deepEqual(sentOf(game.host, MSG.PLACED_HURT).map((msg) => msg.health), [health]);
    assert.ok(game.alive(wall));
  });
}
