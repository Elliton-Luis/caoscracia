// Task 56, comportamentos 1 e 3: o tamanho, o dano e as telas da Pistola Encolhedora.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { connect, deliver, player, rules, sentOf } from './fake_party_game.js';
import { arena, eye, height, ROLES, seconds, shrunk } from './pack_weapons_6_range.js';

const half = (value, normal, label = '') => assert.ok(Math.abs(value / normal - 0.5) < 0.06, `${label} ${value} de ${normal}`);
const full = (value, normal, label = '') => assert.ok(Math.abs(value / normal - 1) < 0.06, `${label} ${value} de ${normal}`);

for (const [role, id] of ROLES) {
  test(`T-56 comp. 1 e 3: o rival do ${role} fica com metade do corpo e dos olhos, em todas as telas`, async (t) => {
    const game = await shrunk(t, id);
    assert.equal(game.health(), 90);
    for (const [peer, normal] of game.before) half(height(peer, game.targetId), normal, peer.id);
    half(eye(game.peerOf(game.targetId), game.targetId), 1.6, 'olhos');
  });

  test(`T-56 comp. 1: o rival encolhido pelo ${role} volta ao normal aos 5 s`, async (t) => {
    const game = await shrunk(t, id);
    game.frames(seconds(4.3));
    for (const [peer, normal] of game.before) half(height(peer, game.targetId), normal, peer.id);
    game.frames(seconds(1));
    for (const [peer, normal] of game.before) full(height(peer, game.targetId), normal, peer.id);
    full(eye(game.peerOf(game.targetId), game.targetId), 1.6, 'olhos');
  });

  test(`T-56 comp. 1: o 2º acerto do ${role} recomeça os 5 s sem encolher mais`, async (t) => {
    const game = await shrunk(t, id);
    game.frames(seconds(2.5));
    game.aim(0, 0.5, -6);
    game.trigger();
    game.frames(seconds(4));
    for (const [peer, normal] of game.before) half(height(peer, game.targetId), normal, peer.id);
    game.frames(seconds(1.5));
    for (const [peer, normal] of game.before) full(height(peer, game.targetId), normal, peer.id);
  });

  test(`T-56 comp. 1: o tiro no encolhido pelo ${role} tira 1,5x, e a área de acerto encolhe`, async (t) => {
    const game = await shrunk(t, id);
    game.equip('primary', 'ak47');
    game.frames(20);
    game.heal();
    // Desenha o rival: sem isso as caixas de acerto ficam com a matriz do tamanho normal.
    height(game.shooter, game.targetId);
    game.aim(0, 1.4, -6);
    game.trigger();
    assert.equal(game.health(), 100, 'acertou acima da cabeça pequena');
    game.frames(20);
    game.aim(0, 0.5, -6);
    game.trigger();
    assert.equal(game.health(), 49);
  });

  test(`T-56 comp. 3: o encolhido pelo ${role} soma com o Cabeção de Balão`, async (t) => {
    const game = await arena(t, id, 'shrink_pistol');
    for (const peer of game.peers) rules(peer, 'big_head');
    const normal = height(game.shooter, game.targetId, 'head');
    game.trigger();
    game.frames(20);
    half(height(game.shooter, game.targetId, 'head'), normal, 'cabeça');
  });

  test(`T-56 comp. 3: o encolhido pelo ${role} também agacha`, async (t) => {
    const game = await shrunk(t, id);
    game.frames(40, { [game.targetId]: { crouch: true } });
    half(eye(game.peerOf(game.targetId), game.targetId), 1.05, 'olhos agachado');
  });

  for (const [event, happen] of [
    ['morrer e renascer', (game) => { game.kill(game.targetId); game.frames(seconds(12)); }],
    ['trocar de mapa', (game) => { game.changeMap(); game.frames(20); }],
  ]) {
    test(`T-56 comp. 2 e Nunca: ${event} devolve o tamanho ao rival do ${role}`, async (t) => {
      const game = await shrunk(t, id);
      happen(game);
      assert.equal(player(game.host, game.targetId).alive, true);
      for (const [peer, normal] of game.before) full(height(peer, game.targetId), normal, peer.id);
      full(eye(game.peerOf(game.targetId), game.targetId), 1.6, 'olhos');
    });
  }

  test(`T-56 comp. 10: o ${role} com munição infinita não recarrega a Encolhedora`, async (t) => {
    const game = await arena(t, id, 'shrink_pistol');
    for (const peer of game.peers) rules(peer, 'infinite_ammo');
    for (let i = 0; i < 4; i++) { game.trigger(); game.frames(seconds(1.4)); }
    assert.equal(game.shots().length, 4);
  });

  test(`T-56 comp. 10: o ${role} atordoado não encolhe ninguém`, async (t) => {
    const game = await arena(t, id, 'shrink_pistol');
    for (const peer of game.peers) player(peer, id).oddStatus.stun = Number.MAX_SAFE_INTEGER;
    game.trigger();
    game.frames(20);
    assert.equal(game.health(), 100);
    assert.equal(sentOf(game.host, MSG.SHOT).length, 0);
  });
}

test('T-56 comp. 3: quem entra no meio vê o rival pequeno', async (t) => {
  const game = await shrunk(t, 'a');
  const late = await connect(t, game.host, 'd');
  deliver(game.host, late);
  half(height(late, 'b'), game.before.get(game.host), 'na tela de quem entrou');
});

test('T-56 Nunca: o convidado não decide que encolheu alguém', async (t) => {
  const game = await arena(t, 'b', 'shrink_pistol');
  const normal = height(game.guest, 'a');
  for (const kind of ['shrink', 'shrunk']) {
    game.host.game._onEventMessage('b', { type: MSG.WEAPON_EFFECT, kind, targetId: 'a', playerId: 'a',
      shooterId: 'b', weaponId: 'shrink_pistol', durationMs: 5000 });
  }
  game.frames(20);
  full(eye(game.host, 'a'), 1.6, 'olhos do host');
  full(height(game.guest, 'a'), normal, 'na tela do convidado');
});
