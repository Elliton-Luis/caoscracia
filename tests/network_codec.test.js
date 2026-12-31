// Task 74, itens 8, 11 e 14: formato binário das posições e dado forjado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decodePacket, encodeFlights, encodePlayers, PACKET } from '../src/network/state_codec.js';
import { random } from './network_room.js';

const msg = (extra = {}) => ({ type: 'state', seq: 7, t: 123456, x: -30.25, y: 4.5, z: 29.99, vx: -8, vy: 3.5, vz: 0,
  yaw: -3.1, pitch: -1.5, crouching: false, umbrellaOpen: false, aiming: false, charging: false, beaming: false, ...extra });
const one = (extra) => decodePacket(encodePlayers([{ index: 0, msg: msg(extra) }]));
const near = (a, b, limit, name) => assert.ok(Math.abs(a - b) <= limit, `${name}: ${a} e ${b}`);
const full = () => encodePlayers([{ index: 1, msg: msg({ warpId: 'warp-123456-12', ruleVoteId: 9, aiming: true,
  hurricaneTime: 41.23456 }) }, { index: 2, msg: msg() }]);

test('posição, direção, sinais, sequência e hora atravessam o formato binário', () => {
  for (const flags of [{}, { crouching: true, aiming: true }, { umbrellaOpen: true, charging: true, beaming: true }]) {
    const [{ msg: out }] = one(flags).records;
    const sent = msg(flags);
    for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz']) near(out[key], sent[key], 0.02, key);
    near(out.yaw, sent.yaw, 0.001, 'yaw');
    near(out.pitch, sent.pitch, 0.001, 'pitch');
    for (const key of ['crouching', 'umbrellaOpen', 'aiming', 'charging', 'beaming']) assert.equal(out[key], sent[key], key);
    assert.deepEqual([out.seq, out.t], [7, 123456]);
  }
  for (const seq of [0, 65535]) assert.equal(one({ seq }).records[0].msg.seq, seq);
  near(Math.sin(one({ yaw: 9.5 }).records[0].msg.yaw), Math.sin(9.5), 0.001, 'yaw acima de uma volta');
});

test('cada jogador ocupa até 40 bytes, também com warp e votação', () => {
  for (const extra of [{}, { warpId: 'warp-999999999-99999', ruleVoteId: 65535 }]) {
    const records = [0, 1, 2, 3].map((index) => ({ index, msg: msg(extra) }));
    const bytes = encodePlayers(records).byteLength;
    assert.ok(bytes <= 4 * 40 + 8, `${bytes} bytes para 4 jogadores`);
    assert.equal(decodePacket(encodePlayers(records)).records.length, 4);
  }
});

test('campos do mundo só saem quando existem, com os números arredondados', () => {
  const plain = one().records[0].msg;
  for (const key of ['warpId', 'ruleVoteId', 'hurricaneTime', 'hunterPose', 'companyPose']) {
    assert.ok(!(key in plain), key);
  }
  const hunterPose = { x: 1.123456, z: -2.5, state: 'chase' };
  const out = one({ warpId: 'warp-1-2', ruleVoteId: 3, hurricaneTime: 41.23456, hunterPose,
    companyPose: { hp: 10 } }).records[0].msg;
  assert.equal(out.warpId, 'warp-1-2');
  assert.equal(out.ruleVoteId, 3);
  assert.equal(out.hurricaneTime, 41.23);
  assert.deepEqual(out.hunterPose, { x: 1.12, z: -2.5, state: 'chase' });
  assert.deepEqual(out.companyPose, { hp: 10 });
  assert.equal(one({ warpId: 'outro-formato' }).records[0].msg.warpId, 'outro-formato');
});

test('o voo do bumerangue atravessa o formato binário', () => {
  const flight = { id: 'arm:b', step: 65535, position: { x: 1.5, y: 2, z: -20 }, direction: { x: 0, y: 0, z: -1 },
    speed: 34.5, returning: true };
  const packet = decodePacket(encodeFlights([flight]));
  assert.equal(packet.type, PACKET.FLIGHTS);
  const [out] = packet.records;
  assert.deepEqual([out.id, out.step, out.returning], ['arm:b', 65535, true]);
  near(out.position.z, -20, 0.02, 'z');
  near(out.direction.z, -1, 0.001, 'direção');
  near(out.speed, 34.5, 0.02, 'velocidade');
});

test('forjado: pacote curto, longo, de outra versão ou de outro tipo sai sem erro', () => {
  const good = new Uint8Array(full());
  assert.ok(decodePacket(good.buffer));
  for (let size = 0; size < good.length; size++) assert.equal(decodePacket(good.slice(0, size).buffer), null, `${size}`);
  assert.equal(decodePacket(new Uint8Array([...good, 0]).buffer), null, 'byte a mais');
  const changed = (at, value) => { const copy = good.slice(); copy[at] = value; return decodePacket(copy.buffer); };
  assert.equal(changed(0, 2), null, 'versão');
  assert.equal(changed(1, 9), null, 'tipo');
  assert.equal(changed(2, 33), null, 'contagem acima do limite');
  assert.equal(changed(2, 3), null, 'contagem maior que o conteúdo');
  for (const data of [null, undefined, 'texto', 7, {}, [1, 1, 0], JSON.stringify(msg())]) {
    assert.equal(decodePacket(data), null, String(data));
  }
});

test('forjado: extra com texto torto ou tamanho falso sai sem erro', () => {
  const good = new Uint8Array(encodePlayers([{ index: 0, msg: msg({ hurricaneTime: 5 }) }]));
  const start = good.indexOf('{'.charCodeAt(0), good.length - 25);
  const broken = good.slice();
  broken[start] = '['.charCodeAt(0);
  assert.equal(decodePacket(broken.buffer), null);
  const huge = good.slice();
  huge.set([0xff, 0xff], start - 2);
  assert.equal(decodePacket(huge.buffer), null);
});

test('forjado: 20000 pacotes aleatórios e trocados não quebram e só dão número finito', () => {
  const rand = random(74);
  const good = new Uint8Array(full());
  for (let i = 0; i < 20000; i++) {
    let data = good.slice();
    if (i % 2) data = Uint8Array.from({ length: Math.floor(rand() * 90) }, () => Math.floor(rand() * 256));
    if (i % 4 === 1 && data.length > 3) data.set([1, 1, 1 + Math.floor(rand() * 2)]);
    if (!(i % 2)) for (let k = 0; k < 3; k++) data[Math.floor(rand() * data.length)] = Math.floor(rand() * 256);
    const packet = decodePacket(data.buffer);
    if (!packet || packet.type !== PACKET.PLAYERS) continue;
    for (const { msg: out } of packet.records) {
      for (const key of ['seq', 't', 'x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'pitch']) {
        assert.ok(Number.isFinite(out[key]), `${i} ${key}`);
      }
    }
  }
});
