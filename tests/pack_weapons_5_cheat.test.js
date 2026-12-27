// Task 55, "Nunca": o convidado forja mensagens e o host decide.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { arena, FRAME, seconds } from './pack_weapons_5_range.js';

// Acima de 29 m o convidado recua, para o alvo caber dentro do muro externo.
const start = (distance) => (distance > 29 ? 12 : 0);

const claim = (weaponId, distance, extra = {}) => ({
  type: MSG.SHOT, shooterId: 'b', weaponId, origin: { x: 0, y: 1.6, z: start(distance) },
  pellets: [{ hitPoint: { x: 0, y: 1, z: start(distance) - distance }, hitPlayerId: 'a', isHead: false, hitZone: 'body',
    distance: Math.min(distance, 5) }],
  ...extra,
});

async function forge(t, weaponId, distance, setup = () => {}, extra = {}) {
  const game = await arena(t, 'b', weaponId, { distance });
  game.put('b', 0, start(distance));
  game.put('a', 0, start(distance) - distance);
  setup(game);
  game.host.game._gameTimeMs += 5000;
  game.host.game._onEventMessage('b', structuredClone(claim(weaponId, distance, extra)));
  game.frames(seconds(1));
  return game;
}

const unmoved = (game, distance) => {
  const { x, z } = game.body('a');
  assert.ok(Math.hypot(x, z - (start(distance) - distance)) < 0.05, `o host foi puxado: ${x}, ${z}`);
};

test('T-55 Nunca: o host aceita o acerto honesto do Arpão que o convidado manda', async (t) => {
  const game = await forge(t, 'harpoon', 10);
  assert.equal(game.health('a'), 65);
  assert.ok(game.body('a').z > -2.5, 'o controle não puxou');
});

// O host pode dar até 2 m de folga ao alcance de 28 m, por causa da rede.
test('T-55 Nunca: o convidado não puxa quem está a 30,5 m', async (t) => {
  unmoved(await forge(t, 'harpoon', 30.5), 30.5);
});

test('T-55 Nunca: o convidado não puxa quem está atrás de uma parede', async (t) => {
  const game = await forge(t, 'harpoon', 10, (g) => g.wall({ z: [-6, -5] }));
  unmoved(game, 10);
});

test('T-55 Nunca: o convidado não repete o puxão antes da recarga', async (t) => {
  const game = await forge(t, 'harpoon', 10);
  game.put('a', 0, -10);
  game.host.game._gameTimeMs += FRAME * 1000;
  game.host.game._onEventMessage('b', structuredClone(claim('harpoon', 10)));
  game.frames(seconds(1));
  unmoved(game, 10);
});

test('T-55 Nunca: o Gancho forjado não fere nem puxa uma pessoa', async (t) => {
  const game = await forge(t, 'grapple_gun', 10);
  assert.equal(game.health('a'), 100);
  unmoved(game, 10);
});

test('T-55 comp. 1 e Nunca: o acerto de disco que o convidado inventa não fere', async (t) => {
  const game = await forge(t, 'saw_launcher', 10);
  assert.equal(game.health('a'), 100);
});

test('T-55 Nunca: o host recusa o 2º disco fora da cadência', async (t) => {
  const game = await arena(t, 'b', 'saw_launcher', { distance: 20 });
  game.put('a', 20, 0);
  const spawn = (id) => game.host.game._onEventMessage('b', { type: MSG.ROCKET_SPAWN, id, shooterId: 'b',
    weaponId: 'saw_launcher', origin: { x: 0, y: 1.6, z: -1 }, direction: { x: 0, y: 0, z: -1 } });
  game.host.game._gameTimeMs += 5000;
  spawn('d1');
  game.host.game._gameTimeMs += 100;
  spawn('d2');
  assert.equal(game.discs().length, 1);
});

for (const [name, z] of [['uma parede de 3 m', [[-7, -4]]], ['duas paredes', [[-4.5, -4], [-7, -6.5]]]]) {
  test(`T-55 comp. 6 e Nunca: o convidado não acerta com o Gauss atrás de ${name}`, async (t) => {
    const game = await forge(t, 'gauss', 10, (g) => z.forEach((range) => g.wall({ z: range })), { charge: 1 });
    assert.equal(game.health('a'), 100);
  });
}

test('T-55 comp. 6 e Nunca: o convidado com carga fraca não atravessa a parede fina', async (t) => {
  const game = await forge(t, 'gauss', 10, (g) => g.wall({ z: [-5.5, -5] }), { charge: 0.2 });
  assert.equal(game.health('a'), 100);
});
