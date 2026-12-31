// Task 74: numa sala com 3 pessoas, quem entra recebe as posições do outro convidado com o id certo,
// em qualquer ordem de abertura das conexões. PeerNetwork real e conexões falsas com peerConnection.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PeerNetwork } from '../src/network/peer.js';
import { connection, FRAME } from './network_room.js';

const LATENCY = 40;
const HEIGHT = { a: 1, b: 2, b2: 2 };

// Sala com o host "a". O laço imita o jogo: cada um envia a sua posição e o host repassa e descarrega.
function lobby(t) {
  const sim = { time: 1000, queue: [], channels: new Map(), conns: new Map() };
  t.mock.method(performance, 'now', () => sim.time);
  sim.post = (from, to, size, reliable, deliver) => sim.queue.push({ due: sim.time + LATENCY, deliver });
  sim.peerConn = (from, to, label) => sim.conns.get(from + to + label);
  const nets = {};
  const got = {};
  const position = (id) => ({ type: 'state', id, x: Math.round(sim.time / 100) % 200, y: HEIGHT[id] ?? 3, z: 0,
    vx: 1, vy: 0, vz: 0, yaw: 0, pitch: 0 });
  const create = (id) => {
    const net = new PeerNetwork();
    Object.assign(net, { isHost: id === 'a', localPeerId: id, onEventMessage: () => {} });
    got[id] = [];
    net.onStateMessage = (from, msg) => {
      got[id].push({ ...msg, at: sim.time });
      if (id === 'a') net.broadcastState({ ...msg, id: from }, from);
    };
    nets[id] = net;
  };
  const run = (ms) => {
    for (let i = Math.round(ms / FRAME); i > 0; i--) {
      sim.time += FRAME;
      const due = sim.queue.filter((item) => item.due <= sim.time);
      sim.queue = sim.queue.filter((item) => item.due > sim.time);
      for (const item of due) item.deliver();
      for (const [id, net] of Object.entries(nets)) net.broadcastState(position(id));
      nets.a.flushStates();
    }
  };
  // Como no PeerJS: as duas conexões existem nos dois lados antes de qualquer uma abrir.
  const dial = (id) => {
    create(id);
    for (const [from, to] of [['a', id], [id, 'a']]) {
      for (const label of ['state', 'events']) {
        const conn = connection(sim, from, to, label);
        sim.conns.set(from + to + label, conn);
        nets[from]._registerConnection(conn);
      }
    }
  };
  const open = (from, to, label) => {
    const conn = sim.peerConn(from, to, label);
    conn.open = true;
    conn.emit('open');
    if (label !== 'state') return;
    const channel = sim.channels.get(from + to);
    channel.readyState = 'open';
    channel.onopen?.();
  };
  // steps: [espera em ms, lado, conexão]; "lado" é 'host' ou 'guest'.
  const join = (id, steps) => {
    dial(id);
    for (const [wait, side, label] of steps) {
      run(wait);
      open(...(side === 'host' ? ['a', id] : [id, 'a']), label);
    }
  };
  const leave = (id) => {
    for (const label of ['state', 'events']) {
      sim.peerConn('a', id, label).emit('close');
      sim.peerConn(id, 'a', label).emit('close');
    }
    delete nets[id];
    sim.channels.delete('a' + id);
    sim.channels.delete(id + 'a');
  };
  create('a');
  return { sim, nets, got, run, join, leave };
}

const ORDERS = {
  'tudo abre junto': [[0, 'host', 'events'], [0, 'guest', 'events'], [0, 'host', 'state'], [0, 'guest', 'state']],
  '(a) no host, o canal de posições abre 300 ms antes dos eventos':
    [[0, 'host', 'state'], [0, 'guest', 'state'], [300, 'host', 'events'], [0, 'guest', 'events']],
  '(b) no convidado, os eventos abrem e recebem antes da conexão "state"':
    [[0, 'guest', 'events'], [0, 'host', 'events'], [0, 'host', 'state'], [300, 'guest', 'state']],
};

// Até 1 s depois de tudo aberto, "viewer" recebe "other" com o id certo, e sem posição de um no id de outro.
function sees(room, viewer, others) {
  const from = room.sim.time;
  room.run(1000);
  const fresh = room.got[viewer].filter((msg) => msg.at > from);
  for (const msg of room.got[viewer]) assert.equal(msg.y, HEIGHT[msg.id], `posição com o id errado: ${msg.id}`);
  for (const other of others) {
    const mine = fresh.filter((msg) => msg.id === other);
    assert.ok(mine.length >= 3, `${viewer} recebeu ${mine.length} posições de ${other} em 1 s ` +
      `(ids: ${[...new Set(fresh.map((msg) => msg.id))].join(', ') || 'nenhum'})`);
  }
}

// O primeiro convidado entra e já se move.
function crowded(t) {
  const room = lobby(t);
  room.join('b', ORDERS['tudo abre junto']);
  room.run(1000);
  return room;
}

for (const [name, steps] of Object.entries(ORDERS)) {
  test(`${name}: quem entra vê o host e o outro convidado`, (t) => {
    const room = crowded(t);
    room.join('c', steps);
    sees(room, 'c', ['a', 'b']);
  });

  test(`${name}: sair e entrar de novo`, (t) => {
    const room = crowded(t);
    room.join('c', ORDERS['tudo abre junto']);
    sees(room, 'c', ['a', 'b']);
    room.leave('c');
    room.run(500);
    room.join('c2', steps);
    sees(room, 'c2', ['a', 'b']);
  });
}

test('o outro convidado sai e volta: quem ficou o vê com o id novo', (t) => {
  const room = crowded(t);
  room.join('c', ORDERS['tudo abre junto']);
  sees(room, 'c', ['a', 'b']);
  room.leave('b');
  room.run(500);
  room.join('b2', ORDERS['tudo abre junto']);
  sees(room, 'c', ['a', 'b2']);
});
