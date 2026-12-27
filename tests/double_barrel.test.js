// Task 49: a Espingarda de Dois Canos dá o segundo tiro só para quem segura ou clica de novo.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { armed, relay } from './double_barrel_range.js';
import { player, rules, sentOf } from './fake_party_game.js';

const ROLES = [['host', 'a'], ['convidado', 'b']];

// Cada perda de controle acontece antes dos 0,2 s e acaba antes da conferência.
const VOTE = { stage: 'rules', activeRules: [], bannedWeapons: [], remainingMs: 1000 };
const LOSSES = [
  ['pausar', ({ input, play }) => {
    input.isLocked = false;
    input.onLockChange(false);
    play(false, 2);
    input.isLocked = true;
    input.onLockChange(true);
  }],
  ['o susto', ({ shooter, shooterId }) => {
    player(shooter, shooterId).oddStatus.startle = shooter.game._gameTimeMs + 60;
  }],
  ['a votação de regra', ({ shooter, play }) => {
    shooter.game._applyRuleVoteState({ ...VOTE, options: ['infinite_ammo'] });
    play(false, 2);
    shooter.game._applyRuleVoteState({ ...VOTE, options: [] });
  }],
];

const gapIsOneDelay = ([first, second]) => assert.ok(second - first >= 200 && second - first < 220, `${second - first} ms`);

for (const [role, id] of ROLES) {
  test(`T-49 comp. 1: clique curto do ${role} gasta 1 munição e o outro cano espera sem prazo`, async (t) => {
    const { click, play, state } = await armed(t, id);
    click();
    play(false, 320);
    assert.deepEqual(state(), [1, 1, false]);
  });

  test(`T-49 comp. 2: o ${role} que segura dá o 2º tiro 0,2 s depois do 1º`, async (t) => {
    const { play, times } = await armed(t, id);
    play(true, 12);
    assert.equal(times.length, 1, 'antes de 0,2 s');
    play(true, 4);
    assert.equal(times.length, 2);
    gapIsOneDelay(times);
  });

  test(`T-49 comp. 3: o ${role} que clica depois de 0,2 s atira na hora`, async (t) => {
    const { click, play, state } = await armed(t, id);
    click();
    play(false, 30);
    play(true, 1);
    assert.deepEqual(state(), [2, 0, true]);
  });

  test(`T-49 comp. 3: o clique do ${role} antes de 0,2 s, já solto, sai quando os 0,2 s acabam`, async (t) => {
    const { queue, play, times } = await armed(t, id);
    queue();
    play(false, 20);
    assert.equal(times.length, 2);
    gapIsOneDelay(times);
  });

  test(`T-49 Nunca: o ${role} que martela o gatilho não põe 2 tiros em menos de 0,2 s`, async (t) => {
    const { click, times } = await armed(t, id);
    for (let i = 0; i < 40; i++) click();
    assert.equal(times.length, 2);
    gapIsOneDelay(times);
  });

  test(`T-49 comp. 4: o gatilho preso ou o clique na recarga não atiram depois dela (${role})`, async (t) => {
    const held = await armed(t, id);
    held.play(true, 240);
    assert.deepEqual(held.state(), [2, 2, false]);
    held.play(false, 2);
    held.play(true, 1);
    assert.equal(held.times.length, 3, 'clique novo');
    held.play(true, 30);
    held.play(false, 2);
    held.click();
    held.play(false, 240);
    assert.deepEqual(held.state(), [4, 2, false]);
  });

  test(`T-49 comp. 5: R com 1 tiro apaga o clique guardado do ${role} e recomeça o par`, async (t) => {
    const { queue, input, play, click, state } = await armed(t, id);
    queue();
    input.onReloadPressed();
    play(false, 240);
    assert.deepEqual(state(), [1, 2, false]);
    click();
    play(false, 30);
    assert.deepEqual(state(), [2, 1, false]);
  });

  test(`T-49 comp. 5: trocar de arma apaga o clique guardado do ${role}`, async (t) => {
    const { queue, shooter, equip, play, click, state } = await armed(t, id);
    queue();
    equip('secondary', shooter.game.loadout.secondary);
    play(false, 2);
    equip('primary', 'double_barrel');
    play(false, 60);
    assert.deepEqual(state(), [1, 1, false]);
    click();
    assert.equal(state()[0], 2);
  });

  test(`T-49 comp. 6: com munição infinita o ${role} dá um par por segundo e um por aperto`, async (t) => {
    const { host, guest, click, play, times } = await armed(t, id);
    for (const peer of [host, guest]) rules(peer, 'infinite_ammo');
    for (let i = 0; i < 6; i++) click();
    play(false, 20);
    assert.equal(times.length, 2, 'um clique guardado vale um tiro');
    click();
    play(false, 40);
    assert.equal(times.length, 2, 'antes de 1 s do 1º tiro');
    play(true, 120);
    assert.equal(times.length, 4, 'segurar dá 2 e para');
    assert.ok(times[2] - times[0] >= 1000, `${times}`);
  });

  test(`T-49 comp. 6: depois de 1 s o clique do ${role} começa um par novo`, async (t) => {
    const { host, guest, click, play, times } = await armed(t, id);
    for (const peer of [host, guest]) rules(peer, 'infinite_ammo');
    click();
    play(false, 80);
    play(true, 1);
    assert.equal(times.length, 2);
    play(true, 30);
    assert.equal(times.length, 3, '2º do par novo');
  });

  test(`T-49 comp. 7: morrer apaga o clique guardado do ${role}`, async (t) => {
    const { host, guest, shooter, shooterId, queue, play, times } = await armed(t, id);
    queue();
    host.game._hostProcessHit('c', shooterId, 999, false, false, 'ak47');
    relay(host, guest);
    assert.equal(player(shooter, shooterId).alive, false);
    play(false, 640, true);
    assert.deepEqual([player(shooter, shooterId).alive, times.length], [true, 1]);
  });

  for (const [loss, lose] of LOSSES) {
    test(`T-49 comp. 7: ${loss} apaga o clique guardado do ${role}`, async (t) => {
      const game = await armed(t, id);
      game.queue();
      lose(game);
      game.play(false, 60);
      assert.deepEqual(game.state(), [1, 1, false]);
    });
  }

  test(`T-49 comp. 8: um clique curto do ${role} na burst_pistol ainda dá 3 tiros sozinho`, async (t) => {
    const { click, play, state } = await armed(t, id, 'burst_pistol');
    click();
    play(false, 30);
    assert.deepEqual(state(), [3, 15, false]);
  });
}

test('T-49 comp. 9: o host aceita os 2 tiros do convidado, mesmo espaçados, e recusa o 3º', async (t) => {
  const { host, click, play, times } = await armed(t, 'b');
  click();
  play(false, 100);
  click();
  assert.equal(times.length, 2);
  host.game._gameTimeMs += 300;
  host.outbox.length = 0;
  host.game._handleIncomingShot('b',
    { type: MSG.SHOT, weaponId: 'double_barrel', origin: { x: 0, y: 1, z: 0 }, pellets: [] });
  assert.equal(sentOf(host, MSG.SHOT).length, 0);
});

test('T-49 Nunca: game.js e weapon.js não citam double_barrel', () => {
  for (const file of ['game.js', 'weapon.js']) {
    assert.ok(!readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8').includes('double_barrel'), file);
  }
});
