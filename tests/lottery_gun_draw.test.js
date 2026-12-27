// Task 52, comportamentos 1 e 3 e a tabela: pesos, dados originais, mira, um efeito por clique, sem projétil dobrado.
import assert from 'node:assert/strict';
import test from 'node:test';
import { forced, GRENADE_IDS, lottery, relay, ROCKET_IDS, survey, WEIGHTS } from './lottery_gun_range.js';
import { player } from './fake_party_game.js';

test('T-52 comp. 1 e tabela: os pesos valem e cada pedido produz no máximo um efeito', async (t) => {
  const game = await lottery(t);
  assert.deepEqual(survey(game, game.request()).counts, WEIGHTS);
});

const flat = ({ x, z }) => [x, z].map((n) => Math.round(n / Math.hypot(x, z) * 10) / 10);

test('T-52 comp. 1: míssil, vento e cola usam os dados originais e saem na mira', async (t) => {
  const game = await forced(t);
  const side = game.request({ x: 3, y: 1.6, z: -3 });
  const expected = { missil: [75.6, 4.5, 136, 0], vento: [42, 6, 0, 0], cola: [48, 3.8, 0, 1.2] };
  for (const effect of ROCKET_IDS) {
    assert.equal(game.inject(side, game.values[effect]), effect);
    const [rocket] = game.log().spawnRocket[0];
    assert.deepEqual([rocket.speed, rocket.splashRadius, rocket.damage, rocket.gravity || 0], expected[effect], effect);
    assert.deepEqual([rocket.shooterId, ...flat(rocket.direction)], ['b', 0.7, -0.7], effect);
  }
});

test('T-52 comp. 1: cada utilitária sai na mira, do convidado, com o pavio original', async (t) => {
  const game = await forced(t);
  const side = game.request({ x: 3, y: 1.6, z: -3 });
  const fuses = { frag: 2, molotov: 3, flash: 1.35, smoke: 1.25, impulse: 1.05, heal: 1.15, vortex: 1.45, recursion: 1.9 };
  for (const effect of GRENADE_IDS) {
    assert.equal(game.inject(side, game.values[effect]), effect);
    const [grenade] = game.log().spawnGrenade[0];
    assert.deepEqual([grenade.shooterId, grenade.fuse, ...flat(grenade.velocity)], ['b', fuses[effect], 0.7, -0.7], effect);
  }
});

const drawn = (game, peer) => {
  const { spawnRocket, spawnGrenade, addTracer } = game.log(peer);
  return [spawnRocket.length, spawnGrenade.length, addTracer.length];
};

// [efeito, mísseis, utilitárias, traços] que cada tela mostra.
const SEEN = [['missil', 1, 0, 0], ['cola', 1, 0, 0], ['frag', 0, 1, 0], ['bala', 0, 0, 1], ['chumbo', 0, 0, 8]];

test('T-52 comp. 3: o convidado vê o clarão no clique e o efeito uma vez só, quando o host responde', async (t) => {
  const game = await forced(t);
  const { host, guest } = game;
  const body = player(guest, 'b');
  for (const [effect, ...seen] of SEEN) {
    game.wait(2.5);
    game.clear();
    game.roll(game.values[effect]);
    body.muzzleFlashTimer = 0;
    game.click();
    assert.ok(body.muzzleFlashTimer > 0, `${effect}: sem clarão no clique`);
    assert.deepEqual(drawn(game, guest), [0, 0, 0], `${effect}: apareceu antes do host`);
    relay(host, guest);
    game.step(2);
    assert.deepEqual(drawn(game, guest), seen, `convidado: ${effect}`);
    assert.deepEqual(drawn(game, host), seen, `host: ${effect}`);
  }
});

test('T-52 Nunca o convidado escolhe ou prevê: vale o sorteio do host, não o do convidado', async (t) => {
  const game = await forced(t);
  game.wait(2.5);
  game.clear();
  game.health(500);
  game.roll(game.values.frag);
  game.click();
  game.roll(game.values.missil);
  relay(game.host, game.guest);
  assert.equal(game.observe(), 'missil');
});

test('T-52 comp. 1: no host cada clique gasta 1 munição e dá um efeito, visto uma vez pelo convidado', async (t) => {
  const game = await forced(t);
  const host = await lottery(t, 'a');
  for (const effect of ['missil', 'frag', 'bala', 'confete']) {
    host.wait(2.5);
    host.clear();
    host.health(500);
    host.roll(game.values[effect]);
    const ammo = host.shooter.game.weapon.ammo;
    host.click();
    relay(host.host, host.guest);
    assert.equal(host.observe(), effect);
    const expected = ammo === 1 ? [0, 4] : [ammo - 1];
    assert.ok(expected.includes(host.shooter.game.weapon.ammo), `${effect}: ${ammo} -> ${host.shooter.game.weapon.ammo}`);
    const { spawnRocket, spawnGrenade } = host.log(host.guest);
    assert.equal(spawnRocket.length + spawnGrenade.length, effect === 'missil' || effect === 'frag' ? 1 : 0, effect);
  }
});
