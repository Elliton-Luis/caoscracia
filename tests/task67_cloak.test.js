// Task 67, comportamentos 9 a 12, 14 e 15: camuflagem. "me" usa; "observer" é o outro, a 6 m.
import assert from 'node:assert/strict';
import test from 'node:test';
import { equip } from './fight_changers_range.js';
import { cloaked, draw, drawOwn, player, ROLES, run, seconds, setAll } from './task67_range.js';

const gameOwn = (game) => player(game.mine, game.me);

for (const [role, id] of ROLES) {
  test(`T-67 comp. 9: o outro não vê nada do ${role} camuflado: corpo, arma e nome`, async (t) => {
    const game = await cloaked(t, id);
    assert.ok(game.shown > 5, `controle: ${game.shown} peças`);
    assert.equal(game.seen(), 0);
    const person = player(game.observer, game.me);
    assert.equal(Boolean(person.nameTag?.visible && person.meshGroup.visible), false);
  });

  test(`T-67 comp. 10: nenhum quadro mostra o ${role} camuflado que anda, pula, agacha, apanha e muda de tamanho`, async (t) => {
    const game = await cloaked(t, id);
    const { host } = game;
    const acts = [
      ['corre', { moveZ: 1, sprint: true }], ['pula', { jump: true, manualJump: true }], ['agacha', { crouch: true }],
      ['leva tiro', {}, () => host.game._hostProcessHit(game.targetId, game.me, 10, false, false, 'ak47')],
      ['encolhe', {}, () => host.game._emitOddWeaponEffect({ kind: 'shrink', targetId: game.me, durationMs: 3000 })],
      ['regra nova', {}, () => game.peers.forEach((peer) => peer.game._applyChaosEffects(['big_head']))],
    ];
    const flickers = [];
    for (const [name, held, act = () => {}] of acts) {
      act();
      for (let i = 0; i < 12; i++) {
        game.frames(1, { [game.me]: held });
        run(game.observer, 20);
        draw(game.observer);
        if (game.seen()) flickers.push(`${name} (quadro ${i})`);
      }
    }
    assert.ok(host.game.players.get(game.me).health < 100, 'controle: o tiro não chegou');
    assert.deepEqual(flickers, []);
  });

  test(`T-67 comp. 11: a fumaça da ativação do ${role} só aparece para quem se camufla`, async (t) => {
    const game = await cloaked(t, id, { activate: false });
    const puffs = game.peers.map(() => 0);
    game.peers.forEach((peer, i) => { peer.game.world.addSmokePuff = () => { puffs[i]++; }; });
    game.use();
    const mine = game.peers.indexOf(game.mine);
    assert.ok(puffs[mine] > 0, 'quem usa perdeu o próprio aviso');
    assert.equal(puffs[1 - mine], 0, 'o outro viu a fumaça');
  });

  test(`T-67 comp. 12: o ${role} camuflado não vê a própria arma, e o tempo continua no HUD`, async (t) => {
    const game = await cloaked(t, id, { activate: false });
    const view = () => {
      run(game.mine, 50);
      drawOwn(game.mine);
      let count = 0;
      gameOwn(game).viewmodel.traverseVisible((object) => { if (object.isMesh) count++; });
      return gameOwn(game).viewmodel.visible ? count : 0;
    };
    assert.ok(view() > 0, 'controle: sem arma na mão');
    game.use();
    const start = game.mine.ui.length;
    for (let i = 0; i < 6; i++) {
      game.frames(4);
      assert.equal(view(), 0, `arma à vista no passo ${i}`);
    }
    const told = game.mine.ui.slice(start).some(([name, label]) => name === 'updateWeapon' && /INVIS/.test(String(label)));
    assert.ok(told, 'o HUD perdeu o tempo');
  });

  for (const [event, happen] of [
    ['trocar de arma', (game) => {
      setAll(game, game.me, { weaponSwitchReadyAt: 0 });
      equip(game, game.me, 'primary', 'ak47');
      game.put(game.me, 0, 0);
    }],
    ['acabar o tempo', (game) => game.frames(seconds(10.5))],
    ['morrer e renascer', (game) => {
      game.kill(game.me);
      game.frames(seconds(12));
      game.put(game.me, 0, 0);
    }],
  ]) {
    test(`T-67 comp. 14: ${event} devolve o ${role} inteiro à tela do outro e a arma à própria`, async (t) => {
      const game = await cloaked(t, id);
      assert.equal(game.seen(), 0, 'controle: não sumiu');
      happen(game);
      game.step(10);
      game.step(10);
      assert.ok(game.seen() >= game.shown - 3, `${game.seen()} de ${game.shown} peças`);
      run(game.mine, 50);
      drawOwn(game.mine);
      assert.equal(gameOwn(game).viewmodel.visible, true);
    });
  }

  test(`T-67 comp. 15: o tiro continua a acertar o ${role} camuflado`, async (t) => {
    const game = await cloaked(t, id);
    equip(game, game.targetId, 'primary', 'ak47');
    game.heal(100, game.me);
    game.aim(0, 1, 0, game.targetId);
    game.step(2, { [game.targetId]: { fire: true } });
    game.step(5);
    assert.ok(game.health(game.me) < 100, 'não acertou');
  });
}
