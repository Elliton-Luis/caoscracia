// Task 74, itens 1, 3, 8, 9, 10, 11, 15 e 16: jogos reais no host e nos convidados, com a PeerNetwork real.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PeerNetwork } from '../src/network/peer.js';
import { decodePacket } from '../src/network/state_codec.js';
import { connection, network, zigzag } from './network_room.js';

const sentBy = (room, key, since) => room.sim.channels.get(key).packets.filter((p) => p.at > since)
  .map((p) => decodePacket(p.data.slice(0))).filter((p) => p.type === 1);
const since = (room, ms, each) => { const from = room.sim.time; room.run(ms, each); return from; };

test('a sala só fica pronta com os dois canais, e o de posições não retransmite', () => {
  const channels = [];
  const sim = { channels: new Map(), time: 0, post() {} };
  const net = new PeerNetwork();
  const ready = [];
  Object.assign(net, { isHost: true, localPeerId: 'a', onPeerConnected: (id) => ready.push(id) });
  const state = connection(sim, 'a', 'b', 'state');
  const events = connection(sim, 'a', 'b', 'events');
  const create = state.peerConnection.createDataChannel;
  state.peerConnection.createDataChannel = (...args) => { channels.push(create(...args)); return channels.at(-1); };
  for (const conn of [state, events]) net._registerConnection(conn);
  for (const conn of [events, state]) { conn.open = true; conn.emit('open'); }
  assert.equal(channels.length, 1);
  const { options } = channels[0];
  assert.deepEqual([options.negotiated, options.ordered, options.maxRetransmits], [true, false, 0]);
  assert.ok(Number.isInteger(options.id));
  assert.deepEqual(ready, [], 'o canal de posições ainda não abriu');
  channels[0].readyState = 'open';
  channels[0].onopen();
  channels[0].onopen();
  assert.deepEqual(ready, ['b']);
});

test('quem anda envia 20 vezes por segundo; o parado envia 4', async (t) => {
  const room = await network(t);
  Object.assign(room.tracks, { a: zigzag(-5), b: zigzag(5) });
  room.run(500);
  let from = since(room, 5000);
  for (const key of ['ab', 'ba']) {
    const count = sentBy(room, key, from).length;
    assert.ok(count >= 95 && count <= 105, `andando, ${key}: ${count} em 5 s`);
  }
  Object.assign(room.tracks, { a: () => ({ x: 1, vx: 0 }), b: () => ({ x: 2, vx: 0 }) });
  room.run(500);
  from = since(room, 5000);
  for (const key of ['ab', 'ba']) {
    const count = sentBy(room, key, from).length;
    assert.ok(count >= 18 && count <= 22, `parado, ${key}: ${count} em 5 s`);
  }
});

test('mudança de mira, carga, raio, agachamento, sombrinha ou warp sai na hora', async (t) => {
  const room = await network(t);
  const flags = { x: 1, vx: 0 };
  room.tracks.b = () => ({ ...flags });
  room.run(1000);
  for (const key of ['aiming', 'charging', 'beaming', 'crouching', 'umbrellaOpen', 'warpId']) {
    const count = room.sim.channels.get('ba').packets.length;
    for (let i = 0; i < 60 && room.sim.channels.get('ba').packets.length === count; i++) room.step();
    room.run(20);
    const local = room.peers.b.game.localPlayer;
    if (key === 'warpId') local.warpId = 'warp-1-1';
    else flags[key] = true;
    // Bem antes do envio de quem está parado (250 ms).
    const from = since(room, 50);
    const [packet] = sentBy(room, 'ba', from);
    assert.ok(packet, `${key}: não saiu no quadro`);
    assert.equal(packet.records[0].msg[key], key === 'warpId' ? 'warp-1-1' : true, key);
    local.warpId = undefined;
    flags[key] = false;
    room.run(300);
  }
});

test('o host junta todos numa mensagem por convidado, sem devolver a dele', async (t) => {
  const room = await network(t, { guests: ['b', 'c', 'd'] });
  Object.assign(room.tracks, { a: zigzag(-5), b: zigzag(0), c: zigzag(5), d: zigzag(10) });
  room.run(1000);
  const from = since(room, 3000);
  for (const id of ['b', 'c', 'd']) {
    const packets = sentBy(room, `a${id}`, from);
    assert.ok(packets.length >= 55 && packets.length <= 63, `${id}: ${packets.length} mensagens em 3 s`);
    const names = room.peers[id].game.net.connections.get('a').link.ids;
    const seen = new Set();
    for (const packet of packets) {
      for (const { index } of packet.records) seen.add(index === 0 ? 'a' : names.get(index));
      const indexes = packet.records.map((r) => r.index);
      assert.equal(new Set(indexes).size, indexes.length, 'um jogador por mensagem');
    }
    assert.deepEqual([...seen].sort(), ['a', 'b', 'c', 'd'].filter((other) => other !== id));
    for (const other of seen) {
      const z = room.tracks[other](room.sim.time).z;
      assert.equal(Math.round(room.seen(id, other).z), z, `${id} vê ${other}`);
    }
  }
});

test('relógios diferentes e a volta da sequência ao zero não param o rival', async (t) => {
  const room = await network(t, { guests: ['b', 'c'] });
  Object.assign(room.tracks, { a: zigzag(-5), b: zigzag(0), c: zigzag(5) });
  room.run(1000);
  for (const id of Object.keys(room.nets)) for (const entry of room.nets[id].connections.values()) entry.link.seq = 65500;
  room.run(5000);
  for (const [viewer, other] of [['a', 'b'], ['b', 'a'], ['c', 'b'], ['b', 'c']]) {
    const xs = new Set();
    let far = 0;
    room.run(1000, () => {
      const drawn = room.seen(viewer, other).x;
      xs.add(drawn.toFixed(2));
      far = Math.max(far, Math.abs(drawn - room.tracks[other](room.sim.time - 150).x));
    });
    assert.ok(xs.size > 45, `${viewer} vê ${other} parado`);
    assert.ok(far < 1.5, `${viewer} vê ${other} a ${far.toFixed(2)} m`);
  }
});

test('hurricaneTime e ruleVoteId só saem quando existem', async (t) => {
  const room = await network(t);
  Object.assign(room.tracks, { a: zigzag(-5) });
  let from = since(room, 500);
  for (const { records: [{ msg }] } of sentBy(room, 'ab', from)) {
    for (const key of ['hurricaneTime', 'hunterPose', 'companyPose', 'warpId']) assert.ok(!(key in msg), key);
    assert.equal(msg.ruleVoteId, room.peers.a.game._ruleVoteState?.id);
  }
  room.peers.a.game.world.hurricane = { travelTime: 12.3456, moveToTime() {}, update() {}, step() {} };
  from = since(room, 500);
  const times = sentBy(room, 'ab', from).map((p) => p.records[0].msg.hurricaneTime);
  assert.ok(times.length > 5 && times.every((time) => time === 12.35), String(times.slice(0, 3)));
});

test('a perda aparece no ping acima de 3% e some sem perda', async (t) => {
  const texts = (room, from) => room.peers.b.ui.slice(from).filter(([m]) => m === 'setNetworkStatus').map(([, s]) => s);
  const room = await network(t);
  Object.assign(room.tracks, { a: zigzag(-5), b: zigzag(5) });
  room.run(8000);
  const clean = texts(room, 0).filter((s) => / ms/.test(s));
  assert.ok(clean.length >= 2 && clean.every((s) => !s.includes('perda')), clean.join(' | '));
  room.sim.loss = 0.15;
  room.run(10000);
  const last = texts(room, 0).filter((s) => / ms/.test(s)).at(-1);
  assert.match(last, /^Conectado ao host · \d+ ms · perda \d+%$/);
  const percent = Number(last.match(/(\d+)%/)[1]);
  assert.ok(percent >= 7 && percent <= 25, last);
});

test('o host ainda mata quem cai no vazio', async (t) => {
  const room = await network(t);
  room.run(200);
  room.tracks.b = () => ({ y: -40, vy: -20 });
  room.run(600);
  assert.equal(room.seen('a', 'b').alive, false);
});
