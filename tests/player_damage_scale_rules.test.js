// Task 57: regras de dano, o que não muda, summaries, Recursão e Mapa de Teste.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MAPS, WEAPONS } from '../src/config.js';
import { CRYSTAL_BOSS_ID } from '../src/company.js';
import { HUNTER_ID } from '../src/hunter.js';
import { MSG } from '../src/network/protocol.js';
import { match, player, sentOf } from './fake_party_game.js';
import { arena, seconds, shielded, shrunk } from './pack_weapons_6_range.js';

const damages = (game, id = game.targetId) => sentOf(game.host, MSG.DAMAGE).filter((m) => m.victimId === id).map((m) => m.damage);
const hit = (game, damage, weaponId, { to = game.targetId, isHead = false } = {}) =>
  game.host.game._hostProcessHit(game.shooter.id, to, damage, isHead, to === game.shooter.id, weaponId);

test('T-57 comp. 2: molotov, granada, Cristal e Chão de Lava tiram o dano cheio', async (t) => {
  const game = await arena(t, 'a', 'ak47');
  game.heal(500);
  const { host, targetId } = game;
  const after = (act) => { host.outbox.length = 0; act(); return damages(game)[0]; };
  assert.equal(after(() => {
    host.game._addFirePatch({ id: 'fogo', point: { x: 0, y: 0, z: -6 }, duration: 0.6, shooterId: 'a' });
    game.frames(seconds(1));
  }), 20);
  assert.equal(after(() => {
    host.game.world.spawnGrenade({ id: 'g', shooterId: 'a', grenadeType: 'frag',
      origin: { x: 0, y: 0.9, z: -6 }, velocity: { x: 0, y: 0, z: 0 }, fuse: 0.01 });
    game.frames(2);
  }), 95);
  assert.equal(after(() => {
    host.game.world.company = { step: (dt, world, players, onDamage) => onDamage(players.get(targetId), 38), snapshot: () => null };
    host.game._fixedUpdate(0.01);
    host.game.world.company = null;
  }), 38);
  assert.equal(after(() => { host.game._chaosEffects = { floorIsLava: true }; game.frames(seconds(0.55)); }), 7);
});

test('T-57 comp. 2 e 5: dano em si mesmo fica cheio e o Boleto cobra 25% do dano reduzido', async (t) => {
  const game = await arena(t, 'a', 'ak47');
  hit(game, 40, 'bazooka', { to: 'a' });
  assert.equal(game.health('a'), 60);
  game.host.game._chaosEffects = { bloodDebt: true };
  hit(game, 34, 'ak47');
  assert.equal(game.health('a'), 53.5);
});

test('T-57 comp. 3: a bala mortal da Roleta mata quem tem 500 de vida', async (t) => {
  const game = await arena(t, 'b', 'russian_roulette');
  for (let shot = 0; shot < 6 && game.body().alive; shot++) {
    game.heal(500);
    game.trigger();
    game.frames(seconds(0.9));
  }
  assert.equal(game.body().alive, false);
});

test('T-57 comp. 4: o Escudo de Choque quebra no 6º tiro, pois perde o dano cheio', async (t) => {
  const game = await shielded(t, 'b');
  game.volley(6);
  assert.equal(game.health(), 100);
  game.shoot();
  assert.equal(game.health(), 74);
});

test('T-57 comp. 4: o Cristal perde 34 e o Caçador recua com a força do tiro cheio', async (t) => {
  const game = await arena(t, 'a', 'ak47');
  const calls = [];
  const spot = { x: 0, y: 0, z: -4 };
  Object.assign(game.host.game.world, {
    company: { getTarget: () => spot, hit: (bossId, damage) => calls.push(damage) },
    hunter: { ...spot, repel: (source, force) => calls.push(Number(force.toFixed(2))) },
  });
  for (const hitPlayerId of [CRYSTAL_BOSS_ID, HUNTER_ID]) {
    game.host.game._hostResolveShotDamage('a', WEAPONS.ak47, [{ hitPlayerId, hitZone: 'body', distance: 4 }]);
  }
  assert.deepEqual(calls, [34, 6.46]);
});

test('T-57 comp. 5: dano dobrado e guarda multiplicam o dano já reduzido', async (t) => {
  const game = await arena(t, 'a', 'ak47');
  game.host.game._chaosEffects = { damage: 2 };
  hit(game, 34, 'ak47');
  game.host.game._chaosEffects = {};
  player(game.host, 'b').guard = { until: game.host.game._gameTimeMs + 5000, damageMult: 0.4 };
  hit(game, 34, 'ak47');
  assert.deepEqual(damages(game).map((value) => Number(value.toFixed(2))), [52, 10.4]);
});

test('T-57 comp. 5: o rival encolhido leva 8 do tiro que encolhe e 39 da AK-47', async (t) => {
  const game = await shrunk(t, 'b');
  assert.equal(game.health(), 92);
  game.equip('primary', 'ak47');
  game.frames(30);
  game.aim(0, 0.5, -6);
  game.trigger();
  assert.equal(game.health(), 53);
});

test('T-57 comp. 5: o bônus do Carimbo continua 17 sobre o dano reduzido', async (t) => {
  const game = await arena(t, 'a', 'mark_pistol');
  game.trigger();
  game.frames(30);
  hit(game, 34, 'ak47');
  assert.deepEqual(damages(game), [21, 43]);
});

test('T-57 comp. 6: aviso, placar e roubo de vida usam o dano novo', async (t) => {
  const game = await arena(t, 'a', 'ak47');
  game.host.game._chaosEffects = { lifesteal: 0.5 };
  game.heal(50, 'a');
  player(game.host, 'a').healthRegenTimer = 60;
  game.trigger();
  assert.deepEqual([damages(game), player(game.host, 'a').damageDealt, game.health('a')], [[26], 26, 63]);
});

// Todos os números de cada summary, na ordem. Cadência, munição, alcance e cura não mudam.
const SUMMARY_NUMBERS = {
  smg: '460 8 30', sniper: '31 119 22 51', ak47: '390 26 30', arc_carbine: '26 2', mark_pistol: '10 8 17', revolver: '6 44 77',
  deagle: '7 41 71', pistol9mm: '15 21', uzi: '680 32 11', chainsaw: '17 1.5', knife: '26 113', katana: '35 2.8', axe: '47 2.5',
  sledgehammer: '53 2.6', golden_sword: '34 2.7 59 30', scythe: '38 10', spear: '41 3.8', machete: '50 2.7 65',
  baseball_bat: '46 2.85 59', crowbar: '43 2.55 45', brass_knuckles: '34 56', spring_staff: '27', flamethrower: '9 10.5 80',
  grenade_launcher: '30 6', recursion_launcher: '3 26 2', heavy_mortar: '94 1', crossbow: '55 110 1', railgun: '43 113 4',
  m4a1: '520 20 30', throwing_knives: '29 16', p90: '750 9 50', dmr: '35 64 10', lmg: '520 14 100', m4: '460 22 30',
  lever_rifle: '44 8', compound_bow: '66', saw_launcher: '4 34 5', harpoon: '26 1', gauss: '86 3', famas: '3 3 20 30',
  prism_pistol: '5 27 20', burst_pistol: '3 3 20', flare_pistol: '39', plasma_pistol: '31 1 15', mortar_pistol: '5 1 72',
  flash_pistol: '3 12', levitate_pistol: '5 11', russian_roulette: '6 30', taser: '1 11 1', shrink_pistol: '5 1.5 8',
};
test('T-57 comp. 7: o summary de cada arma mostra o dano novo', () => {
  const shown = Object.keys(SUMMARY_NUMBERS).map((id) =>
    [id, (WEAPONS[id].summary.match(/\d+([.,]\d+)?/g) ?? []).join(' ').replaceAll(',', '.')]);
  assert.deepEqual(Object.fromEntries(shown), SUMMARY_NUMBERS);
});

// Os chumbos arredondam no total do disparo; o contrato não fixa o número por chumbo.
const PELLETS = [['shotgun', /^8x(19|19[.,]5|20) dano · 6$/], ['shorty', /^2 tiros · 8x(21|22) perto · Curta$/],
  ['auto_shotgun', /^Automática · 8x9 dano · 10$/], ['double_barrel', / · 8x(10|10[.,]5|11) cada · 2$/]];
for (const [id, expected] of PELLETS) {
  test(`T-57 comp. 7: o summary de ${id} mostra o dano novo por chumbo`, () => assert.match(WEAPONS[id].summary, expected));
}

// comp. 10: [distância, dano no rival (impacto 34 e duas ondas 16 e 7, ou 15 e 6), dano em quem atirou, sem escala]
for (const [distance, rival, own] of [[3, [26, 12, 5], [14, 6, 6, 4]], [6, [26, 11, 5], [60, 7, 7]]]) {
  test(`T-57 comp. 10: a explosão do Lançador de Recursão a ${distance} m vale 75% no rival`, async (t) => {
    const game = await arena(t, 'a', 'recursion_launcher', { distance });
    game.heal(2000);
    game.aim(0, 1.3, -distance);
    game.trigger();
    game.frames(seconds(6));
    assert.deepEqual([damages(game), damages(game, 'a')], [rival, own]);
  });
}

test('T-57 comp. 10: a Bomba de Recursão utilitária não muda', async (t) => {
  const game = await arena(t, 'a', 'ak47');
  game.heal(2000);
  game.host.game.world.spawnGrenade({ id: 'r', shooterId: 'a', grenadeType: 'recursion',
    origin: { x: 0, y: 0.9, z: -6 }, velocity: { x: 0, y: 0, z: 0 }, fuse: 0.01 });
  game.frames(seconds(3));
  assert.deepEqual(damages(game), [120, 14, 14]);
});

test('T-57 comp. 11: o boneco e o bot do Mapa de Teste levam o dano novo', async (t) => {
  const host = await match(t, { ids: ['a'] });
  host.game._loadMap = function loadRange() { this.mapData = MAPS.shooting_range; };
  host.game._startTestRange({ name: 'x', weaponId: 'ak47' });
  for (const { id } of [MAPS.shooting_range.dummies[0], MAPS.shooting_range.practiceBots[0]]) {
    host.game._hostProcessHit('local-tester', id, 34, false, false, 'ak47');
    assert.equal(player(host, id).health, 74, id);
  }
});
