// Task 74, itens 7, 12 e 13: o tiro, o voo do bumerangue e a parede, em jogos reais.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS } from '../src/config.js';
import { MSG } from '../src/network/protocol.js';
import { decodePacket, PACKET } from '../src/network/state_codec.js';
import { Weapon } from '../src/weapon.js';
import { armed, network, stand } from './network_room.js';

const nulls = (value, path = 'msg') => (value === null ? [path]
  : Object.entries(typeof value === 'object' && value ? value : {}).flatMap(([k, v]) => nulls(v, `${path}.${k}`)));

test('o tiro do convidado vai sem campo nulo e sem o próprio id, e fere como antes', async (t) => {
  // Sem dispersão sorteada: o tiro vai onde o convidado mira.
  t.mock.method(Math, 'random', () => 0.5);
  const room = await network(t);
  stand(room, 'a', 0, -8);
  stand(room, 'b', 0, 0);
  const trigger = armed(room, 'b', new Weapon(WEAPONS.ak47));
  room.run(500);
  trigger.fire = true;
  room.run(100);
  trigger.fire = false;
  room.run(500);
  const shots = room.nets.b.connections.get('a').eventsConn.sent.filter((m) => m.type === MSG.SHOT);
  assert.ok(shots.length >= 1);
  for (const shot of shots) {
    assert.deepEqual(nulls(shot), []);
    assert.ok(!('shooterId' in shot), 'o host já conhece quem atirou');
  }
  assert.ok(room.seen('a', 'a').health < 100, `vida ${room.seen('a', 'a').health}`);
  assert.equal(room.seen('a', 'a').health, room.seen('b', 'a').health);
});

test('o voo do bumerangue corrige pelo canal de posições; quicada e fim seguem confiáveis', async (t) => {
  const room = await network(t);
  stand(room, 'a', 20, 20);
  stand(room, 'b', 0, 0);
  const trigger = armed(room, 'b', new Weapon(WEAPONS.boomerang_gun));
  room.run(500);
  const from = room.sim.time;
  const events = room.nets.a.connections.get('b').eventsConn.sent;
  const before = events.length;
  trigger.fire = true;
  room.run(34);
  trigger.fire = false;
  room.run(4000);
  const effects = events.slice(before).filter((m) => m.kind?.startsWith('fight_flight'));
  assert.equal(effects.filter((m) => m.kind === 'fight_flight' && !m.bounced).length, 0, 'correção no canal confiável');
  assert.ok(effects.some((m) => m.kind === 'fight_flight_end'), 'o fim não chegou pelo canal confiável');
  const flights = room.sim.channels.get('ab').packets.filter((p) => p.at >= from)
    .map((p) => decodePacket(p.data.slice(0))).filter((p) => p.type === PACKET.FLIGHTS);
  assert.ok(flights.length >= 5, `${flights.length} correções em 4 s`);
  for (const { records } of flights) assert.equal(new Set(records.map((r) => r.id)).size, records.length);
});

test('sem posição nova o rival não atravessa a parede', async (t) => {
  const furthest = async (walled) => {
    const room = await network(t);
    const box = { minX: 2, maxX: 2.4, minY: 0, maxY: 6, minZ: -9, maxZ: -1 };
    if (walled) room.peers.b.game.world.getColliders = () => [box];
    let start = 0;
    const x = (time) => Math.min(1.8, -6 + (8 * (time - start)) / 1000);
    room.tracks.a = (time) => ({ x: x(time), y: 0, z: -5, vx: 8, vy: 0, vz: 0 });
    start = room.sim.time;
    let far = -Infinity;
    // O canal entope quando ele chega à parede: nada mais sai do host.
    room.run(2000, () => {
      if (x(room.sim.time) >= 1.8) room.sim.channels.get('ab').bufferedAmount = 1;
      far = Math.max(far, room.seen('b', 'a').x);
    });
    return far;
  };
  const open = await furthest(false);
  assert.ok(open > 2.2 && open <= 1.8 + 8 * 0.15 + 0.1, `sem parede: ${open.toFixed(2)}`);
  const walled = await furthest(true);
  assert.ok(walled <= 2.001, `com parede: ${walled.toFixed(2)}`);
});
