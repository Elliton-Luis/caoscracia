// Task 68: parede e chão na volta, a Bolha que corta a volta e o teto de 12 no ar.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { BUBBLE_RADIUS } from '../src/bubble_shell.js';
import { flight, ID, meshes, ready, ROLES, seconds } from './boomerang_gun_range.js';
import { rules } from './fake_party_game.js';
import { attached, yard } from './placed_items_range.js';

// Ponto do caminho de volta (depois da ponta) mais perto de z.
function backAt(path, z) {
  const tip = path.reduce((far, point, i) => (point.z < path[far].z ? i : far), 0);
  return path.slice(tip).reduce((best, point) => (Math.abs(point.z - z) < Math.abs(best.z - z) ? point : best));
}

// Um voo com o alvo longe; na ponta, o alvo vai para "spot" e a parede, se houver, aparece.
async function returning(t, id, wall) {
  const game = await ready(t, id);
  game.put(game.targetId, 25, 25);
  const first = flight(game).paths.get(game.peers[0]);
  const at = backAt(first, -10);
  const side = at.x < 0 ? -1 : 1;
  // O 3º tiro repete o lado do 1º.
  game.trigger();
  game.wait(2.5);
  game.trigger();
  game.frames(seconds(0.8));
  if (wall) {
    const x = [at.x + side * 0.3, at.x + side * 0.34].sort((a, b) => a - b);
    game.wall({ x, z: [-12, -8] });
  }
  game.put(game.targetId, at.x + side * 0.65, -10);
  game.wait(2);
  return game;
}

for (const [role, id] of ROLES) {
  test(`T-68 comp. 5 controle: sem parede, a volta do ${role} fere quem está ao lado`, async (t) => {
    assert.equal((await returning(t, id, false)).taken(), 12);
  });

  test(`T-68 comp. 5: a volta do ${role} não fere quem está atrás da parede`, async (t) => {
    assert.equal((await returning(t, id, true)).taken(), 0);
  });

  test(`T-68 comp. 5: o chão faz o bumerangue do ${role} voltar para a mão`, async (t) => {
    const game = await ready(t, id);
    game.put(game.targetId, 25, 25);
    game.floor();
    game.aim(0, 0, -6);
    const { paths } = flight(game);
    for (const peer of game.peers) {
      const path = paths.get(peer);
      assert.ok(path.every((p) => p.y > -0.4 && p.z > -8), `${peer.id}: atravessou o chão`);
      assert.ok(Math.hypot(path.at(-1).x, path.at(-1).z) < 2.5, `${peer.id}: não voltou`);
    }
  });

  test(`T-68 comp. 2: com munição infinita, o ${role} tem no máximo 12 bumerangues na cena`, async (t) => {
    const game = await ready(t, id);
    game.put(game.targetId, 25, 25);
    const before = new Map(game.peers.map((peer) => [peer, new Set(meshes(peer))]));
    const fresh = (peer) => meshes(peer).filter((mesh) => !before.get(peer).has(mesh)).length;
    game.trigger();
    game.frames(seconds(0.5));
    const each = new Map(game.peers.map((peer) => [peer, fresh(peer)]));
    game.wait(3);
    for (const peer of game.peers) rules(peer, 'infinite_ammo');
    const most = new Map(game.peers.map((peer) => [peer, 0]));
    game.frames(seconds(3), { [id]: { fire: true } }, () => {
      for (const peer of game.peers) most.set(peer, Math.max(most.get(peer), fresh(peer) / each.get(peer)));
    });
    assert.ok(game.shots().length > 13, `só ${game.shots().length} tiros`);
    for (const peer of game.peers) assert.ok(most.get(peer) >= 9 && most.get(peer) <= 12, `${peer.id}: ${most.get(peer)}`);
  });
}

// O atirador lança longe da Bolha e passa para o outro lado dela: a volta tem de cruzar a casca.
async function crossing(t, expired) {
  const game = await yard(t);
  game.equip('primary', ID);
  const centre = game.put('bubble', { from: [0, 6] }).point;
  // A Bolha dura 5 s: no controle, ela já acabou.
  if (expired) game.wait(6);
  const start = { x: centre.x - 10, z: centre.z + 10 };
  const home = { x: centre.x + 10, z: centre.z + 9.5 };
  game.stand('a', start.x, start.z);
  // Dentro da Bolha, no caminho da ponta até a mão nova.
  game.stand('c', centre.x, centre.z);
  const before = new Set(meshes(game.host));
  game.trigger({ x: start.x, y: 1.6, z: start.z - 19.5 });
  game.wait(0.3);
  game.stand('a', home.x, home.z);
  // A mesma malha do começo ao fim: outra que apareça depois não entra no caminho.
  const [blade] = meshes(game.host).filter((item) => !before.has(item));
  assert.ok(blade, 'nada no ar');
  const path = [];
  for (let i = 0; i < 60; i++) {
    game.step();
    game.host.game.scene.updateMatrixWorld(true);
    if (attached(game.host, blade)) path.push(new THREE.Vector3().setFromMatrixPosition(blade.matrixWorld));
  }
  const nearest = Math.min(...path.map((p) => Math.hypot(p.x - centre.x, p.z - centre.z)));
  const end = path.at(-1);
  return { nearest, missing: Math.hypot(end.x - home.x, end.z - home.z), hurt: 100 - game.health('c') };
}

test('T-68 comp. 5 controle: sem a Bolha, a volta cruza o lugar dela e chega à mão', async (t) => {
  const game = await crossing(t, true);
  assert.ok(game.nearest < 2, `passou a ${game.nearest} m do centro`);
  assert.ok(game.missing < 2.5, `sumiu a ${game.missing} m da mão`);
  assert.equal(game.hurt, 12, `passou a ${game.nearest} m do alvo`);
});

test('T-68 comp. 5: a Bolha corta a volta, o bumerangue some e não fere quem está dentro', async (t) => {
  const game = await crossing(t, false);
  assert.ok(game.nearest > BUBBLE_RADIUS - 1.3, `entrou na Bolha: ${game.nearest}`);
  assert.ok(game.missing > 3, 'chegou à mão');
  assert.equal(game.hurt, 0);
});
