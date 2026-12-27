// Task 54, comportamento 1: o Boneco de Posto no mapa.
import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeAppearance } from '../src/appearance.js';
import { player, run } from './fake_party_game.js';
import { decoyRange, live } from './live_items_range.js';
import { createExtrudedWeaponGeometry } from '../src/textures.js';

// Formas e cores do Boneco, para comparar donos diferentes.
const looks = (meshes) => meshes.map((m) => `${m.geometry?.type}:${JSON.stringify(m.geometry?.parameters)}:${m.material?.color?.getHexString?.()}`).sort();

async function decoyOf(t, { outfit, weapon }) {
  const game = await live(t);
  for (const peer of game.peers) player(peer, 'a').appearance = normalizeAppearance({ outfit });
  if (weapon) game.equip(weapon[0], weapon[1]);
  return game.put('decoy', { from: [0, 6] }).meshes.get(game.host);
}

test('T-54 comp. 1: o Boneco nasce de pé onde assenta, do tamanho de uma pessoa', async (t) => {
  const game = await decoyRange(t);
  const center = game.centerOf(game.decoy);
  assert.ok(game.decoy.point.y < 0.2, `não assentou no chão: ${game.decoy.point.y}`);
  assert.ok(Math.hypot(center.x - game.decoy.point.x, center.z - game.decoy.point.z) < 0.7);
  assert.ok(center.y > 0.6 && center.y < 1.6, `centro em y=${center.y}`);
});

test('T-54 comp. 1: o Boneco tem a roupa do dono', async (t) => {
  const suit = looks(await decoyOf(t, { outfit: 'terno' }));
  const police = looks(await decoyOf(t, { outfit: 'policia' }));
  assert.ok(suit.length > 0);
  assert.notDeepEqual(suit, police);
});

// Com a tela falsa o desenho da arma sai vazio: o que a identifica é a geometria guardada de cada arma.
for (const [slot, weapon, other] of [['primary', 'ak47', 'bazooka'], ['primary', 'bazooka', 'ak47']]) {
  test(`T-54 comp. 1: o Boneco de quem segura ${weapon} tem essa arma`, async (t) => {
    const shapes = (await decoyOf(t, { outfit: 'terno', weapon: [slot, weapon] })).map((mesh) => mesh.geometry);
    assert.ok(shapes.includes(createExtrudedWeaponGeometry(weapon)), 'sem a arma do dono');
    assert.ok(!shapes.includes(createExtrudedWeaponGeometry(other)));
  });
}

test('T-54 comp. 1: o Boneco balança', async (t) => {
  const game = await decoyRange(t);
  const pose = () => {
    game.host.game.scene.updateMatrixWorld(true);
    return JSON.stringify(game.decoy.meshes.get(game.host).map((m) => m.matrixWorld.elements.map((v) => v.toFixed(3))));
  };
  const first = pose();
  run(game.host, 400);
  assert.notEqual(pose(), first);
});

test('T-54 comp. 1: o Boneco não bloqueia a passagem', async (t) => {
  const game = await decoyRange(t);
  const { point } = game.decoy;
  assert.equal(game.colliders().length, 0);
  game.stand('a', point.x, point.z + 3);
  player(game.host, 'a').yaw = 0;
  game.host.game.input.getMoveInput = () => ({ moveX: 0, moveZ: 1, jump: false, sprint: false, crouch: false, fire: false });
  game.wait(1.5);
  assert.ok(player(game.host, 'a').z < point.z - 1, `parou em z=${player(game.host, 'a').z}`);
});
