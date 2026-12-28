// Task 57: dano de arma contra outro jogador vale 75%, arredondado, com mínimo de 1.
// As regras, o que não muda e os summaries ficam em player_damage_scale_rules.test.js.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { player, sentOf } from './fake_party_game.js';
import { lottery } from './lottery_gun_range.js';
import { arena, face, ROLES, seconds, skill } from './pack_weapons_6_range.js';

const damages = (game, id = game.targetId) => sentOf(game.host, MSG.DAMAGE).filter((m) => m.victimId === id).map((m) => m.damage);
const hit = (game, damage, weaponId, { to = game.targetId, isHead = false } = {}) =>
  game.host.game._hostProcessHit(game.shooter.id, to, damage, isHead, to === game.shooter.id, weaponId);
async function ready(t, id, weaponId, options) {
  const game = await arena(t, id, weaponId, options);
  game.heal(500);
  return game;
}

// [arma, distância, altura da mira, dano esperado do primeiro acerto]
const SHOTS = [
  ['ak47', 6, 1, 26], ['shotgun', 3, 1, 156], ['revolver', 6, 1.7, 77], ['bazooka', 6, 1, 102], ['grenade_launcher', 6, 1.3, 30],
  ['mortar_pistol', 6, 1, 72], ['saw_launcher', 6, 1, 34], ['sniper', 6, 1, 31], ['railgun', 6, 1, 43],
  // comp. 9: a cabeça da Sniper e da Railgun não usa a escala.
  ['sniper', 6, 1.7, 119], ['railgun', 6, 1.7, 113],
];
for (const [role, id] of ROLES) {
  for (const [weaponId, distance, y, damage] of SHOTS) {
    test(`T-57 comp. 1, 8 e 9: ${weaponId} do ${role} na altura ${y} tira ${damage}`, async (t) => {
      const game = await ready(t, id, weaponId, { distance });
      game.aim(0, y, -distance);
      game.trigger();
      game.frames(seconds(0.6));
      assert.equal(damages(game)[0], damage);
    });
  }
  test(`T-57 comp. 8: o convidado e o host veem a mesma vida depois do tiro do ${role}`, async (t) => {
    const game = await arena(t, id, 'ak47');
    game.trigger();
    game.frames(2);
    assert.deepEqual(game.peers.map((peer) => player(peer, game.targetId).health), [74, 74]);
  });
}

// [nome, arma branca, rival de costas, usa a habilidade, altura da mira, vida tirada]
const STRIKES = [
  ['golpe de faca', 'knife', false, false, 1, 26], ['facada nas costas', 'knife', true, false, 1, 113],
  ['faca na cabeça', 'knife', false, false, 1.7, 100], ['Bote nas costas', 'knife', true, true, 1, 113],
  ['katana na cabeça', 'katana', false, false, 1.7, 75], ['Corte Relâmpago', 'katana', false, true, 1, 58],
  ['corte e 3 sangramentos da pizza', 'pizza_cutter', false, true, 1, 30],
  ['golpe do Escudo', 'riot_shield', false, false, 1, 23], ['Investida do Escudo', 'riot_shield', false, true, 1, 30],
];
for (const [name, weaponId, fromBehind, useSkill, y, lost] of STRIKES) {
  test(`T-57 comp. 1 e 9: ${name} tira ${lost}`, async (t) => {
    const game = await ready(t, 'b', 'ak47');
    game.put('b', 0, -4.4);
    face(game, game.targetId, fromBehind ? 0 : Math.PI);
    game.equip('melee', weaponId);
    game.frames(30);
    game.aim(0, y, -6);
    if (useSkill) skill(game, 'b');
    else game.trigger();
    game.frames(seconds(2));
    assert.equal(500 - game.health(), lost);
  });
}

test('T-57 comp. 9: só o acerto especial com 100 ou mais das três armas escapa da escala', async (t) => {
  const game = await ready(t, 'a', 'ak47');
  hit(game, 100, 'sniper', { isHead: true });
  hit(game, 99, 'sniper', { isHead: true });
  hit(game, 119, 'sniper');
  hit(game, 147, 'crossbow', { isHead: true });
  assert.deepEqual(damages(game), [100, 74, 89, 110]);
});

test('T-57 comp. 1: Bumerangue (34 na ida e na volta), Loteria (26), Morteiro pesado (94) e mínimo 1', async (t) => {
  const game = await ready(t, 'b', 'boomerang', { distance: 10 });
  game.aim(0, 1.3, -30);
  skill(game, 'b');
  game.frames(seconds(3.3));
  hit(game, 125, 'heavy_mortar');
  hit(game, 0.5, 'ak47');
  assert.deepEqual(damages(game), [34, 34, 94, 1]);
  const raffle = await lottery(t);
  raffle.inject(raffle.request(), 0.01);
  assert.equal(player(raffle.host, 'c').health, 474);
});
