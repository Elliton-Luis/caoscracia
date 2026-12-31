// Jogos reais com a PeerNetwork real, ligados por uma rede falsa com atraso, perda, desordem e semente fixa.
// O relógio é virtual; cada PC tem o seu (performance.now com desvio). O cabeçalho por mensagem conta 85 bytes:
// IPv4 20 + UDP 8 + DTLS 29 + SCTP 28.
import { Game } from '../src/game.js';
import { PeerNetwork } from '../src/network/peer.js';
import { connect, deliver, idleInput, match, place, player } from './fake_party_game.js';

export const HEADER = 85;
export const FRAME = 1000 / 60;
const SKEW = { a: 0, b: 5_000_000, c: -40_000, d: 123_456 };

export function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), state | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function wire(t) {
  const sim = { time: 1000, at: 'a', queue: [], sent: [], ordered: new Map(), latency: 65, jitter: 0, loss: 0,
    rand: random(1), channels: new Map() };
  t.mock.method(performance, 'now', () => sim.time + SKEW[sim.at]);
  sim.post = (from, to, size, reliable, deliver) => {
    let due = sim.time;
    for (;;) {
      sim.sent.push({ from, to, bytes: size + HEADER, at: sim.time });
      if (sim.rand() >= sim.loss) break;
      if (!reliable) return;
      due += 2 * sim.latency + 50;
    }
    due += sim.latency + sim.rand() * sim.jitter;
    if (reliable) {
      due = Math.max(due, sim.ordered.get(from + to) ?? 0);
      sim.ordered.set(from + to, due);
    }
    sim.queue.push({ due, order: sim.queue.length, to, deliver });
  };
  return sim;
}

function channel(sim, from, to, options) {
  const reliable = !(options.ordered === false && options.maxRetransmits === 0);
  const end = { options, readyState: 'connecting', bufferedAmount: 0, packets: [], send(data) {
    const copy = data.slice(0);
    end.packets.push({ at: sim.time, data: copy });
    sim.post(from, to, copy.byteLength, reliable, () => sim.channels.get(to + from)?.onmessage?.({ data: copy }));
  } };
  sim.channels.set(from + to, end);
  return end;
}

export function connection(sim, from, to, label) {
  const handlers = {};
  const conn = { peer: to, label, open: false, sent: [], on: (event, handler) => { handlers[event] = handler; },
    emit: (event, data) => handlers[event]?.(data),
    send(data) {
      const text = JSON.stringify(data);
      conn.sent.push(JSON.parse(text));
      sim.post(from, to, text.length, label === 'events', () => sim.peerConn(to, from, label).emit('data', JSON.parse(text)));
    },
    close() {} };
  if (label === 'state') conn.peerConnection = { createDataChannel: (_, options) => channel(sim, from, to, options) };
  return conn;
}

function realNet(peer, isHost) {
  const net = new PeerNetwork();
  Object.assign(net, { isHost, localPeerId: peer.id });
  net.onStateMessage = (from, msg) => peer.game._onStateMessage(from, msg);
  net.onEventMessage = (from, msg) => peer.game._onEventMessage(from, msg);
  peer.game.net = net;
  return net;
}

// A partida nasce pelo caminho falso de sempre; depois cada jogo recebe a rede real.
export async function network(t, { guests = ['b'], latency = 65, jitter = 0, loss = 0, seed = 1 } = {}) {
  const sim = wire(t);
  const host = await match(t, { ids: ['a'] });
  const peers = { a: host };
  for (const id of guests) {
    sim.at = id;
    peers[id] = await connect(t, host, id);
    for (const other of Object.values(peers)) if (other !== host) deliver(host, other);
  }
  const conns = new Map();
  sim.peerConn = (from, to, label) => conns.get(from + to + label);
  const nets = { a: realNet(host, true) };
  for (const id of guests) {
    nets[id] = realNet(peers[id], false);
    for (const [from, to] of [['a', id], [id, 'a']]) {
      for (const label of ['state', 'events']) {
        const conn = connection(sim, from, to, label);
        conns.set(from + to + label, conn);
        nets[from]._registerConnection(conn);
      }
    }
    for (const [from, to] of [['a', id], [id, 'a']]) {
      for (const label of ['state', 'events']) {
        const conn = sim.peerConn(from, to, label);
        conn.open = true;
        conn.emit('open');
      }
    }
    for (const key of ['a' + id, id + 'a']) {
      const end = sim.channels.get(key);
      if (!end) continue;
      end.readyState = 'open';
      end.onopen?.();
    }
  }
  return start(sim, peers, nets, { latency, jitter, loss, seed });
}

function start(sim, peers, nets, conditions) {
  const ids = Object.keys(peers);
  const tracks = {};
  const spots = { a: [-20, -20], b: [0, 0], c: [20, -20], d: [-20, 20] };
  for (const id of ids) {
    const peer = peers[id];
    sim.at = id;
    for (const other of ids) if (peer.game.players.has(other)) place(peer, other, ...spots[other]);
    delete peer.game._updateRemotePlayers;
    peer.game._updateRemotePlayers = Game.prototype._updateRemotePlayers;
    const local = player(peer, id);
    const own = local.getStateSnapshot.bind(local);
    // A trajetória do teste manda na posição publicada; sem ela vale a do jogo.
    local.getStateSnapshot = () => ({ ...own(), ...tracks[id]?.(sim.time) });
    globalThis.requestAnimationFrame = (callback) => { peer.frame = callback; };
    peer.now = performance.now();
    peer.game._lastTime = peer.now;
    peer.game._startLoop();
  }
  const step = (each) => {
    sim.time += FRAME;
    const due = sim.queue.filter((item) => item.due <= sim.time).sort((x, y) => x.due - y.due || x.order - y.order);
    sim.queue = sim.queue.filter((item) => item.due > sim.time);
    for (const item of due) { sim.at = item.to; item.deliver(); }
    for (const id of ids) {
      const peer = peers[id];
      sim.at = id;
      globalThis.requestAnimationFrame = (callback) => { peer.frame = callback; };
      peer.frame(performance.now());
      // Sem desenho na tela, as malhas não se atualizam sozinhas, e o tiro precisa delas.
      peer.game.scene.updateMatrixWorld(true);
    }
    each?.();
  };
  const run = (ms, each) => { for (let i = Math.round(ms / FRAME); i > 0; i--) step(each); };
  const as = (id, action) => { sim.at = id; return action(peers[id]); };
  run(1000);
  Object.assign(sim, conditions, { rand: random(conditions.seed) });
  return { sim, peers, nets, tracks, run, step, as, skew: SKEW,
    seen: (viewer, id) => player(peers[viewer], id) };
}

// Corre em vaivém a 8 m/s no eixo x e inverte o rumo a cada 1,5 s.
export function zigzag(z, speed = 8, period = 1500) {
  return (time) => {
    const k = Math.floor(time / period);
    const run = (time % period) / 1000;
    const forward = k % 2 === 0;
    return { x: -6 + speed * (forward ? run : period / 1000 - run), y: 0, z, vx: forward ? speed : -speed, vy: 0, vz: 0 };
  };
}

export function kbps(sim, from, since, to = null) {
  const bytes = sim.sent.filter((m) => m.at >= since && m.from === from && (!to || m.to === to))
    .reduce((sum, m) => sum + m.bytes, 0);
  return (bytes * 8) / (sim.time - since);
}

// Dá a arma a "id" nas duas telas e devolve o gatilho dele.
export function armed(room, id, weapon) {
  for (const peer of Object.values(room.peers)) Object.assign(player(peer, id), { weaponId: weapon.config.id });
  const trigger = { fire: false };
  room.as(id, (peer) => {
    peer.game.weapon = weapon;
    delete peer.game._syncCamera;
    peer.game.input.isLocked = true;
    peer.game.input.getMoveInput = () => ({ ...idleInput(), ...trigger });
  });
  return trigger;
}

export function stand(room, id, x, z) {
  for (const peer of Object.values(room.peers)) {
    place(peer, id, x, z);
    // Vale como teleporte: o desenho não desliza do lugar antigo.
    peer.game.interpolator.clearPlayer(id);
  }
}
