// Task 50, comportamentos 7 a 11: projéteis, explosões, vento, puxão e armas sem efeito.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS } from '../src/config.js';
import { MSG } from '../src/network/protocol.js';
import { at, FRAME, range, SPOT } from './grenade_range.js';
import { player, sentOf } from './fake_party_game.js';

// O projétil sai 0,18 m à direita e 0,13 m abaixo dos olhos.
const MUZZLE_AIM = at(-0.18, 0.13);

function launch(game) {
  game.fire(MUZZLE_AIM);
  game.step(40, () => {
    const grenade = game.get(game.host);
    if (grenade && Math.hypot(grenade.vx, grenade.vz) < 1) game.hold(SPOT);
  });
}

// Estoura o projétil de uma arma num ponto, pelo caminho do host.
function burst(game, weaponId, point) {
  const cfg = WEAPONS[weaponId];
  const rocket = game.host.game.world.spawnRocket({ id: 'r', shooterId: 'a', ownerDeaths: 0, weaponId,
    origin: { ...point, x: point.x - 0.5 }, direction: { x: 1, y: 0, z: 0 }, speed: cfg.projectileSpeed,
    splashRadius: cfg.splashRadius, damage: cfg.damage });
  game.host.game._hostDetonateRocket(rocket, point);
}

for (const weaponId of ['bazooka', 'rpg']) {
  test(`T-50 comp. 7: o projétil de ${weaponId} acerta o utilitário e explode ali`, async (t) => {
    const game = await range(t, { weaponId });
    game.spawn('frag');
    launch(game);
    assert.equal(game.explosions().length, 1);
    const [rocket] = sentOf(game.host, MSG.ROCKET_EXPLODE);
    assert.ok(Math.hypot(rocket.point.x - SPOT.x, rocket.point.y - SPOT.y, rocket.point.z - SPOT.z) < 0.6,
      JSON.stringify(rocket.point));
  });
}

test('T-50 comp. 7: a faca (38 de dano) empurra o utilitário e não explode', async (t) => {
  const game = await range(t, { weaponId: 'throwing_knives' });
  game.spawn('frag');
  launch(game);
  assert.equal(game.explosions().length, 0);
  assert.ok(game.get(game.host).vz < -6, `vz ${game.get(game.host).vz}`);
  assert.equal(game.host.game.world.rockets.size, 0, 'a faca seguiu');
});

test('T-50 comp. 7: a Pistola de Plasma (41) explode o utilitário', async (t) => {
  const game = await range(t, { weaponId: 'plasma_pistol' });
  game.spawn('frag');
  game.fire();
  assert.equal(game.explosions().length, 1);
});

for (const weaponId of ['bazooka', 'rpg', 'heavy_mortar', 'mortar_pistol']) {
  test(`T-50 comp. 8: a explosão de ${weaponId} a 1,5 m explode o utilitário`, async (t) => {
    const game = await range(t);
    game.spawn('frag');
    burst(game, weaponId, at(-1.5));
    game.step(3);
    assert.equal(game.explosions().length, 1);
  });
}

// A granada de origem estoura pelo pavio, à esquerda do alvo.
function detonate(game, type, distance) {
  game.spawn(type, at(-distance), { id: 'src', owner: 'a', frames: 0, fuse: FRAME / 2 });
  game.step(1, () => game.hold(SPOT));
  game.step(70);
}

for (const [type, distance] of [['frag', 3.5], ['mgl', 1.5], ['recursion', 1]]) {
  test(`T-50 comp. 8: a explosão de ${type} a ${distance} m faz o outro utilitário agir uma vez`, async (t) => {
    const game = await range(t);
    game.spawn('frag');
    detonate(game, type, distance);
    assert.equal(game.explosions().length, 1);
    for (const peer of game.peers) assert.equal(game.get(peer), undefined);
  });
}

test('T-50 comp. 8: a 4,5 m da Granada o dano fica abaixo de 40 e empurra para longe, sem explodir', async (t) => {
  const game = await range(t);
  game.spawn('frag');
  game.spawn('frag', at(-4.5), { id: 'src', frames: 0, fuse: FRAME / 2 });
  game.step(1);
  assert.equal(game.explosions('src').length, 1);
  assert.equal(game.explosions().length, 0);
  for (const peer of game.peers) assert.ok(game.get(peer).vx > 1, `${peer.id} vx ${game.get(peer).vx}`);
});

test('T-50 comp. 8: a parede entre a explosão e o utilitário o protege', async (t) => {
  const game = await range(t);
  game.spawn('frag');
  for (const peer of game.peers) {
    peer.game.world.colliders.push({ minX: -1, maxX: -0.8, minY: 0, maxY: 4, minZ: -8, maxZ: -4 });
  }
  detonate(game, 'frag', 2);
  assert.equal(game.explosions('src').length, 1);
  assert.equal(game.explosions().length, 0);
  assert.equal(game.get(game.host).vx, 0);
});

test('T-50 comp. 8 e Nunca duas vezes: a reação em cadeia faz cada utilitário agir uma vez', async (t) => {
  const game = await range(t);
  game.spawn('frag', SPOT, { id: 'one' });
  game.spawn('frag', at(2), { id: 'two' });
  game.spawn('frag', at(4), { id: 'three' });
  game.spawn('frag', at(-2), { id: 'src', frames: 0, fuse: FRAME / 2 });
  game.step(30);
  assert.deepEqual(['src', 'one', 'two', 'three'].map((id) => game.explosions(id).length), [1, 1, 1, 1]);
});

test('T-50 comp. 9: o Lançador de Vento empurra o utilitário com a força que empurra o jogador', async (t) => {
  const game = await range(t);
  game.spawn('frag', at(4));
  game.stand('c', SPOT.x - 4, SPOT.z, SPOT.y - 0.9);
  burst(game, 'wind_launcher', SPOT);
  game.step(1);
  const [{ impulses }] = sentOf(game.host, MSG.ROCKET_EXPLODE);
  const strength = Math.abs(impulses.find((i) => i.playerId === 'c').x);
  assert.equal(game.explosions().length, 0);
  for (const peer of game.peers) {
    const { vx } = game.get(peer);
    assert.ok(Math.abs(vx - strength) < 0.15 * strength, `${peer.id} vx ${vx}, jogador ${strength}`);
  }
});

test('T-50 comp. 4: o teto de 26 m/s vale também para o empurrão do vento', async (t) => {
  const game = await range(t);
  game.spawn('frag', at(0.5));
  burst(game, 'wind_launcher', SPOT);
  const { vx, vy, vz } = game.get(game.host);
  const speed = Math.hypot(vx, vy, vz);
  assert.ok(speed > 24 && speed <= 26.01, `velocidade ${speed}`);
});

test('T-50 comp. 9: a granada de Impulso empurra com a força dos jogadores, sem somar dois empurrões', async (t) => {
  const game = await range(t);
  game.spawn('frag', at(3));
  game.stand('c', SPOT.x - 3, SPOT.z, SPOT.y - 0.9);
  game.spawn('impulse', SPOT, { id: 'src', frames: 0, fuse: FRAME / 2 });
  game.step(1);
  const [{ impulses }] = game.explosions('src');
  const strength = Math.abs(impulses.find((i) => i.playerId === 'c').x);
  assert.equal(game.explosions().length, 0);
  for (const peer of game.peers) {
    const { vx } = game.get(peer);
    assert.ok(Math.abs(vx - strength) < 0.15 * strength, `${peer.id} vx ${vx}, jogador ${strength}`);
  }
});

test('T-50 comp. 10: o Lançador de Gravidade puxa o utilitário para o centro, sem estourar', async (t) => {
  const game = await range(t);
  game.spawn('frag', at(4));
  burst(game, 'gravity_launcher', SPOT);
  game.step(6);
  assert.equal(game.explosions().length, 0);
  for (const peer of game.peers) assert.ok(game.get(peer).vx < -1, `${peer.id} vx ${game.get(peer).vx}`);
});

const still = (game) => {
  assert.equal(game.explosions().length, 0);
  for (const peer of game.peers) {
    const grenade = game.get(peer);
    assert.deepEqual([grenade.x, grenade.z, grenade.vx, grenade.vz], [SPOT.x, SPOT.z, 0, 0], peer.id);
  }
};

test('T-50 decisão: a explosão da Gravitacional não mexe com o utilitário', async (t) => {
  const game = await range(t);
  game.spawn('frag');
  game.spawn('vortex', at(-2), { id: 'src', owner: 'a', frames: 0, fuse: FRAME / 2 });
  game.step(3);
  assert.equal(game.explosions('src').length, 1);
  still(game);
});

for (const weaponId of ['glue_launcher', 'blink_launcher']) {
  test(`T-50 comp. 11: o impacto de ${weaponId} não mexe com o utilitário`, async (t) => {
    const game = await range(t);
    game.spawn('frag');
    burst(game, weaponId, at(-1));
    game.step(3);
    still(game);
  });
}

for (const weaponId of ['espresso_pistol', 'cloak_device']) {
  test(`T-50 comp. 11: o disparo de ${weaponId} não mexe com o utilitário`, async (t) => {
    const game = await range(t, { weaponId });
    game.spawn('frag');
    assert.equal(player(game.host, 'a').weaponId, weaponId);
    game.fire(MUZZLE_AIM);
    game.step(30);
    still(game);
  });
}
