// Task 56, comportamento 8: a investida do Escudo de Choque.
import assert from 'node:assert/strict';
import test from 'node:test';
import { PLAYER } from '../src/config.js';
import { arena, face, ROLES, seconds, skill } from './pack_weapons_6_range.js';

async function ready(t, id, distance = 4) {
  const game = await arena(t, id, 'riot_shield', { distance });
  face(game, id, 0);
  game.aim(0, 1.6, -30);
  game.heal(500);
  game.heal(500, 'c');
  return game;
}

const RUSH = seconds(0.35) + 6;

for (const [role, id] of ROLES) {
  test(`T-56 comp. 8: o ${role} investe 7 m`, async (t) => {
    const game = await ready(t, id);
    game.put(game.targetId, 20, 20);
    skill(game, id);
    game.frames(seconds(0.35));
    assert.ok(game.body(id).z < -5.5, `andou pouco: ${game.body(id).z}`);
    game.frames(seconds(1));
    assert.ok(game.body(id).z < -6.3 && game.body(id).z > -8, `andou ${-game.body(id).z} m`);
  });

  test(`T-56 comp. 8: a parede para a investida do ${role}`, async (t) => {
    const game = await ready(t, id);
    game.put(game.targetId, 20, 20);
    game.wall({ z: [-3.2, -3] });
    skill(game, id);
    game.frames(RUSH, {}, () => assert.ok(game.body(id).z >= -3 + PLAYER.RADIUS - 0.02, `entrou: ${game.body(id).z}`));
  });

  test(`T-56 comp. 8: a investida do ${role} para no rival, fere 30 uma vez e empurra`, async (t) => {
    const game = await ready(t, id);
    skill(game, id);
    game.frames(RUSH);
    assert.equal(game.health(), 470);
    assert.ok(game.body(id).z > -4, `passou do rival: ${game.body(id).z}`);
    game.frames(seconds(0.5));
    assert.ok(game.body(game.targetId).z < -4.5, `não empurrou: ${game.body(game.targetId).z}`);
  });

  test(`T-56 comp. 8: a investida do ${role} fere só o primeiro rival`, async (t) => {
    const game = await ready(t, id, 3);
    game.put('c', 0, -4);
    skill(game, id);
    game.frames(RUSH);
    assert.equal(game.health(), 470);
    assert.equal(game.health('c'), 500);
  });

  test(`T-56 comp. 8: a investida do ${role} não fere quem está a 10 m`, async (t) => {
    const game = await ready(t, id, 10);
    skill(game, id);
    game.frames(seconds(1));
    assert.equal(game.health(), 500);
  });

  test(`T-56 tabela: o golpe de Escudo do ${role} tira 23`, async (t) => {
    const game = await ready(t, id, 1.8);
    game.aim(0, 1, -1.8);
    game.trigger();
    assert.equal(game.health(), 477);
  });

  test(`T-56 tabela: o ${role} só investe de novo depois de 6 s`, async (t) => {
    const game = await ready(t, id);
    game.put(game.targetId, 20, 20);
    skill(game, id);
    game.frames(seconds(5.5));
    const z = game.body(id).z;
    skill(game, id);
    game.frames(RUSH);
    assert.ok(Math.abs(game.body(id).z - z) < 0.2, 'investiu antes da hora');
    game.frames(seconds(0.5));
    skill(game, id);
    game.frames(RUSH);
    assert.ok(z - game.body(id).z > 5, 'não investe depois de 6 s');
  });

  test(`T-56 comp. 10: o ${role} atordoado não investe`, async (t) => {
    const game = await ready(t, id);
    for (const peer of game.peers) peer.game.players.get(id).oddStatus.stun = Number.MAX_SAFE_INTEGER;
    skill(game, id);
    game.frames(RUSH);
    assert.ok(Math.abs(game.body(id).z) < 0.05);
    assert.equal(game.health(), 500);
  });
}
