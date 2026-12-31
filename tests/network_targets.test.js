// Task 74, metas: bytes por segundo com cabeçalhos, e pulos desenhados com perda e sementes fixas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kbps, network, zigzag } from './network_room.js';

const moving = (room, ids) => ids.forEach((id, i) => { room.tracks[id] = zigzag(-6 + 4 * i); });

test('2 jogadores em movimento: no máximo 25 kbps em cada sentido', async (t) => {
  const room = await network(t);
  moving(room, ['a', 'b']);
  room.run(1000);
  const from = room.sim.time;
  room.run(10000);
  const rates = [kbps(room.sim, 'a', from), kbps(room.sim, 'b', from)];
  t.diagnostic(`host ${rates[0].toFixed(1)} kbps, convidado ${rates[1].toFixed(1)} kbps`);
  assert.ok(Math.max(...rates) <= 25, rates.map((r) => r.toFixed(1)).join(' e '));
});

test('4 jogadores: o host envia no máximo 150 kbps', async (t) => {
  const room = await network(t, { guests: ['b', 'c', 'd'] });
  moving(room, ['a', 'b', 'c', 'd']);
  room.run(1000);
  const from = room.sim.time;
  room.run(10000);
  const rate = kbps(room.sim, 'a', from);
  t.diagnostic(`host ${rate.toFixed(1)} kbps`);
  assert.ok(rate <= 150, rate.toFixed(1));
});

// Os dois se olham por 12 s. Devolve pulos acima de 1 m por quadro e a mediana da idade de cada posição.
async function duel(t, loss, seed) {
  const room = await network(t, { latency: 130, jitter: 10, loss, seed });
  moving(room, ['a', 'b']);
  const ages = [];
  for (const id of ['a', 'b']) {
    const receive = room.nets[id].onStateMessage;
    room.nets[id].onStateMessage = (from, msg) => {
      ages.push(room.sim.time + room.skew[msg.id] - msg.t);
      receive(from, msg);
    };
  }
  room.run(2000);
  const last = {};
  const jumps = { a: 0, b: 0 };
  let largest = 0;
  room.run(12000, () => {
    for (const [viewer, other] of [['a', 'b'], ['b', 'a']]) {
      const { x } = room.seen(viewer, other);
      const step = Math.abs(x - (last[viewer] ?? x));
      largest = Math.max(largest, step);
      if (step > 1) jumps[viewer]++;
      last[viewer] = x;
    }
  });
  ages.sort((p, q) => p - q);
  const age = ages[Math.floor(ages.length / 2)];
  t.diagnostic(`semente ${seed}: maior passo ${largest.toFixed(2)} m, pulos ${jumps.a} e ${jumps.b}, idade ${age.toFixed(0)} ms`);
  return { jumps: Math.max(jumps.a, jumps.b), age, largest };
}

for (const seed of [1, 2, 3]) {
  test(`5% de perda e 130 ms: nenhum pulo acima de 1 m (semente ${seed})`, async (t) => {
    const out = await duel(t, 0.05, seed);
    assert.equal(out.jumps, 0, `maior passo ${out.largest.toFixed(2)} m`);
    assert.ok(out.age <= 200, `idade ${out.age.toFixed(0)} ms`);
  });

  test(`10% de perda: no máximo 2 pulos em 12 s (semente ${seed})`, async (t) => {
    const out = await duel(t, 0.1, seed);
    assert.ok(out.jumps <= 2, `${out.jumps} pulos`);
  });
}
