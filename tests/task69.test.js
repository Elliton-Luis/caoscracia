// Task 69: Taser mortal (comp. 1 a 3, 5 e 6) e Aspirador mais forte (comp. 7 e 8).
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS } from '../src/config.js';
import { grenade } from './chaos_laser_range.js';
import { rules } from './fake_party_game.js';
import { peak, player, putItem, ready, ROLES, seconds, setAll, shielded } from './fight_changers_range.js';
import { out, spit } from './fight_changers_vacuum_range.js';
import { inject, shotMessage } from './pack_weapons_1_range.js';

async function taser(t, id, { distance = 6, build = () => {}, health = 100 } = {}) {
  const game = await ready(t, id, 'taser', distance);
  build(game);
  game.heal(health);
  game.aim(0, 1, -distance);
  const fire = () => { game.trigger(); game.frames(3); };
  const victim = () => player(game.host, game.targetId);
  return { ...game, fire, victim };
}

test('T-69 comp. 2 e 6: os números do Taser e o resumo', () => {
  const { maxRange, magSize, reloadTime, summary } = WEAPONS.taser;
  assert.deepEqual([maxRange, magSize, reloadTime], [9, 1, 3]);
  assert.match(summary, /mata|hitkill|elimina/i);
  assert.match(summary, /perto|curto|9 ?m/i);
  assert.match(summary, /(1|uma|um) (carga|tiro)|carga única/i);
  assert.doesNotMatch(summary, /11 dano/i);
});

for (const [role, id] of ROLES) {
  for (const health of [100, 500, 5000]) {
    test(`T-69 comp. 1: um acerto do ${role} mata quem tem ${health} de vida e conta a eliminação`, async (t) => {
      const game = await taser(t, id, { health });
      const kills = player(game.host, id).kills ?? 0;
      game.fire();
      assert.deepEqual([game.victim().alive, game.health()], [false, 0]);
      assert.equal(player(game.host, id).kills, kills + 1);
    });
  }

  test(`T-69 comp. 1: o ${role} mata o rival encolhido`, async (t) => {
    const game = await taser(t, id, { build: (arena) => {
      arena.host.game._emitOddWeaponEffect({ kind: 'shrink', targetId: arena.targetId, durationMs: 8000 });
      arena.frames(5);
    } });
    game.aim(0, 0.6, -6);
    game.fire();
    assert.equal(game.victim().alive, false);
  });

  for (const [distance, dies] of [[9, true], [9.6, false]]) {
    test(`T-69 comp. 2: o Taser do ${role} ${dies ? '' : 'não '}mata a ${distance} m`, async (t) => {
      const game = await taser(t, id, { distance });
      game.fire();
      assert.deepEqual([game.victim().alive, game.health()], dies ? [false, 0] : [true, 100]);
    });
  }

  for (const [name, build] of [
    ['o companheiro', (game) => { setAll(game, id, { teamId: 'blue' }); setAll(game, game.targetId, { teamId: 'blue' }); }],
    ['o protegido do respawn', (game) => setAll(game, game.targetId, { spawnProtectionTimer: 30, hasMovedSinceSpawn: false })],
    ['o rival na Bolha', (game) => { putItem(game, 'bubble', 0, -6); game.frames(10); }],
    ['o rival com o Escudo de frente', shielded],
  ]) {
    test(`T-69 comp. 3: o Taser do ${role} não mata ${name}`, async (t) => {
      const game = await taser(t, id, { build });
      game.fire();
      assert.deepEqual([game.victim().alive, game.health()], [true, 100]);
    });
  }

  test(`T-69 comp. 3: com Segunda Chance o alvo do ${role} fica com 1 de vida e atordoado`, async (t) => {
    const game = await taser(t, id, { build: (arena) => arena.peers.forEach((peer) => rules(peer, 'second_chance')) });
    game.fire();
    assert.deepEqual([game.victim().alive, game.health()], [true, 1]);
    assert.ok(game.victim().oddStatus.stun > game.host.game._gameTimeMs, 'sem atordoamento');
  });

  test(`T-69 comp. 7: o ${role} suga a granada a cerca de 21 m/s, e ela entra no tanque sem passar direto`, async (t) => {
    const game = await ready(t, id, 'vacuum_gun');
    game.put(game.targetId, 20, 0);
    game.aim(0, 1.2, -9);
    const bomb = grenade(game, { x: 0, y: 1.2, z: -9 });
    let [fastest, nearest] = [0, -9];
    game.frames(seconds(1.2), { [id]: { fire: true } }, () => {
      const thing = bomb.get();
      if (!thing) return;
      fastest = Math.max(fastest, Math.hypot(thing.vx, thing.vy, thing.vz));
      nearest = Math.max(nearest, thing.z);
    });
    game.frames(3);
    assert.ok(fastest > 19 && fastest < 23, `${fastest} m/s`);
    assert.ok(nearest < 0.5, `passou de quem suga: z = ${nearest}`);
    assert.deepEqual(game.peers.map((peer) => peer.game.world.grenades.size), [0, 0]);
    spit(game);
    assert.equal(out(game).length, 1, 'não estava no tanque');
  });

  test(`T-69 comp. 7: o ${role} puxa o rival a cerca de 10,5 m/s`, async (t) => {
    const game = await ready(t, id, 'vacuum_gun', 8);
    const top = peak(game, game.targetId, 0.8, { [id]: { fire: true } });
    assert.ok(top.h > 9 && top.h <= 11, `${top.h} m/s`);
    assert.equal(game.health(), 100);
  });
}

// Convidado adulterado: "b" diz que acertou "a".
const forged = (distance, claimed = distance) => {
  const msg = shotMessage('taser', 'a', {}, claimed);
  msg.pellets[0].hitPoint = { x: 0, y: 1, z: -distance };
  return msg;
};

for (const [name, distance, claimed, dies] of [['a 6 m (controle)', 6, 6, true], ['a 12 m', 12, 12, false],
  ['a 30 m dizendo que são 3 m', 30, 3, false]]) {
  test(`T-69 comp. 5: o host ${dies ? 'aceita' : 'recusa'} o convidado que acerta ${name}`, async (t) => {
    const game = await ready(t, 'b', 'taser', distance);
    inject(game.host, forged(distance, claimed), 0, 'b');
    assert.equal(player(game.host, 'a').alive, !dies);
  });
}

test('T-69 comp. 5: o convidado não mata duas vezes sem esperar a recarga', async (t) => {
  const game = await ready(t, 'b', 'taser');
  inject(game.host, forged(6), 0, 'b');
  const victim = player(game.host, 'a');
  assert.equal(victim.alive, false, 'controle: o 1º tiro não matou');
  victim.setAlive(true);
  Object.assign(victim, { health: 100, x: 0, z: -6 });
  inject(game.host, forged(6), 100, 'b');
  assert.deepEqual([victim.alive, victim.health], [true, 100]);
});
