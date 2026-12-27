// Task 50, comportamentos 1, 2 e 6: o tiro direto no utilitário.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { WEAPONS } from '../src/config.js';
import { MSG } from '../src/network/protocol.js';
import { at, FRAME, range, SPOT } from './grenade_range.js';
import { player, sentOf } from './fake_party_game.js';

const ROLES = [['host', 'a'], ['convidado', 'b']];
const near = (actual, expected, tolerance, label = '') =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label} ${actual}, esperado ${expected} ± ${tolerance}`);
const untouched = (game, id = 'u') => {
  for (const peer of game.peers) {
    const grenade = game.get(peer, id);
    assert.ok(grenade, `${peer.id}: o utilitário sumiu`);
    assert.deepEqual([Math.abs(grenade.vx), Math.abs(grenade.vz)], [0, 0], `${peer.id}: foi empurrado`);
  }
};

for (const [role, shooterId] of ROLES) {
  test(`T-50 comp. 1: o tiro do ${role} acerta a 0,24 m do centro, solta faíscas e para no utilitário`, async (t) => {
    const game = await range(t, { shooterId });
    game.stand('c', 0, -10);
    game.spawn('frag');
    game.sparks[shooterId].length = 0;
    game.fire(at(0.24));
    assert.ok(game.speed() > 5, 'não empurrou');
    assert.equal(player(game.host, 'c').health, 100, 'o tiro atravessou');
    assert.ok(game.sparks[shooterId].some((p) => Math.hypot(p.x - SPOT.x, p.y - SPOT.y, p.z - SPOT.z) < 0.5), 'sem faísca');
  });

  test(`T-50 comp. 1: o tiro do ${role} a 0,32 m do centro não acerta`, async (t) => {
    const game = await range(t, { shooterId });
    game.spawn('frag');
    game.fire(at(0.32));
    untouched(game);
  });

  test(`T-50 comp. 6: com 0,2 s de voo o tiro do ${role} atravessa e acerta quem está atrás`, async (t) => {
    const game = await range(t, { shooterId });
    game.stand('c', 0, -10);
    game.spawn('frag', SPOT, { frames: 13 });
    game.fire();
    untouched(game);
    assert.ok(player(game.host, 'c').health < 100, 'o tiro parou');
  });

  test(`T-50 comp. 6: com 0,3 s de voo o tiro do ${role} acerta o utilitário`, async (t) => {
    const game = await range(t, { shooterId });
    game.spawn('frag', SPOT, { frames: 19 });
    game.fire();
    assert.ok(game.speed() > 5);
  });
}

test('T-50 comp. 1: a parede na frente protege o utilitário', async (t) => {
  const game = await range(t);
  game.spawn('frag');
  const wall = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 0.2));
  wall.position.set(0, 2, -3);
  wall.updateMatrixWorld(true);
  game.host.game.world.solidMeshes.push(wall);
  game.fire();
  untouched(game);
});

// Cada utilitário age com o efeito normal quando leva um tiro de 41 (Sniper).
const messageAt = (msg, y) => {
  near(msg.point.x, SPOT.x, 0.1, 'x');
  near(msg.point.z, SPOT.z, 0.1, 'z');
  near(msg.point.y, y, 0.1, 'y');
};
const hurt = (game) => assert.ok(player(game.host, 'c').health < 100, 'sem dano');
const UTILITIES = [
  ['frag', 1.6, {}, hurt],
  ['mgl', 1.6, { weaponId: 'grenade_launcher', directImpactDamage: 40 }, hurt],
  ['flash', 1.6, {}, (game) => assert.ok(game.host.game._flashBlind > 0, 'não cegou')],
  ['smoke', 0.05, {}, (game) => assert.equal(game.host.game._smokeClouds.size, 1)],
  ['molotov', 0.05, {}, (game) => assert.equal(game.host.game._firePatches.size, 1)],
  ['impulse', 1.6, {}, (game, msg) => assert.ok(msg.impulses.some((i) => i.playerId === 'c'))],
  ['heal', 1.6, {}, (game) => assert.equal(player(game.host, 'c').health, 95), 50],
  ['vortex', 1.6, {}, (game) => assert.equal(player(game.host, 'c').health, 80)],
];

for (const [type, height, extra, effect, health = 100] of UTILITIES) {
  test(`T-50 comp. 2: o tiro de 41 faz o utilitário ${type} agir na hora, uma vez, onde está`, async (t) => {
    const game = await range(t, { weaponId: 'sniper' });
    game.stand('c', 1.5, -6);
    game.spawn(type, SPOT, extra);
    Object.assign(player(game.host, 'c'), { health, healthRegenTimer: 10 });
    game.fire();
    const [msg, ...rest] = game.explosions();
    assert.ok(msg, 'não agiu');
    assert.equal(rest.length, 0);
    assert.equal(msg.grenadeType, type);
    messageAt(msg, height);
    effect(game, msg);
    for (const peer of game.peers) assert.equal(game.get(peer), undefined);
  });
}

for (const [label, extra] of [['Recursão', {}],
  ['granada do lançador de Recursão', { weaponId: 'recursion_launcher', directImpactDamage: 34 }]]) {
  test(`T-50 comp. 2: o tiro de 41 começa as 3 ondas da ${label}`, async (t) => {
    const game = await range(t, { weaponId: 'sniper' });
    game.spawn('recursion', SPOT, extra);
    game.fire();
    for (const peer of game.peers) assert.equal(game.get(peer), undefined, `${peer.id}: a Recursão continua na tela`);
    game.step(70);
    for (const peer of game.peers) assert.equal(game.get(peer), undefined, `${peer.id}: a Recursão voltou`);
    assert.deepEqual(game.explosions().map((m) => m.stage),
      ['large', 'medium', 'medium', 'small', 'small', 'small']);
  });
}

// 40 é o limite; o dano base do AK-47 é trocado só durante o teste.
for (const [damage, explodes] of [[39, false], [40, true]]) {
  test(`T-50 comps. 2 e 3: um tiro de ${damage} ${explodes ? 'explode' : 'só empurra'}`, async (t) => {
    const original = WEAPONS.ak47.damage;
    t.after(() => { WEAPONS.ak47.damage = original; });
    const game = await range(t);
    WEAPONS.ak47.damage = damage;
    game.spawn('frag');
    game.fire();
    assert.equal(game.explosions().length, explodes ? 1 : 0);
  });
}

for (const [pellets, explodes] of [[1, false], [2, true]]) {
  test(`T-50 comp. 2: a 12 com ${pellets} bago(s) no utilitário ${explodes ? 'explode' : 'só empurra'}`, async (t) => {
    const original = WEAPONS.shotgun.pellets;
    t.after(() => { WEAPONS.shotgun.pellets = original; });
    const game = await range(t, { weaponId: 'shotgun' });
    WEAPONS.shotgun.pellets = pellets;
    game.spawn('frag');
    game.fire();
    assert.equal(game.explosions().length, explodes ? 1 : 0);
    if (!explodes) near(game.speed(), 9.1, 0.4, 'velocidade');
  });
}

test('T-50 comp. 2: o dano não cai com a distância (Sniper a 40 m explode)', async (t) => {
  const game = await range(t, { weaponId: 'sniper' });
  const far = { x: 0, y: 1.6, z: -29 };
  game.spawn('frag', far);
  game.stand('a', 0, 11);
  game.aim(far);
  game.render();
  game.host.game.input.getMoveInput = () => ({ moveX: 0, moveZ: 0, jump: false, sprint: false, crouch: false, fire: true });
  game.host.game._fixedUpdate(FRAME);
  assert.equal(game.explosions().length, 1);
});
