// Task 51, comportamentos 2 e 3: a sequência de acertos do Rifle de Alavanca acelera a cadência.
import assert from 'node:assert/strict';
import test from 'node:test';
import { duel, inject, recorded, ROLES, shotMessage } from './pack_weapons_1_range.js';
import { match, player, rules } from './fake_party_game.js';

// Martela o gatilho até sair mais um tiro, sem deixar o alvo morrer; devolve o intervalo desde o anterior.
function next(game, aim) {
  aim();
  const before = game.times.length;
  for (let frame = 0; game.times.length === before; frame++) {
    assert.ok(frame < 400, 'o tiro não saiu');
    game.heal();
    game.play(frame % 2 === 0, 1);
  }
  return game.times.at(-1) - game.times.at(-2);
}

async function lever(t, id, hits = 0) {
  const game = await duel(t, id, 'lever_rifle');
  for (let i = 0; i < hits; i++) next(game, game.aimBody);
  return game;
}

const fast = (ms) => assert.ok(ms >= 545 && ms <= 580, `${ms} ms, esperado 552`);
const slow = (ms) => assert.ok(ms >= 685, `${ms} ms: a sequência não zerou`);

for (const [role, id] of ROLES) {
  test(`T-51 comp. 2: com 3 acertos o ${role} atira a 1,45x, e não passa disso`, async (t) => {
    const game = await lever(t, id, 3);
    next(game, game.aimBody);
    fast(next(game, game.aimBody));
    fast(next(game, game.aimBody));
  });

  test(`T-51 comp. 2: sem acerto o ${role} fica em 800 ms`, async (t) => {
    const game = await lever(t, id);
    next(game, game.aimSky);
    for (let i = 0; i < 3; i++) {
      const gap = next(game, game.aimSky);
      assert.ok(gap >= 795 && gap <= 830, `${gap} ms`);
    }
  });

  test(`T-51 comp. 2: errar zera a sequência do ${role}`, async (t) => {
    const game = await lever(t, id, 3);
    next(game, game.aimSky);
    next(game, game.aimBody);
    slow(next(game, game.aimBody));
  });

  // 2,3 s + o quadro do tiro ficam dentro da janela; 2,6 s ficam fora.
  for (const [frames, check, label] of [[147, fast, 'mantém'], [167, slow, 'zera']]) {
    test(`T-51 comp. 2: ${Math.round(frames / 0.64) / 100} s sem atirar ${label} a sequência do ${role}`, async (t) => {
      const game = await lever(t, id, 4);
      game.play(false, frames);
      next(game, game.aimBody);
      check(next(game, game.aimBody));
    });
  }

  test(`T-51 comp. 2: recarregar zera a sequência do ${role}`, async (t) => {
    const game = await lever(t, id, 3);
    game.input.onReloadPressed();
    assert.equal(game.shooter.game.weapon.reloading, true);
    game.play(false, 155);
    next(game, game.aimBody);
    slow(next(game, game.aimBody));
  });

  test(`T-51 comp. 2: trocar de arma zera a sequência do ${role}`, async (t) => {
    const game = await lever(t, id, 3);
    game.equip('secondary', game.shooter.game.loadout.secondary);
    game.play(false, 2);
    game.equip('primary', 'lever_rifle');
    // O host só aceita o tiro 414 ms depois do último, mesmo com a troca.
    game.play(false, 40);
    next(game, game.aimBody);
    slow(next(game, game.aimBody));
  });

  test(`T-51 comp. 2: morrer zera a sequência do ${role}`, async (t) => {
    const game = await lever(t, id, 3);
    game.host.game._hostProcessHit(game.targetId, id, 999, false, false, 'ak47');
    game.play(false, 640, true);
    assert.equal(player(game.shooter, id).alive, true);
    for (const peer of game.peers) Object.assign(player(peer, id), { x: 0, y: 0, z: 0, spawnProtectionTimer: 0 });
    next(game, game.aimBody);
    slow(next(game, game.aimBody));
  });

  test(`T-51 comp. 2: o HUD do ${role} mostra a sequência`, async (t) => {
    const game = await lever(t, id);
    const log = [];
    game.shooter.game.ui = recorded(game.shooter.game.ui, log);
    // Só as chamadas novas em relação a errar contam como mostrar a sequência.
    const seen = (aim) => { log.length = 0; next(game, aim); game.play(false, 2); return log.map((c) => JSON.stringify(c)); };
    next(game, game.aimSky);
    const missed = new Set([...seen(game.aimSky), ...seen(game.aimSky)]);
    seen(game.aimBody);
    seen(game.aimBody);
    assert.ok(seen(game.aimBody).some((call) => !missed.has(call)), 'o HUD é igual com e sem sequência');
  });
}

// O convidado manda o tiro pronto; o 1º acerto abre a sequência no host.
async function gunner(t) {
  const host = await match(t);
  rules(host);
  const fire = (afterMs) => {
    player(host, 'c').health = 100;
    return inject(host, shotMessage('lever_rifle', 'c'), afterMs);
  };
  for (const gap of [0, 800, 800, 800]) assert.equal(fire(gap), true);
  return fire;
}

test('T-51 comp. 3 e Nunca cadência: o host recusa a Alavanca aos 405 ms e aceita aos 420 ms', async (t) => {
  const fire = await gunner(t);
  assert.equal(fire(405), false);
  assert.equal(fire(15), true);
});
