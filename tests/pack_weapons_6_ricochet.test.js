// Task 56, comportamento 6 com Sinuca de Bala: o Escudo decide pelo lado de onde cada chumbo chega de verdade.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { rules } from './fake_party_game.js';
import { ROLES, shielded } from './pack_weapons_6_range.js';

// Rival em (0, -6) de frente para +z. Parede a 3 m das costas dele, com a face em z = -9.
async function table(t, id) {
  const game = await shielded(t, id);
  for (const peer of game.peers) rules(peer, 'pinball');
  return game;
}

const BACK_WALL = { x: [-6, 6], z: [-10, -9] };
// Atirador em (-4, 0): o quique em (-1, -9) leva a bala às costas do rival; a reta passa a 2 m dele.
const SHOOTER = { x: -4, z: 0 };
const direct = { hitPoint: { x: 0, y: 1, z: -5.7 }, hitPlayerId: 'a', isHead: false, hitZone: 'body', distance: 7 };
const bounced = { hitPoint: { x: 0, y: 1, z: -6.3 }, hitPlayerId: 'a', isHead: false, hitZone: 'body', distance: 12.6,
  bouncePoints: [{ x: -1, y: 1.15, z: -9 }] };

// Injeta o tiro pronto do convidado "b" no host e devolve a vida que o host "a" perdeu.
function inject(game, weaponId, pellets, origin) {
  game.heal();
  game.host.game._gameTimeMs += 3000;
  game.host.game._onEventMessage('b', structuredClone({ type: MSG.SHOT, shooterId: 'b', weaponId, origin, pellets }));
  return 100 - game.health('a');
}

test('T-56 Nunca: o quique forjado atrás do Escudo não fura a proteção da frente', async (t) => {
  const game = await table(t, 'b');
  // Não há parede nenhuma no ponto do quique.
  const forged = { ...direct, bouncePoints: [{ x: 0, y: 1, z: -9 }] };
  assert.equal(inject(game, 'ak47', [forged], { x: 0, y: 1.6, z: 0 }), 0);
});

for (const [role, id] of ROLES) {
  test(`T-56 comp. 6: o quique verdadeiro do ${role} que chega pelas costas fere`, async (t) => {
    const game = await table(t, id);
    game.wall(BACK_WALL);
    game.put(id, SHOOTER.x, SHOOTER.z);
    game.aim(0, 1, -12);
    game.trigger();
    assert.ok(game.shots()[0].pellets[0].bouncePoints?.length > 0, 'não quicou');
    assert.ok(game.health() < 100, 'o Escudo parou uma bala que veio pelas costas');
  });
}

for (const [order, mix] of [['primeiro os diretos', [direct, direct, bounced, bounced]],
  ['primeiro os que quicam', [bounced, bounced, direct, direct]]]) {
  test(`T-56 comp. 6: na escopeta com ricochete o Escudo decide chumbo a chumbo (${order})`, async (t) => {
    const game = await table(t, 'b');
    game.wall(BACK_WALL);
    game.put('b', SHOOTER.x, SHOOTER.z);
    game.equip('primary', 'shotgun');
    game.frames(30);
    const origin = { x: SHOOTER.x, y: 1.6, z: SHOOTER.z };
    const fromBehind = inject(game, 'shotgun', [bounced, bounced], origin);
    assert.ok(fromBehind > 0, 'os chumbos pelas costas não feriram');
    assert.equal(inject(game, 'shotgun', [direct, direct], origin), 0, 'os chumbos de frente feriram');
    assert.equal(inject(game, 'shotgun', mix, origin), fromBehind);
  });
}
