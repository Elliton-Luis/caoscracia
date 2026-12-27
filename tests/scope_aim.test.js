// Task 48: arte da Sniper, dois níveis de zoom e mira que anda com tiro. Game, luneta e mensagens reais.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { WEAPONS } from '../src/config.js';
import { MSG } from '../src/network/protocol.js';
import { idleInput } from './fake_party_game.js';
import { near, setup } from './scope_aim_peer.js';

const HIP_FOV = 75;
const offset = (fov) => (0.07 * fov * Math.PI) / 180;
test('T-48 comp. 4 e 8: o botão percorre nível 1, nível 2 e sem mira, com a luneta nos dois', async (t) => {
  const s = await setup(t);
  for (const [id, first, second] of [['sniper', 26, 11], ['dmr', 40, 20]]) {
    s.hold(id);
    assert.equal(WEAPONS[id].zoomFov, second);
    for (const [fov, on] of [[first, true], [second, true], [HIP_FOV, false], [first, true]]) {
      s.aim();
      assert.deepEqual([s.fov(), s.scoped(), s.local.isAiming], [fov, on, on], id);
    }
    s.aim(2);
  }
});

test('T-48 comp. 5: arma sem luneta só liga e desliga a mira', async (t) => {
  const s = await setup(t);
  s.hold('ak47'); for (const fov of [52, HIP_FOV, 52]) {
    s.aim();
    assert.deepEqual([s.fov(), s.scoped()], [fov, false]);
  }
});

test('T-48 comp. 6: no nível 2 a sensibilidade é a do nível 1 vezes zoomFov/adsFov', async (t) => {
  const s = await setup(t); s.game.settings.adsSensitivity = 1.5;
  for (const [id, ratio] of [['sniper', 11 / 26], ['dmr', 20 / 40]]) {
    s.hold(id);
    s.aim();
    const first = s.turn();
    s.aim();
    near(s.turn() / first, ratio, id);
    s.aim();
  }
});

test('T-48 comp. 7: sair da mira no nível 2 tira a luneta e a próxima mira volta ao nível 1', async (t) => {
  const exits = {
    recarregar: (s) => { s.game.weapon.ammo = 2; s.game.input.onReloadPressed(); s.wait(3200); },
    trocar: (s) => { s.hold('ak47'); s.hold('sniper'); },
    morrer: (s) => { s.shot({ damage: 999 }); s.wait(9000); assert.equal(s.local.alive, true); s.hold('sniper'); },
    pausar: (s) => { s.game.input.onLockChange(false); s.wait(200); assert.equal(s.scoped(), false); s.game.input.onLockChange(true); },
    acabar: (s) => { s.game._hostEndMatch(); assert.equal(s.scoped(), false); s.game._matchEnded = false; s.wait(200); },
  };
  for (const [name, leave] of Object.entries(exits)) {
    await t.test(name, async (t2) => {
      const s = await setup(t2);
      s.hold('sniper');
      s.aim(2);
      leave(s);
      s.wait(500);
      assert.deepEqual([s.scoped(), s.local.isAiming, s.fov()], [false, false, HIP_FOV]);
      s.aim();
      assert.equal(s.fov(), 26);
    });
  }
});

test('T-48 comp. 7: atirar no nível 2 não muda o nível', async (t) => {
  const s = await setup(t);
  s.hold('sniper');
  s.aim(2);
  const ammo = s.game.weapon.ammo;
  s.game.input.getMoveInput = () => ({ ...idleInput(), fire: true });
  s.wait(100);
  s.game.input.getMoveInput = idleInput;
  s.wait(2500);
  assert.equal(s.game.weapon.ammo, ammo - 1);
  assert.deepEqual([s.scoped(), s.fov()], [true, 11]);
});

for (const guest of [false, true]) {
  test(`T-48 comp. 9, 10, 14: tiro anda 7% do campo de visão para um lado sorteado (${guest ? 'convidado' : 'host'})`, async (t) => {
    const s = await setup(t, { guest });
    for (const [id, clicks, fov] of [['sniper', 1, 26], ['sniper', 2, 11], ['dmr', 1, 40], ['dmr', 2, 20]]) {
      s.hold('ak47');
      s.hold(id);
      s.aim(clicks);
      const { pitch } = s.local;
      s.roll.value = 0.49;
      const one = s.moved();
      s.roll.value = 0.51;
      const other = s.moved();
      near(Math.abs(one), offset(fov), `${id} nível ${clicks}`);
      near(other, -one, `${id} lado oposto`);
      const { yaw } = s.local;
      s.wait(2000);
      assert.deepEqual([s.local.yaw, s.local.pitch], [yaw, pitch]);
    }
  });
}

test('T-48 comp. 11: o desvio é gradual, dura 0,1 s e acaba no valor exato', async (t) => {
  const s = await setup(t);
  s.hold('sniper');
  s.aim();
  const { yaw } = s.local;
  s.shot();
  s.wait(40);
  const partial = Math.abs(s.local.yaw - yaw);
  s.wait(40);
  const later = Math.abs(s.local.yaw - yaw);
  s.wait(40);
  assert.ok(partial > 0 && partial < later && later < offset(26), `${partial} ${later}`);
  near(Math.abs(s.local.yaw - yaw), offset(26));
});

test('T-48 comp. 11: tirar a mira no meio descarta o resto do desvio', async (t) => {
  const s = await setup(t);
  s.hold('sniper');
  s.aim();
  s.shot();
  s.wait(40);
  const { yaw } = s.local;
  s.game.input.onScopeToggle();
  s.game.input.onScopeToggle();
  s.wait(500);
  s.aim();
  assert.equal(s.local.yaw, yaw);
});

test('T-48 comp. 12: outro desvio só começa 0,25 s depois do fim do anterior', async (t) => {
  const s = await setup(t);
  s.hold('sniper');
  s.aim();
  const { yaw } = s.local;
  s.shot();
  s.wait(300);
  s.shot();
  s.wait(40);
  near(Math.abs(s.local.yaw - yaw), offset(26), 'tiro a 0,3 s');
  s.wait(60);
  s.shot();
  s.wait(300);
  near(Math.abs(s.local.yaw - yaw), 2 * offset(26), 'tiro a 0,4 s');
});

test('T-48 comp. 13 e Nunca: dano que não é tiro em quem mira com luneta não move a mira', async (t) => {
  const ignored = {
    granada: (s) => s.shot({ weapon: null, name: 'Granada' }), recursao: (s) => s.shot({ weapon: null, name: 'Bomba de Recursão' }),
    'evento de caos': (s) => s.shot({ weapon: null, name: 'Chão de Lava' }),
    'arma branca': (s) => s.shot({ weapon: 'knife' }),
    'si mesmo': (s) => s.shot({ by: 'a', self: true }),
    'dívida de sangue': (s) => s.shot({ by: 'a', self: true, weapon: null, name: 'Boleto de Sangue' }),
    'evento sem atacante': (s) => s.message({ attackerId: null, weaponId: '', weaponName: 'Chefe' }),
    'fora de WEAPONS': (s) => s.message({ weaponId: 'meteor' }),
    'dano zero': (s) => s.message({ damage: 0, health: 100 }),
    'outro jogador': (s) => s.shot({ by: 'a', to: 'b' }),
    'tiro que mata': (s) => s.message({ damage: 100, health: 0 }),
  };
  for (const [name, hurt] of Object.entries(ignored)) {
    await t.test(name, async (t2) => {
      const s = await setup(t2);
      s.hold('sniper');
      s.aim();
      const { yaw } = s.local;
      hurt(s);
      s.wait(300);
      assert.equal(s.local.yaw, yaw);
      s.local.health = 100;
      near(Math.abs(s.moved()), offset(26), 'controle: um tiro move');
    });
  }
});

test('T-48 Nunca: sem mirar, ou com arma sem luneta, o tiro não move a mira nem mostra a luneta', async (t) => {
  const s = await setup(t);
  s.hold('sniper');
  assert.equal(s.moved(), 0, 'sem mirar');
  assert.equal(s.scoped(), false);
  s.aim(3);
  assert.equal(s.moved(), 0, 'depois de tirar a mira'); s.hold('ak47');
  s.aim();
  assert.equal(s.moved(), 0, 'arma sem luneta');
  assert.equal(s.scoped(), false);
});

test('T-48 comp. 14: o desvio não cria mensagem nem campo novo na rede', async (t) => {
  const s = await setup(t, { guest: true });
  s.hold('sniper');
  s.aim();
  const sent = s.peer.outbox.length;
  s.shot();
  assert.deepEqual(s.peer.outbox.slice(sent), []);
  assert.deepEqual(Object.keys(s.host.outbox.findLast(({ msg }) => msg.type === MSG.DAMAGE).msg).sort(), ['attackerDamageDealt',
    'attackerId', 'damage', 'health', 'isHead', 'swapPos', 'type', 'victimId', 'weaponId', 'weaponName']);
});

test('T-48 Nunca: src/game.js não cita sniper nem dmr pelo id', () => {
  const source = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /['"`](sniper|dmr)['"`]/);
});
