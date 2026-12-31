// Task 74, itens 2, 3, 9 e 14: um lado do canal de posições, sem jogo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { StateLink } from '../src/network/state_link.js';
import { encodePlayers } from '../src/network/state_codec.js';

const msg = (id, x = 0) => ({ type: 'state', id, x, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0 });

function pair() {
  const clock = { now: 1000 };
  const channel = () => ({ readyState: 'open', bufferedAmount: 0, out: [], send(data) { this.out.push(data.slice(0)); } });
  const side = (isHost, remoteId) => {
    const end = { channel: channel(), got: [], events: [] };
    end.link = new StateLink({ channel: end.channel, isHost, remoteId, now: () => clock.now,
      sendEvent: (m) => end.events.push(m), onState: (m) => end.got.push(m), onFlight: () => {} });
    return end;
  };
  return { clock, host: side(true, 'b'), guest: side(false, 'a') };
}

// Envia uma posição própria do convidado e devolve o pacote.
function send(game, x) {
  game.clock.now += 50;
  game.guest.link.queue(msg('b', x), true);
  game.guest.link.flush();
  return game.guest.channel.out.at(-1);
}
const xs = (end) => end.got.map((m) => Math.round(m.x));

test('a volta do número de sequência ao zero não trava ninguém', () => {
  const game = pair();
  game.guest.link.seq = 65530;
  for (let x = 1; x <= 12; x++) game.host.link.receive(send(game, x));
  assert.deepEqual(xs(game.host), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.equal(game.host.link.lossPercent(), 0, 'a volta ao zero não conta como perda');
});

test('posição antiga ou repetida sai sem efeito, também na volta ao zero', () => {
  const game = pair();
  game.guest.link.seq = 65533;
  const packets = [1, 2, 3, 4, 5].map((x) => send(game, x));
  for (const i of [0, 3, 1, 2, 3, 0, 4]) game.host.link.receive(packets[i]);
  assert.deepEqual(xs(game.host), [1, 4, 5]);
});

test('quem entra de novo e recomeça a contagem não fica travado', () => {
  const game = pair();
  game.guest.link.seq = 500;
  game.host.link.receive(send(game, 1));
  game.guest.link.seq = 0;
  game.clock.now += 1500;
  game.host.link.receive(send(game, 2));
  assert.deepEqual(xs(game.host), [1, 2]);
});

test('com dado por enviar, só a posição mais nova espera e sai quando há espaço', () => {
  const game = pair();
  const { link, channel } = game.guest;
  channel.bufferedAmount = 500;
  for (let x = 1; x <= 10; x++) send(game, x);
  assert.equal(channel.out.length, 0);
  channel.bufferedAmount = 0;
  channel.onbufferedamountlow();
  channel.onbufferedamountlow();
  link.tick();
  assert.equal(channel.out.length, 1);
  game.host.link.receive(channel.out[0]);
  assert.deepEqual(xs(game.host), [10]);
  assert.equal(game.host.link.lossPercent(), 0, 'o que foi trocado na espera não é perda');
});

test('o host junta os jogadores numa mensagem e o convidado os reconhece', () => {
  const game = pair();
  const { host, guest } = game;
  for (let round = 1; round <= 2; round++) {
    game.clock.now += 50;
    for (const id of ['a', 'c', 'd']) host.link.queue(msg(id, round), id === 'a');
    host.link.queue(msg('c', round + 10), false);
    host.link.flush();
    assert.equal(host.channel.out.length, round);
  }
  for (const event of host.events) guest.link.learnId(event);
  assert.equal(host.events.length, 2, 'cada identificador vai uma vez pelo canal confiável');
  guest.link.receive(host.channel.out[0]);
  assert.deepEqual(guest.got.map((m) => `${m.id}:${Math.round(m.x)}`).sort(), ['a:1', 'c:11', 'd:1']);
});

test('forjado: o convidado não fala por outro, e índice ou identificador torto não conta', () => {
  const { host, guest } = pair();
  host.link.receive(encodePlayers([{ index: 3, msg: { ...msg('c', 9), seq: 1, t: 1 } }]));
  host.link.receive(encodePlayers([{ index: 0, msg: { ...msg('c', 4), id: 'c', seq: 1, t: 1 } }]));
  assert.deepEqual(host.got.map((m) => m.id), ['b']);
  host.link.learnId({ index: 2, id: 'z' });
  host.link.receive(encodePlayers([{ index: 2, msg: { ...msg('z'), seq: 9, t: 2 } }]));
  assert.equal(host.got.length, 1, 'o host não aprende identificador do convidado');
  for (const bad of [{ index: 0, id: 'x' }, { index: 256, id: 'x' }, { index: 1.5, id: 'x' }, { index: 4, id: {} }]) {
    guest.link.learnId(bad);
  }
  guest.link.receive(encodePlayers([{ index: 4, msg: { ...msg('x'), seq: 1, t: 1 } }]));
  assert.equal(guest.got.length, 0);
  for (const bad of [null, 'x', {}, new ArrayBuffer(0), new ArrayBuffer(3), new Uint8Array(500).fill(255).buffer]) {
    assert.doesNotThrow(() => { host.link.receive(bad); guest.link.receive(bad); });
  }
  assert.equal(host.got.length + guest.got.length, 1);
});

test('a perda estimada segue a perda real', () => {
  const game = pair();
  for (let i = 1; i <= 100; i++) {
    const packet = send(game, 1);
    if (i % 10) game.host.link.receive(packet);
  }
  const loss = game.host.link.lossPercent();
  assert.ok(loss >= 8 && loss <= 12, `${loss}%`);
});
