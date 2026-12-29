// Task 65, "Nunca": mensagens forjadas do convidado "b" contra o host "a" (Corda, Luva e Aspirador).
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPON_GROUPS } from '../src/weapon_groups.js';
import { grenade } from './chaos_laser_range.js';
import { rules } from './fake_party_game.js';
import { capture, MSG, peak, player, ready, seconds, shoot, skill } from './fight_changers_range.js';
import { out, spit, suck, vac } from './fight_changers_vacuum_range.js';

// O host recebe o tiro do convidado com o chumbo trocado.
function forge(game, change) {
  const [host] = game.peers;
  const receive = host.game._onEventMessage.bind(host.game);
  const seen = { count: 0 };
  host.game._onEventMessage = (peerId, msg) => {
    if (msg.type !== MSG.SHOT) return receive(peerId, msg);
    const copy = structuredClone(msg);
    seen.count++;
    Object.assign(copy.pellets[0], change);
    return receive(peerId, copy);
  };
  return { seen, restore: () => { host.game._onEventMessage = receive; } };
}

function assertFinite(game) {
  for (const peer of game.peers) {
    for (const body of peer.game.players.values()) {
      for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz']) {
        assert.ok(Number.isFinite(body[key]), `${key} de ${body.id} em ${peer.id}: ${body[key]}`);
      }
    }
  }
}

// Corda: rival em [0, -6], bloco com a face em x = 14.
const ANCHOR = { x: 14, y: 1.2, z: -6 };
const LEFT = { x: -1, y: 0, z: 0 };
const all = (value) => ({ x: value, y: value, z: value });
const AIR = { x: 7, y: 3, z: -3 };
const NORMALS = [['NaN', all(NaN)], ['texto', 'x'], ['campos em texto', all('1')], ['número enorme', all(1e300)],
  ['infinito', all(Infinity)]];
// true: liga. false: não liga. 'finito': o ponto é uma superfície real; o host pode ligar, mas só nela.
const FORGED = [
  ['controle, o ponto certo', {}, true],
  ...NORMALS.map(([name, hitNormal]) => [`ponto no ar e normal ${name}`, { hitPoint: AIR, hitNormal }, false]),
  ...NORMALS.map(([name, hitNormal]) => [`ponto certo e normal ${name}`, { hitNormal }, 'finito']),
  ['ponto no ar', { hitPoint: AIR, hitNormal: LEFT }, false],
  ['ponto com número enorme', { hitPoint: all(1e300), hitNormal: LEFT }, false],
  ['ponto com NaN', { hitPoint: all(NaN), hitNormal: LEFT }, false],
];

for (const order of ['rival primeiro', 'superfície primeiro']) {
  for (const [name, change, ties] of FORGED) {
    test(`T-65 Nunca: Corda forjada (${order}), ${name}: ${ties === true ? 'liga' : ties || 'sem corda e tudo finito'}`, async (t) => {
      const game = await ready(t, 'b', 'bungee_gun');
      game.wall({ x: [14, 15], z: [-12, 0] });
      const onRival = (wait) => { game.aim(0, 1, -6); shoot(game, wait); };
      const onAnchor = (wait) => {
        game.aim(ANCHOR.x, ANCHOR.y, ANCHOR.z);
        const forged = forge(game, change);
        assert.doesNotThrow(() => shoot(game, wait));
        assert.equal(forged.seen.count, 1, 'o tiro não passou pela falsificação');
        forged.restore();
      };
      // O último tiro não espera: o puxão é medido desde o começo.
      if (order === 'rival primeiro') { onRival(0.7); onAnchor(0); } else { onAnchor(0.7); game.put('a', 0, -6); onRival(0); }
      const top = peak(game, 'a', 0.6);
      assertFinite(game);
      if (ties === true) return assert.ok(top.vx > 4, `controle: não puxou (${top.vx})`);
      if (ties === 'finito') return assert.ok(top.h <= 25.5 && (top.h < 0.2 || top.vx > 0.9 * top.h), `${top.vx}, ${top.vz}`);
      assert.ok(top.h < 0.2, `puxado a ${top.h}`);
      const body = game.body('a');
      assert.ok(Math.hypot(body.x, body.z + 6) < 0.3, `saiu do lugar: ${body.x}, ${body.z}`);
      for (const peer of game.peers) assert.equal(game.rope(peer, body, ANCHOR), false, `corda em ${peer.id}`);
    });
  }
}

// Luva: rival em [0, -5]; o ponto declarado fica fora do corpo dele.
const POINTS = [['controle, o ponto certo', null], ['atrás de quem soca', { x: 0, y: 1, z: 30 }],
  ['à direita', { x: 30, y: 1, z: -5 }], ['à esquerda', { x: -30, y: 1, z: -5 }], ['no céu', { x: 0, y: 500, z: -5 }],
  ['logo ao lado do rival', { x: 2, y: 1, z: -5 }], ['enorme', all(1e300)], ['NaN', all(NaN)], ['texto', 'x']];

for (const [name, hitPoint] of POINTS) {
  test(`T-65 Nunca: Luva com hitPoint ${name}: o arremesso vai de quem soca para o rival`, async (t) => {
    const game = await ready(t, 'b', 'boxing_glove', 5);
    const forged = forge(game, hitPoint === null ? {} : { hitPoint });
    assert.doesNotThrow(() => game.frames(1, { b: { fire: true } }));
    const top = peak(game, 'a', 0.6);
    assert.equal(forged.seen.count, 1, 'o soco não passou pela falsificação');
    assertFinite(game);
    // Ponto que não é número pode ser recusado; se o rival voa, a direção vale do mesmo jeito.
    const real = hitPoint === null || Number.isFinite(hitPoint.x) && Math.abs(hitPoint.x) < 1e6;
    if (!real && top.h < 0.2) return;
    assert.ok(top.h > 25, `não voou: ${top.h}`);
    assert.ok(-top.vz / top.h > 0.95, `direção ${top.vx}, ${top.vz}`);
  });
}

// Aspirador: três granadas no tanque do convidado e a mensagem de cuspe guardada.
async function loaded(t) {
  const game = await vac(t, 'b');
  for (let i = 0; i < 3; i++) {
    grenade(game, { x: 0, y: 1.2, z: -5 }, { id: `g${i}`, wait: 2 });
    suck(game, 1.5);
  }
  assert.equal(out(game).length, 0, 'controle: as granadas não entraram');
  return game;
}

// A mensagem que o botão direito manda, sem entregá-la ao host.
function spitMessage(game) {
  const [host] = game.peers;
  const { log, replay } = capture(game);
  game.frames(20);
  const usual = new Set(log.map((msg) => msg.type));
  const receive = host.game._onEventMessage;
  let message = null;
  host.game._onEventMessage = (peerId, msg) => {
    if (usual.has(msg.type)) return receive(peerId, msg);
    message = structuredClone(msg);
    return undefined;
  };
  skill(game, 'b');
  host.game._onEventMessage = receive;
  assert.ok(message, 'o botão direito não mandou mensagem');
  return () => replay(message);
}

test('T-65 Nunca: cinco pedidos de cuspe no mesmo instante soltam um objeto só (convidado)', async (t) => {
  const game = await loaded(t);
  const send = spitMessage(game);
  for (let i = 0; i < 5; i++) send();
  game.frames(3);
  assert.deepEqual(game.peers.map((peer) => peer.game.world.grenades.size), [1, 1]);
  game.frames(seconds(1.6));
  spit(game);
  assert.equal(out(game).length, 2, 'controle: o tanque não guardou os outros');
});

test('T-65 Nunca: cinco cuspes do host no mesmo instante soltam um objeto só', async (t) => {
  const game = await vac(t, 'a');
  for (let i = 0; i < 3; i++) {
    grenade(game, { x: 0, y: 1.2, z: -5 }, { id: `g${i}`, wait: 2 });
    suck(game, 1.5);
  }
  for (let i = 0; i < 5; i++) game.peers[0].game.input.onScopeToggle();
  game.frames(3);
  assert.equal(out(game).length, 1);
});

const WITHOUT_WEIRD = Object.keys(WEAPON_GROUPS).filter((group) => group !== 'weird');
const BANS = [
  ['controle, sem proibição', () => {}, 1],
  ['categoria desligada na sala', (host) => {
    host.game._weaponGroups = WITHOUT_WEIRD;
    host.game._refreshRoomWeapons();
  }, 0],
  ['arma banida no voto', (host) => host.game._applyChaosEffects([], ['vacuum_gun']), 0],
  ['regra Só na Faca', (host) => rules(host, 'knives_only'), 0],
];
for (const [name, ban, expected] of BANS) {
  test(`T-65 Nunca: ${name}: o pedido de cuspe do convidado solta ${expected}`, async (t) => {
    const game = await loaded(t);
    const send = spitMessage(game);
    const [host] = game.peers;
    ban(host);
    // O host recebe o pedido antes de o convidado saber da proibição.
    assert.doesNotThrow(send);
    assert.equal(host.game.world.grenades.size, expected);
    if (expected) assert.ok(player(host, 'b').alive);
  });
}
