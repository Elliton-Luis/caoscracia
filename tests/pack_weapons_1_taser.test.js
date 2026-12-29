// Task 51, comportamento 11: o choque prende o rival por 1 s, no host e no convidado.
// Desde a task 69 o Taser mata: aqui o alvo sobrevive pela Segunda Chance.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../src/game.js';
import { MSG } from '../src/network/protocol.js';
import { both, drive, duel, recorded, ROLES } from './pack_weapons_1_range.js';
import { player, rules, sentOf } from './fake_party_game.js';

// "role" é quem atira o Taser; a vítima é o outro lado, já com o controle do teclado.
async function shock(t, id, { distance = 3, hit = true, saved = true, before = () => {} } = {}) {
  const game = await duel(t, id, 'taser', { distance });
  const { victim, targetId } = game;
  victim.game._setupBindings();
  victim.game.input.isLocked = true;
  if (saved) game.peers.forEach((peer) => rules(peer, 'second_chance'));
  before(game);
  if (hit) game.click();
  const body = player(victim, targetId);
  const shots = () => sentOf(game.host, MSG.SHOT).filter((msg) => msg.shooterId === targetId).length;
  return { ...game, body, shots };
}

for (const [role, id] of ROLES) {
  test(`T-51 comp. 11: o alvo do ${role} não anda, não pula e não atira por 1 s`, async (t) => {
    const game = await shock(t, id);
    assert.equal(game.health(), 1);
    const start = { x: game.body.x, z: game.body.z };
    drive(game.victim, { moveZ: 1, moveX: 1, jump: true, fire: true });
    both(game, 56);
    assert.ok(Math.hypot(game.body.x - start.x, game.body.z - start.z) < 0.05, 'andou');
    assert.ok(game.body.y < 0.05, 'pulou');
    assert.equal(game.shots(), 0);
    drive(game.victim);
    both(game, 14);
    drive(game.victim, { moveZ: 1, fire: true });
    both(game, 30);
    assert.ok(Math.hypot(game.body.x - start.x, game.body.z - start.z) > 0.5, 'continua preso depois de 1 s');
    assert.ok(game.shots() > 0, 'não atira depois de 1 s');
  });

  test(`T-51 comp. 11: o alvo do ${role} não usa habilidade nem arremessa`, async (t) => {
    const game = await shock(t, id, { before: ({ victim, host }) => {
      victim.game._requestWeaponSwitch('melee', 'knife');
      both({ host, guest: victim.game.isHost ? { game: { _fixedUpdate() {}, _onEventMessage() {} }, outbox: [] } : victim }, 40);
    } });
    // O dublê do mundo devolveria undefined para o raio do golpe.
    game.victim.game.world.getSolidMeshesForRay = undefined;
    const world = [];
    game.victim.game.world = recorded(game.victim.game.world, world);
    const sent = [];
    const tryAll = () => {
      game.victim.game.input.onScopeToggle();
      game.victim.game.input.onGrenadePressed(0);
      sent.push(...game.victim.outbox.map((m) => m.msg.type));
      both(game, 1);
    };
    const thrown = () => world.filter((call) => call[0] === 'spawnGrenade').length;
    tryAll();
    assert.equal(sent.filter((type) => type === MSG.MELEE_ATTACK || type === MSG.GRENADE_THROW).length, 0);
    assert.equal(thrown(), 0);
    both(game, 80);
    tryAll();
    assert.ok(sent.includes(MSG.MELEE_ATTACK), 'a habilidade não volta');
    assert.equal(thrown(), 1, 'o arremesso não volta');
  });

  test(`T-51 comp. 11: o alvo do ${role} gira a câmera`, async (t) => {
    const game = await shock(t, id);
    game.victim.game.input.consumeLookDelta = () => ({ dx: 100, dy: 0 });
    const yaw = game.body.yaw;
    Game.prototype._updateLook.call(game.victim.game, 1 / 64);
    assert.notEqual(game.body.yaw, yaw);
  });

  test(`T-51 comp. 11: o alvo do ${role} que está no ar continua a cair`, async (t) => {
    const game = await shock(t, id);
    Object.assign(game.body, { y: 6, grounded: false });
    both(game, 20);
    assert.ok(game.body.y < 5.6, `y = ${game.body.y}`);
  });

  test(`T-51 comp. 11: a tela do alvo do ${role} mostra o choque`, async (t) => {
    const log = [];
    const game = await shock(t, id, { hit: false });
    game.victim.game.ui = recorded(game.victim.game.ui, log);
    const calls = () => new Set(log.map((call) => JSON.stringify(call)));
    both(game, 20);
    // O mesmo golpe com o mesmo nome de arma, também salvo pela Segunda Chance, sem o choque.
    game.host.game._hostProcessHit(id, game.targetId, 1000, false, false, 'taser');
    both(game, 20);
    const usual = calls();
    log.length = 0;
    game.heal();
    delete player(game.host, game.targetId).oddStatus.secondChanceUsed;
    game.click();
    both(game, 20);
    assert.ok([...calls()].some((call) => !usual.has(call)), 'a tela é igual à de um tiro comum');
  });

  test(`T-51 comp. 11: o ${role} vê faíscas no alvo durante o choque`, async (t) => {
    const game = await shock(t, id);
    const world = [];
    game.shooter.game.world = recorded(game.shooter.game.world, world);
    both(game, 10);
    world.length = 0;
    both(game, 30);
    const onTarget = (arg) => arg && Math.abs(arg.z + 3) < 1 && Math.abs(arg.x) < 1 && arg.y > 0;
    assert.ok(world.some((call) => call.slice(1).some(onTarget)), 'nenhum efeito no alvo');
  });

  test(`T-51 tabela: o Taser do ${role} alcança 8,5 m e não 9,8 m`, async (t) => {
    const close = await shock(t, id, { distance: 8.5, saved: false });
    assert.equal(close.health(), 0);
    const far = await shock(t, id, { distance: 9.8, saved: false });
    assert.equal(far.health(), 100);
  });
}
