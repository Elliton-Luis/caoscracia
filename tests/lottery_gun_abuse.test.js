// Task 52, os "Nunca" e o comportamento 8 (munição infinita): o host valida o pedido do convidado.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { forced } from './lottery_gun_range.js';
import { player, rules } from './fake_party_game.js';

test('T-52 Nunca efeito escolhido na mensagem: os campos forjados são ignorados', async (t) => {
  const game = await forced(t);
  const forged = { ...game.msg, effect: 'missil', effectId: 'bazooka', lottery: 'bazooka', result: 'missil',
    roll: game.values.missil, random: game.values.missil, grenadeType: 'frag', damage: 999,
    pellets: [{ hitPoint: { x: 0, y: 1, z: -3 }, hitPlayerId: 'c', distance: 3 }] };
  assert.equal(game.inject(forged, game.values.confete), 'confete');
  assert.equal(game.inject(forged, game.values.bala), 'bala');
});

const near = (point) => Math.min(Math.hypot(point.x, point.y, point.z), Math.hypot(point.x, point.y - 1.6, point.z));
// Onde o efeito nasceu no host: projétil, utilitária ou começo do traço da bala.
const birth = (game) => {
  const { spawnRocket, spawnGrenade, addTracer } = game.log();
  return spawnRocket[0]?.[0].origin ?? spawnGrenade[0]?.[0].origin ?? addTracer[0]?.[0];
};
const FROM_ORIGIN = ['missil', 'vento', 'frag', 'molotov', 'bala'];

test('T-52 Nunca origem longe: a 4 m ou 30 m o efeito sai da posição que o host conhece', async (t) => {
  const game = await forced(t);
  const from = (x) => ({ ...game.msg, origin: { x, y: 1.6, z: 0 } });
  assert.equal(game.inject(from(2), game.values.missil), 'missil');
  assert.ok(birth(game).x > 1.5, 'origem a 2 m sem parede deve valer');
  for (const x of [4, -4, 30]) {
    for (const effect of FROM_ORIGIN) {
      assert.equal(game.inject(from(x), game.values[effect]), effect, `x=${x}`);
      assert.ok(near(birth(game)) <= 3.01, `${effect} nasceu em ${JSON.stringify(birth(game))} com origem x=${x}`);
    }
  }
});

test('T-52 Nunca origem atrás de parede: o efeito sai da posição que o host conhece', async (t) => {
  const game = await forced(t);
  game.host.game.world.colliders.push({ minX: 0.9, maxX: 1.1, minY: -1, maxY: 5, minZ: -2, maxZ: 2 });
  for (const effect of FROM_ORIGIN) {
    assert.equal(game.inject({ ...game.msg, origin: { x: 2, y: 1.6, z: 0 } }, game.values[effect]), effect);
    assert.ok(birth(game).x < 0.9, `${effect} nasceu do outro lado: ${JSON.stringify(birth(game))}`);
  }
});

test('T-52 Nunca número não finito: origem ou direção inválida recusa o tiro', async (t) => {
  const game = await forced(t);
  const { origin, direction } = game.msg;
  assert.ok(origin && direction, 'o pedido leva origem e direção');
  const forged = [['sem origem', { origin: undefined }], ['origem nula', { origin: null }],
    ['sem direção', { direction: undefined }]];
  for (const [label, bad] of [['NaN', NaN], ['infinito', Infinity], ['texto', '1'], ['nulo', null]]) {
    for (const axis of ['x', 'y', 'z']) {
      forged.push([`origem ${axis} ${label}`, { origin: { ...origin, [axis]: bad } }]);
      forged.push([`direção ${axis} ${label}`, { direction: { ...direction, [axis]: bad } }]);
    }
  }
  for (const [label, change] of forged) {
    for (const effect of ['bala', 'missil', 'frag']) {
      assert.equal(game.inject({ ...game.msg, ...change }, game.values[effect]), 'recusado', `${label}: ${effect}`);
    }
  }
});

test('T-52 Nunca acima da cadência: recusa a 600 ms e aceita a 700 ms', async (t) => {
  const game = await forced(t);
  const { missil } = game.values;
  assert.equal(game.inject(game.msg, missil), 'missil');
  assert.equal(game.inject(game.msg, missil, 600), 'recusado');
  assert.equal(game.inject(game.msg, missil, 100), 'missil');
});

test('T-52 Nunca sem munição: o 5º tiro do pente é recusado até a recarga de 2 s', async (t) => {
  const game = await forced(t);
  const { missil } = game.values;
  const results = [2500, 700, 700, 700, 700, 700, 500].map((after) => game.inject(game.msg, missil, after));
  assert.deepEqual(results, ['missil', 'missil', 'missil', 'missil', 'recusado', 'recusado', 'missil']);
});

test('T-52 comp. 8: com munição infinita o host aceita 8 tiros seguidos na cadência', async (t) => {
  const game = await forced(t);
  for (const peer of game.peers) rules(peer, 'infinite_ammo');
  const results = Array.from({ length: 8 }, () => game.inject(game.msg, game.values.missil, 700));
  assert.deepEqual(results, Array(8).fill('missil'));
});

test('T-52 Nunca morto ou com outra arma na mão: o pedido é recusado', async (t) => {
  const game = await forced(t);
  player(game.host, 'b').setWeaponModel('ak47');
  assert.equal(game.inject(game.msg, game.values.missil), 'recusado');
  player(game.host, 'b').setWeaponModel('lottery_gun');
  player(game.host, 'b').setAlive(false);
  assert.equal(game.inject(game.msg, game.values.missil), 'recusado');
});

const vector = { x: 0, y: 0, z: -1 };
const origin = { x: 0, y: 1.6, z: -0.5 };

test('T-52 Nunca o convidado cria míssil ou granada direto com a Loteria na mão', async (t) => {
  const game = await forced(t);
  const attempts = [
    ...['lottery_gun', 'bazooka', 'rpg', undefined].map((weaponId) => (
      { type: MSG.ROCKET_SPAWN, id: 'forjado', weaponId, origin, direction: vector })),
    ...['lottery_gun', 'grenade_launcher', undefined].map((weaponId) => (
      { type: MSG.GRENADE_THROW, id: 'forjado', grenadeType: 'mgl', weaponId, origin, velocity: vector })),
  ];
  for (const attempt of attempts) {
    const label = `${attempt.type} ${attempt.weaponId}`;
    assert.equal(game.inject(attempt, game.values.confete), 'recusado', label);
    assert.equal(game.host.game.world.rockets.has('forjado') || game.host.game.world.grenades.has('forjado'), false, label);
  }
});

for (const [label, block] of [['Só na Faca', (peer) => rules(peer, 'knives_only')],
  ['Banir Arma', (peer) => peer.game._applyChaosEffects([], ['lottery_gun'])]]) {
  test(`T-52 comp. 6: ${label} bloqueia a Loteria`, async (t) => {
    const game = await forced(t);
    assert.equal(game.inject(game.msg, game.values.missil), 'missil');
    block(game.host);
    player(game.host, 'b').setWeaponModel('lottery_gun');
    assert.equal(game.inject(game.msg, game.values.missil), 'recusado');
  });
}
