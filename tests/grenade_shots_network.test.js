// Task 50, comportamentos 12 e 13 e os itens do "Nunca".
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { at, FRAME, range, SPOT } from './grenade_range.js';
import { player, sentOf } from './fake_party_game.js';

// O convidado atira de verdade; a mensagem fica na mão do teste, antes de chegar ao host.
async function guestShot(t) {
  const game = await range(t, { shooterId: 'b' });
  game.spawn('frag');
  game.guest.outbox.length = 0;
  game.fire(undefined, false);
  const msg = game.guest.outbox.splice(0).map((m) => m.msg).find((m) => m.type === MSG.SHOT);
  const arrive = (message = msg) => game.host.game._onEventMessage('b', structuredClone(message));
  return { ...game, msg, arrive };
}

const refused = (game, id = 'u') => {
  const grenade = game.get(game.host, id);
  assert.ok(grenade, 'explodiu');
  assert.deepEqual([grenade.vx, grenade.vy, grenade.vz], [0, 0, 0], 'foi empurrado');
  assert.equal(game.explosions(id).length, 0);
};

test('T-50 comp. 12 e Nunca sem o host: o convidado não mexe no utilitário antes de o host aceitar', async (t) => {
  const game = await guestShot(t);
  for (const peer of game.peers) {
    assert.deepEqual([game.get(peer).vx, game.get(peer).vz], [0, 0], peer.id);
  }
  game.arrive();
  assert.ok(game.speed() > 5, 'o host recusou um tiro válido');
});

for (const [offset, accepted] of [[2.8, true], [3.2, false]]) {
  test(`T-50 comp. 12: o ponto do acerto a ${offset} m do utilitário é ${accepted ? 'aceito' : 'recusado'}`, async (t) => {
    const game = await guestShot(t);
    game.hold(at(offset));
    game.arrive();
    if (accepted) assert.ok(game.speed() > 5);
    else refused(game);
  });
}

test('T-50 comp. 12: o tiro num utilitário que não existe no host é recusado', async (t) => {
  const game = await guestShot(t);
  game.host.game.world.removeGrenade('u');
  game.host.game.world.spawnGrenade({ id: 'other', shooterId: 'c', grenadeType: 'frag', origin: SPOT,
    velocity: { x: 0, y: 0, z: 0 }, fuse: 30 });
  game.arrive();
  assert.equal(game.get(game.host), undefined);
  refused(game, 'other');
});

for (const value of [NaN, Infinity, 'x']) {
  test(`T-50 Nunca não finito: o ponto do acerto com ${value} é recusado`, async (t) => {
    const game = await guestShot(t);
    const hitPoint = { x: value, y: value, z: value };
    game.arrive({ ...game.msg, pellets: game.msg.pellets.map((p) => ({ ...p, hitPoint })) });
    refused(game);
  });
}

// O controle positivo (mensagem finita aceita) prova que a recusa vem do número.
const THROW = { type: MSG.GRENADE_THROW, id: 'thrown', shooterId: 'b', grenadeType: 'frag',
  origin: { x: 1, y: 2, z: 3 }, velocity: { x: 1, y: 2, z: 3 } };
for (const [label, change, accepted] of [['finita', {}, true],
  ['posição NaN', { origin: { x: NaN, y: 2, z: 3 } }, false],
  ['velocidade Infinity', { velocity: { x: 1, y: Infinity, z: 3 } }, false],
  ['velocidade texto', { velocity: { x: 1, y: 2, z: '3' } }, false],
  ['posição ausente', { origin: undefined }, false]]) {
  test(`T-50 Nunca não finito: o lançamento do convidado com ${label} é ${accepted ? 'aceito' : 'recusado'}`, async (t) => {
    const game = await range(t);
    game.host.game._onEventMessage('b', structuredClone({ ...THROW, ...change }));
    assert.equal(game.host.game.world.grenades.size, accepted ? 1 : 0);
    assert.equal(sentOf(game.host, MSG.GRENADE_THROW).length, accepted ? 1 : 0);
  });
}

test('T-50 Nunca sem vida: o tiro do convidado morto no host é recusado', async (t) => {
  const game = await guestShot(t);
  player(game.host, 'b').alive = false;
  game.arrive();
  refused(game);
});

test('T-50 Nunca sem munição: o tiro do convidado que recarrega no host é recusado', async (t) => {
  const game = await guestShot(t);
  const now = game.host.game._gameTimeMs;
  game.host.game._hostLastShotTime.set('b', now - 500);
  game.host.game._hostAmmo.set('b', { weaponId: 'ak47', ammo: 30, reloadUntil: now + 1000 });
  game.arrive();
  refused(game);
});

test('T-50 Nunca fora da cadência: a mensagem repetida empurra uma vez só', async (t) => {
  const game = await guestShot(t);
  game.arrive();
  game.arrive();
  assert.ok(Math.abs(game.speed() - 11.9) < 0.3, `velocidade ${game.speed()}`);
});

for (const [role, shooterId] of [['host', 'a'], ['convidado', 'b']]) {
  test(`T-50 comp. 13: depois do tiro do ${role} as duas telas mostram o mesmo caminho`, async (t) => {
    const game = await range(t, { shooterId });
    game.spawn('frag');
    game.fire(at(0.2));
    // O quadro que falta a quem não atirou.
    const idle = shooterId === 'a' ? game.guest : game.host;
    idle.game.world.stepGrenades(FRAME, () => {}, () => {});
    const path = () => game.peers.map((peer) => { const g = game.get(peer); return [g.x, g.y, g.z, g.vx, g.vy, g.vz]; });
    const same = () => {
      const [host, guest] = path();
      host.forEach((value, i) => assert.ok(Math.abs(value - guest[i]) < 0.35, `${i}: ${value} x ${guest[i]}`));
    };
    assert.ok(path()[1][5] < -5, 'o convidado não viu o empurrão');
    same();
    game.step(30);
    same();
  });
}

// Tudo o que o host manda por causa de um empurrão, menos o próprio tiro.
async function pushMessages(t) {
  const game = await range(t);
  game.spawn('frag');
  game.host.outbox.length = 0;
  game.guest.read = 0;
  game.fire(undefined, false);
  game.step(1);
  const messages = game.host.outbox.map((m) => structuredClone(m.msg)).filter((m) => m.type !== MSG.SHOT);
  assert.ok(messages.length > 0, 'o host não mandou o empurrão');
  game.hold(at(3, 0, 3));
  return { ...game, messages };
}

test('T-50 comp. 13: o host ignora o empurrão que vem de um convidado', async (t) => {
  const game = await pushMessages(t);
  for (const msg of game.messages) game.host.game._onEventMessage('b', structuredClone(msg));
  refused(game);
  assert.deepEqual([game.get(game.host).x, game.get(game.host).z], [3, -3]);
});

test('T-50 Nunca não finito: o empurrão com NaN não entra na tela do convidado', async (t) => {
  const game = await pushMessages(t);
  const spoil = (value) => {
    if (typeof value === 'number') return NaN;
    if (Array.isArray(value)) return value.map(spoil);
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, spoil(inner)]));
  };
  for (const msg of game.messages) game.guest.game._onEventMessage('a', spoil(msg));
  const g = game.get(game.guest);
  for (const value of [g.x, g.y, g.z, g.vx, g.vy, g.vz]) assert.ok(Number.isFinite(value), String(value));
});

test('T-50 Nunca duas vezes: o tiro no quadro em que o pavio acaba faz agir uma vez', async (t) => {
  const game = await range(t, { weaponId: 'sniper' });
  game.spawn('frag');
  game.get(game.host).fuse = FRAME / 2;
  game.fire();
  game.step(20);
  assert.equal(game.explosions().length, 1);
});

test('T-50 Nunca duas vezes: 8 bagos e um segundo tiro fazem agir uma vez', async (t) => {
  const game = await range(t, { weaponId: 'shotgun' });
  game.spawn('frag');
  game.fire();
  game.step(80);
  game.fire();
  assert.equal(game.explosions().length, 1);
});
