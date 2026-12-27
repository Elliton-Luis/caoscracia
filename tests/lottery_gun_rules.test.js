// Task 52, comportamentos 2, 4, 5 e 8: aviso só para quem atira, crédito do dano, recargas e Balas Explosivas.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { forced, lottery, relay } from './lottery_gun_range.js';
import { damagesOf, player, rules, sentOf } from './fake_party_game.js';

const NAMES = { bala: 'Bala', sniper: 'Tiro de sniper', chumbo: 'Chumbo de 12', missil: 'Míssil', vento: 'Vento',
  cola: 'Cola', frag: 'Granada', molotov: 'Molotov', flash: 'Flash', smoke: 'Fumaça', impulse: 'Impulso', heal: 'Cura',
  vortex: 'Gravitacional', recursion: 'Recursão', confete: 'Confete' };
const shows = (peer, from, name) => JSON.stringify(peer.ui.slice(from)).includes(name);

test('T-52 comp. 2: só o convidado que atirou lê o nome do efeito', async (t) => {
  const game = await forced(t);
  const { host, guest } = game;
  for (const [effect, name] of Object.entries(NAMES)) {
    const [mine, theirs] = [guest.ui.length, host.ui.length];
    game.inject(game.msg, game.values[effect]);
    relay(host, guest);
    assert.ok(shows(guest, mine, name), `${effect}: o atirador não leu "${name}"`);
    assert.ok(!shows(host, theirs, name), `${effect}: o outro leu "${name}"`);
  }
});

test('T-52 comp. 2: o host que atirou lê o nome e o convidado não', async (t) => {
  const { values } = await forced(t);
  const game = await lottery(t, 'a');
  const [mine, theirs] = [game.host.ui.length, game.guest.ui.length];
  game.roll(values.confete);
  game.click();
  relay(game.host, game.guest);
  assert.ok(shows(game.host, mine, 'Confete'));
  assert.ok(!shows(game.guest, theirs, 'Confete'));
});

// Vida cheia, efeito criado, utilitária parada no alvo e estourada pelo caminho normal.
function strike(game, effect) {
  game.inject(game.msg, game.values[effect]);
  if (!['bala', 'sniper', 'chumbo'].includes(effect)) game.health(100);
  const [grenade] = game.host.game.world.grenades.values();
  if (grenade) game.host.game._hostDetonateGrenade(grenade, { x: 0, y: 0.2, z: -3 });
  game.step(64, () => game.render(game.host));
  return sentOf(game.host, MSG.DAMAGE).filter((msg) => msg.victimId === 'c');
}

test('T-52 comp. 4: o dano de cada efeito é do atirador, com a arma Loteria', async (t) => {
  const game = await forced(t);
  for (const effect of ['bala', 'sniper', 'chumbo', 'missil', 'frag', 'molotov', 'vortex', 'recursion']) {
    const damages = strike(game, effect);
    assert.ok(damages.length > 0, `${effect}: sem dano`);
    for (const damage of damages) assert.deepEqual([damage.attackerId, damage.weaponName], ['b', 'Loteria'], effect);
  }
});

test('T-52 comp. 4: a eliminação pelo míssil dá o ponto e mostra a Loteria', async (t) => {
  const game = await forced(t);
  strike(game, 'missil');
  assert.equal(player(game.host, 'b').kills, 1);
  const death = sentOf(game.host, MSG.DEATH).find((msg) => msg.victimId === 'c');
  assert.equal(death?.weaponName, 'Loteria');
});

test('T-52 comp. 5: a granada e o molotov sorteados não gastam a recarga do jogador', async (t) => {
  const game = await forced(t);
  const { host, guest } = game;
  for (const effect of ['frag', 'molotov']) {
    game.inject(game.msg, game.values[effect]);
    relay(host, guest);
  }
  assert.deepEqual([guest.game._grenadeCooldowns.frag, guest.game._grenadeCooldowns.molotov], [0, 0]);
  for (const effect of ['frag', 'molotov']) {
    game.clear();
    guest.game._throwGrenade(effect);
    relay(host, guest);
    assert.equal(game.log().spawnGrenade.length, 1, `o host recusou ${effect}`);
  }
});

test('T-52 comp. 5: um tiro empurra a granada sorteada como as outras', async (t) => {
  const game = await forced(t);
  const { host } = game;
  game.inject(game.msg, game.values.frag);
  const [id] = host.game.world.grenades.keys();
  player(host, 'a').setWeaponModel('ak47');
  host.game._handleIncomingShot('a', { type: MSG.SHOT, weaponId: 'ak47', origin: { x: 20, y: 1.6, z: 20 },
    pellets: [{ hitPoint: { x: 0, y: 1.6, z: -1 }, hitGrenadeId: id, distance: 5 }] });
  assert.ok(sentOf(host, MSG.GRENADE_PUSH).length > 0);
});

test('T-52 comp. 8: Balas Explosivas muda a bala e não muda o míssil nem o confete', async (t) => {
  const game = await forced(t);
  game.stand('a', 1.2, -3);
  const splashed = (effect) => {
    game.health(100, 'a');
    game.inject(game.msg, game.values[effect]);
    return damagesOf(game.host, 'Loteria').some((msg) => msg.victimId === 'a');
  };
  const rocket = () => {
    game.inject(game.msg, game.values.missil);
    const [{ speed, splashRadius, damage }] = game.log().spawnRocket[0];
    return [speed, splashRadius, damage];
  };
  assert.equal(splashed('bala'), false);
  for (const peer of game.peers) rules(peer, 'explosive_shots', 'infinite_ammo');
  assert.equal(splashed('bala'), true);
  assert.equal(splashed('confete'), false);
  assert.deepEqual(rocket(), [75.6, 4.5, 136]);
});
