// Task 63, comportamento 4 e "Nunca dado malformado": quicadas do convidado, forjadas antes de chegar ao host.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { peerWall, pulse, seconds, speed } from './chaos_laser_range.js';
import { assertUntouched, banked, fire, LEFT, RIGHT } from './chaos_laser_bounce_range.js';

const point = (x, y, z) => ({ x, y, z });
const TARGET = point(0.23, 1.2, -7.82);

function forge(game, bouncePoints, extra = {}) {
  const [host] = game.peers;
  const receive = host.game._onEventMessage.bind(host.game);
  host.game._onEventMessage = (peerId, msg) => {
    if (msg.type !== MSG.SHOT) return receive(peerId, msg);
    const copy = structuredClone(msg);
    Object.assign(copy.pellets[0], { bouncePoints, hitPoint: TARGET, hitPlayerId: 'a', hitZone: 'body',
      hitNormal: null, distance: 12.8, ...extra });
    return receive(peerId, copy);
  };
  return () => { host.game._onEventMessage = receive; };
}

const GOOD = [point(5, 1.4, -4)];
const block = (z) => ({ x: [2.2, 2.8], z: [z - 0.4, z + 0.4] });
const FORGED = [
  ['controle, a quicada certa', { walls: [RIGHT], points: GOOD, accepted: true }],
  ['no ar, sem parede nenhuma', { walls: [], points: GOOD }],
  ['com ângulo impossível', { walls: [RIGHT], points: [point(5, 1.4, -1)] }],
  ['com parede no 1º trecho, só no host', { walls: [RIGHT], points: GOOD, hidden: block(-2) }],
  ['com parede no 2º trecho, só no host', { walls: [RIGHT], points: GOOD, hidden: block(-6) }],
];
for (const [name, { walls, points, hidden, accepted }] of FORGED) {
  test(`T-63 comp. 4: quicada forjada ${name}`, async (t) => {
    const game = await banked(t, 'b', { walls });
    if (hidden) peerWall(game.peers[0], hidden);
    forge(game, points);
    const body = fire(game);
    if (accepted) return assert.ok(body.vx < -45, `controle: ${body.vx}`);
    game.frames(seconds(0.3));
    assertUntouched(game);
  });
}

for (const [count, image, accepted] of [[3, 30, true], [4, 40, false]]) {
  test(`T-63 comp. 4: o host ${accepted ? 'aceita' : 'recusa'} ${count} quicadas declaradas`, async (t) => {
    const game = await banked(t, 'b', { walls: [RIGHT, LEFT], rival: -24, image });
    const points = Array.from({ length: count }, (_, i) =>
      point(i % 2 ? -5 : 5, 1.6 - 0.4 * (10 * i + 5) / (10 * count), -24 * (10 * i + 5) / (10 * count)));
    forge(game, points, { hitPoint: point(0, 1.2, -23.7), distance: Math.hypot(10 * count, 24) });
    const body = fire(game);
    if (accepted) return assert.ok(speed(body) > 45, `controle: ${speed(body)}`);
    assertUntouched(game, -24);
  });
}

const BAD = [['texto', 'x'], ['nulo dentro', [null]], ['ponto vazio', [{}]], ['NaN', [point(NaN, NaN, NaN)]],
  ['infinito', [point(Infinity, 0, -Infinity)]], ['mil pontos', Array.from({ length: 1000 }, () => GOOD[0])]];
const BROKEN = [...BAD.map(([name, value]) => [name, value, {}]), ['chumbo sem ponto', GOOD, { hitPoint: null }]];
for (const [name, points, extra] of BROKEN) {
  test(`T-63 Nunca: quicada malformada (${name}) não derruba o host`, async (t) => {
    const game = await banked(t, 'b');
    const restore = forge(game, points, extra);
    assert.doesNotThrow(() => fire(game));
    restore();
    game.frames(seconds(2));
    game.put('a', 0, -8);
    game.heal();
    game.aim(10, 1.2, -8);
    assert.ok(fire(game).vx < -45, 'controle: o host parou de atender');
  });
}

for (const [name, pellets] of [['lista nula', null], ['lista vazia', []], ['item nulo', [null]], ['texto', 'x']]) {
  test(`T-63 Nunca: tiro do raio com chumbos malformados (${name}) não derruba o host`, async (t) => {
    const game = await banked(t, 'b');
    const [host] = game.peers;
    assert.doesNotThrow(() => host.game._onEventMessage('b',
      { type: MSG.SHOT, shooterId: 'b', weaponId: 'chaos_laser', origin: point(0, 1.6, 0), pellets }));
    game.frames(seconds(0.3));
    pulse(game);
  });
}
