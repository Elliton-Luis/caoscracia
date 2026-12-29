// Task 61: o Bumerangue não tem recarga; só espera voltar à mão.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS } from '../src/config.js';
import { MSG } from '../src/network/protocol.js';
import { UI } from '../src/ui.js';
import { player, sentOf } from './fake_party_game.js';
import { arena, FRAME, recorded, ROLES, seconds, skill } from './pack_weapons_6_range.js';

async function ready(t, id, distance = 10) {
  const game = await arena(t, id, 'boomerang', { distance });
  game.heal(500);
  game.heal(500, 'c');
  game.aim(0, 1.3, -30);
  return game;
}

// O Bumerangue está desenhado na mão de "id", na tela dele.
const inHand = (game, id) => player(game.peerOf(id), id).viewmodelWeapon.visible;
const press = (game, id) => game.peerOf(id).game.input.onScopeToggle();
const damages = (game) => sentOf(game.host, MSG.DAMAGE).filter((msg) => msg.victimId === game.targetId).length;

// Anda até o Bumerangue chegar à mão do dono.
function untilCaught(game, id, step = () => game.frames(1)) {
  // Task 73: quicando, o voo pode durar 6 s.
  for (let i = 0; i < seconds(6.5) && !inHand(game, id); i++) step();
  assert.ok(inHand(game, id), 'não voltou para a mão');
}

// Os dois lados andam e as mensagens chegam "lag.value" quadros depois, nos dois sentidos.
function delayed(game, lag) {
  const { host, guest } = game;
  const queue = [];
  let now = 0;
  return () => {
    now++;
    host.game._fixedUpdate(FRAME);
    guest.game._fixedUpdate(FRAME);
    const due = now + lag.value;
    for (const { msg } of guest.outbox.splice(0)) queue.push([due, () => host.game._onEventMessage('b', msg)]);
    for (; guest.read < host.outbox.length; guest.read++) {
      const { to, except, msg } = host.outbox[guest.read];
      if (to === 'b' || (to === null && except !== 'b')) {
        queue.push([due, () => guest.game._onEventMessage('a', structuredClone(msg))]);
      }
    }
    // Em ordem de envio, como o canal confiável: uma mensagem nunca passa na frente da outra.
    while (queue.length && queue[0][0] <= now) queue.shift()[1]();
  };
}

test('T-61 comp. 1: o Bumerangue não tem recarga', () => {
  assert.equal(WEAPONS.boomerang.skill.cooldown, 0);
});

for (const [role, id] of ROLES) {
  test(`T-61 comp. 1: o ${role} arremessa três vezes seguidas, assim que o Bumerangue chega à mão`, async (t) => {
    const game = await ready(t, id);
    for (let throws = 0; throws < 3; throws++) {
      skill(game, id);
      assert.equal(inHand(game, id), false, `o ${throws + 1}º arremesso não saiu`);
      untilCaught(game, id);
    }
    game.frames(seconds(0.5));
    assert.equal(500 - game.health(), 3 * 68);
  });

  test(`T-61 comp. 2: com o Bumerangue no ar, o botão direito do ${role} não faz nada`, async (t) => {
    const game = await ready(t, id);
    skill(game, id);
    game.frames(4);
    const peer = game.peerOf(id);
    const calls = [];
    peer.game.audio = recorded(peer.game.audio, calls);
    const gestures = t.mock.method(player(peer, id), 'triggerMeleeSwing');
    const sent = peer.outbox.length;
    press(game, id);
    assert.deepEqual([calls.map((call) => call[0]), gestures.mock.callCount(), peer.outbox.length - sent], [[], 0, 0]);
    assert.equal(peer.game._skillCooldowns.get('boomerang') || 0, 0, 'ganhou recarga');
    untilCaught(game, id);
    game.frames(seconds(2.5));
    assert.equal(500 - game.health(), 68, 'houve um segundo voo');
  });

  for (const [how, lose] of [
    ['some em até 6 s', (game) => {
      game.frames(4);
      const remove = game.wall({ x: [-20, 20], z: [-2, -1] });
      untilCaught(game, game.shooter.id);
      remove();
    }],
    // A Bolha é consultada por world.isShielded: ela corta o voo na volta.
    ['é cortado pela Bolha', (game) => {
      const worlds = game.peers.map((peer) => [peer.game.world, peer.game.world.isShielded]);
      for (const [world] of worlds) world.isShielded = () => true;
      untilCaught(game, game.shooter.id);
      for (const [world, original] of worlds) world.isShielded = original;
    }],
  ]) {
    test(`T-61 comp. 3: o Bumerangue do ${role} que ${how} pode ser arremessado logo depois`, async (t) => {
      const game = await ready(t, id);
      skill(game, id);
      lose(game);
      game.frames(2);
      game.heal(500);
      skill(game, id);
      game.frames(seconds(3.3));
      assert.equal(500 - game.health(), 68);
    });
  }

  test(`T-61 comp. 5 e 6: o Muro leva 45 por voo do ${role}, sem dano pelo pedido`, async (t) => {
    const game = await ready(t, id, 25);
    game.put(game.targetId, 20, 0);
    for (const peer of game.peers) Object.assign(peer.game.world, { _geoCache: new Map(), _matCache: new Map() });
    game.host.game.placed.create({ id: 'muro', itemType: 'instant_wall', ownerId: 'c',
      point: { x: 0, y: 0, z: -18 }, yaw: 0, thrownAt: 0 });
    game.frames(1);
    const health = () => game.host.game.placed.items.get('muro').health;
    skill(game, id);
    press(game, id);
    assert.equal(health(), 300, 'o pedido feriu na hora');
    untilCaught(game, id);
    assert.equal(health(), 255);
    skill(game, id);
    untilCaught(game, id);
    assert.equal(health(), 210);
  });

  test(`T-61 comp. 7: o indicador do ${role} mostra pronta com o Bumerangue na mão`, async (t) => {
    const game = await ready(t, id);
    skill(game, id);
    untilCaught(game, id);
    game.frames(2);
    const hud = game.peerOf(id).ui.filter(([name]) => name === 'updateMeleeHud').map(([, rem, cooldown]) => [rem, cooldown]);
    assert.ok(hud.length > 0 && hud.flat().every(Number.isFinite), JSON.stringify(hud.slice(-3)));
    const el = { ammo: {}, reloadWrap: { classList: { add() {} } }, skillState: {}, skillBar: { style: {} } };
    Object.assign(Object.create(UI.prototype), { el }).updateMeleeHud(...hud.at(-1), null);
    assert.deepEqual([el.skillState.textContent, el.skillBar.style.width], ['PRONTA', '100%']);
  });
}

// O segundo arremesso sai assim que o convidado pega; a rede pode ter melhorado e o host ainda ver a volta.
for (const [name, second] of [['150 ms nos dois arremessos', 0.15], ['150 ms no 1º e nenhum no 2º', 0]]) {
  test(`T-61 comp. 4: o arremesso seguinte do convidado fere na ida e na volta, com ${name}`, async (t) => {
    const game = await ready(t, 'b');
    const lag = { value: seconds(0.15) };
    const step = delayed(game, lag);
    press(game, 'b');
    step();
    untilCaught(game, 'b', step);
    lag.value = seconds(second);
    press(game, 'b');
    for (let i = 0; i < seconds(4); i++) step();
    assert.deepEqual([damages(game), 500 - game.health()], [4, 136]);
  });
}

// Pedidos de um convidado modificado: um por quadro, durante "span" segundos.
async function spam(t, distance, span) {
  const game = await ready(t, 'b', distance);
  const forged = { type: MSG.MELEE_ATTACK, attackerId: 'b', weaponId: 'boomerang', isSkill: true,
    origin: { x: 0, y: 1.6, z: 0 }, dir: { x: 0, y: 0, z: -1 }, hits: [] };
  for (let i = 0; i < seconds(span); i++) {
    game.host.game._onEventMessage('b', structuredClone(forged));
    game.frames(1);
  }
  return game;
}

// Arremessos legítimos: um assim que o Bumerangue volta, na mesma janela.
async function legitimate(t, distance, span) {
  const game = await ready(t, 'b', distance);
  for (let i = 0; i < seconds(span); i++) {
    if (inHand(game, 'b')) press(game, 'b');
    game.frames(1);
  }
  return damages(game);
}

test('T-61 comp. 5: pedidos sem parar não ferem mais que arremessos seguidos legítimos', async (t) => {
  const allowed = await legitimate(t, 10, 6);
  const forged = damages(await spam(t, 10, 6));
  assert.ok(forged >= 2 && forged <= allowed, `${forged} acertos; o legítimo dá ${allowed}`);
});

test('T-61 comp. 5: pedidos sem parar não reiniciam o voo no meio', async (t) => {
  // A 21,5 m só o voo inteiro chega.
  const game = await spam(t, 21.5, 3);
  assert.ok(damages(game) >= 2, `${damages(game)} acertos`);
});
