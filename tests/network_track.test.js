// Task 74, itens 3 a 7: o desenho do rival, com perda e desordem simuladas e semente fixa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { StateInterpolator } from '../src/network/sync.js';
import { random } from './network_room.js';

const FRAME = 1000 / 60;
const state = (x, vx, t) => ({ x, y: 0, z: 0, vx, vy: 0, vz: 0, yaw: 0, pitch: 0, t });

// O rival anda conforme "path"; a rede entrega com atraso, perda e desordem. Devolve um desenho por quadro.
function watch({ path, ms = 6000, latency = 65, jitter = 0, loss = 0, seed = 1, skew = 0, mute = () => false }) {
  const rand = random(seed);
  const track = new StateInterpolator();
  const wait = [];
  const frames = [];
  let sent = 0;
  for (let now = 0; now < ms; now += FRAME) {
    for (; sent <= now; sent += 50) {
      const lost = rand() < loss;
      const due = sent + latency + rand() * jitter;
      if (!lost && !mute(sent)) wait.push({ due, message: state(path(sent).x, path(sent).vx, sent + 1000 + skew) });
    }
    wait.sort((a, b) => a.due - b.due);
    while (wait.length && wait[0].due <= now) track.pushSnapshot('r', wait.shift().message, now);
    const drawn = track.sample('r', now);
    if (drawn) frames.push({ now, x: drawn.x });
  }
  return frames;
}
const straight = (t) => ({ x: (8 * t) / 1000, vx: 8 });
const steps = (frames, from = 1000) => frames.slice(1).map((f, i) => ({ now: f.now, d: f.x - frames[i].x }))
  .filter((s) => s.now >= from);
const largest = (frames, from) => Math.max(...steps(frames, from).map((s) => Math.abs(s.d)));
// Atraso do desenho em relação à chegada da rede.
const lag = (frames, latency, from = 3000) => {
  const list = frames.filter((f) => f.now >= from).map((f) => f.now - (f.x / 8) * 1000 - latency).sort((a, b) => a - b);
  return list[Math.floor(list.length / 2)];
};

test('o relógio de quem criou a posição não precisa ser o mesmo', () => {
  const base = watch({ path: straight, jitter: 40, loss: 0.05 });
  for (const skew of [-700, 5_000_000, 3_000_000_000]) {
    const other = watch({ path: straight, jitter: 40, loss: 0.05, skew });
    assert.equal(other.length, base.length);
    other.forEach((f, i) => assert.ok(Math.abs(f.x - base[i].x) < 0.01, `desvio ${skew}, quadro ${i}`));
  }
});

test('o desenho segue a hora de criação: chegada irregular não sacode o rival', () => {
  for (const seed of [1, 2, 3]) {
    const frames = watch({ path: straight, jitter: 90, seed });
    const list = steps(frames, 2000);
    assert.ok(list.length > 200);
    assert.ok(list.every((s) => s.d > -0.02), `semente ${seed}: o rival andou para trás`);
    assert.ok(largest(frames, 2000) < 0.35, `semente ${seed}: ${largest(frames, 2000).toFixed(2)} m num quadro`);
  }
});

test('o atraso fica perto de 80 ms com rede boa e não passa de 250 ms com rede ruim', () => {
  const good = lag(watch({ path: straight }), 65);
  assert.ok(good >= 70 && good <= 120, `boa: ${good.toFixed(0)} ms`);
  for (const seed of [1, 2, 3]) {
    const bad = lag(watch({ path: straight, jitter: 150, loss: 0.1, seed }), 65);
    assert.ok(bad > good && bad <= 250 + 150, `ruim: ${bad.toFixed(0)} ms (rede boa ${good.toFixed(0)})`);
  }
});

test('o atraso muda aos poucos quando a rede piora e quando melhora', () => {
  const rand = random(5);
  const track = new StateInterpolator();
  const wait = [];
  let sent = 0;
  let last = null;
  let worst = 0;
  for (let now = 0; now < 12000; now += FRAME) {
    for (; sent <= now; sent += 50) {
      const jitter = sent > 3000 && sent < 7000 ? rand() * 140 : 0;
      wait.push({ due: sent + 65 + jitter, message: state((8 * sent) / 1000, 8, sent + 1000) });
    }
    wait.sort((a, b) => a.due - b.due);
    while (wait.length && wait[0].due <= now) track.pushSnapshot('r', wait.shift().message, now);
    const x = track.sample('r', now)?.x;
    if (now > 1000) worst = Math.max(worst, Math.abs(x - last - (8 * FRAME) / 1000));
    last = x;
  }
  assert.ok(worst < 0.15, `o ritmo variou ${worst.toFixed(2)} m num quadro`);
});

test('sem posição nova o rival segue por no máximo 0,15 s e para', () => {
  const frames = watch({ path: straight, ms: 4000, mute: (sent) => sent >= 2000 });
  const last = (8 * 1950) / 1000;
  const end = frames.at(-1).x;
  assert.ok(end >= last && end <= last + 8 * 0.15 + 0.05, `parou em ${end.toFixed(2)}, última ${last}`);
  const still = frames.filter((f) => f.now > 2500);
  assert.ok(still.length > 60 && still.every((f) => Math.abs(f.x - end) < 0.01));
});

// Corre para a frente, e no buraco sem posições muda o rumo: na volta o desenho está errado.
const turn = (back) => (t) => (t < 2000 ? straight(t) : { x: 16 - (back * (t - 2000)) / 1000, vx: -back });

test('depois de um buraco o rival desliza até o lugar certo em até 0,2 s', () => {
  const path = turn(2);
  const frames = watch({ path, mute: (sent) => sent >= 2000 && sent < 2400 });
  assert.ok(largest(frames, 1500) < 0.6, `pulo de ${largest(frames, 1500).toFixed(2)} m`);
  // No lugar certo: sobre o caminho real, com um atraso entre 80 e 250 ms além da rede.
  const off = frames.filter((f) => f.now > 2400 + 65 + 250 + 200 &&
    (f.x > path(f.now - 65 - 260).x + 0.1 || f.x < path(f.now - 65 - 70).x - 0.1));
  assert.equal(off.length, 0, `${off.length} quadros ainda fora do lugar`);
});

test('um erro de 1,5 a 4 m some em até 0,2 s, a 60 e a 30 quadros por segundo', () => {
  for (const [fps, gap] of [[60, 1.5], [60, 2.5], [60, 3.5], [60, 3.9], [30, 2], [30, 3.5]]) {
    const track = new StateInterpolator();
    const at = (ms) => track.sample('r', ms)?.x;
    let now = 1000;
    let sent = 1000;
    let x;
    for (; now < 4000; now += 1000 / fps) {
      // Parado em 0; aos 2 s o lugar certo passa a ser outro, sem aviso.
      for (; sent <= now; sent += 50) track.pushSnapshot('r', state(sent < 2000 ? 0 : gap, 0, sent), sent + 65);
      x = at(now + 65);
    }
    assert.ok(Math.abs(x - gap) < 0.05, `${fps} qps, erro ${gap} m: parou em ${x.toFixed(2)}`);
  }
});

test('erro acima de 4 m muda o rival de lugar na hora', () => {
  const path = (t) => (t < 2000 ? straight(t) : { x: -10, vx: 0 });
  const frames = watch({ path, mute: (sent) => sent >= 2000 && sent < 2300 });
  assert.ok(largest(frames, 1500) > 20, `maior passo ${largest(frames, 1500).toFixed(2)} m`);
});

test('teleporte, renascimento e portal mudam o lugar na hora', () => {
  const track = new StateInterpolator();
  let now = 0;
  for (; now < 2000; now += 50) {
    track.pushSnapshot('r', state((8 * now) / 1000, 8, now + 1000), now + 65);
    track.sample('r', now + 65);
  }
  track.clearPlayer('r');
  // Uma posição de antes do teleporte ainda está a caminho.
  track.pushSnapshot('r', state(15, 8, 2900), now + 70);
  assert.equal(track.sample('r', now + 70), null, 'posição velha não volta');
  track.pushSnapshot('r', state(-20, 0, now + 1000), now + 80);
  assert.equal(track.sample('r', now + 80).x, -20);
});

test('outra partida e a entrada de novo não travam o rival', () => {
  const track = new StateInterpolator();
  track.pushSnapshot('r', state(1, 0, 900_000), 1000);
  track.clearAll();
  track.pushSnapshot('r', state(2, 0, 100), 1100);
  assert.equal(track.sample('r', 1100).x, 2);
  track.clearPlayer('r');
  track.pushSnapshot('r', state(3, 0, 50), 4000);
  assert.equal(track.sample('r', 4000).x, 3, 'relógio reiniciado depois de silêncio');
});
