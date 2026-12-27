// Task 51, comportamento 14: munição infinita, Acumular Regras, Sinuca de Bala e utilitários.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { duel } from './pack_weapons_1_range.js';
import { at, FRAME, range, relay } from './grenade_range.js';
import { MSG } from '../src/network/protocol.js';
import { rules, sentOf } from './fake_party_game.js';

const IDS = ['famas', 'lever_rifle', 'compound_bow', 'russian_roulette', 'taser'];

// Segura o gatilho 1 s (o Arco precisa) e solta.
const pull = (game) => { game.play(true, 64); game.play(false, 20); };

for (const id of IDS) {
  test(`T-51 comp. 14: ${id} atira com munição infinita e Sinuca acumuladas`, async (t) => {
    const game = await duel(t, 'b', id);
    for (const peer of game.peers) rules(peer, 'infinite_ammo', 'pinball');
    pull(game);
    game.play(false, 200);
    pull(game);
    assert.ok(game.times.length >= 2, `${game.times.length} tiros`);
    assert.equal(game.shooter.game.weapon.reloading, false);
  });

  test(`T-51 comp. 14: a bala de ${id} quica na parede e acerta`, async (t) => {
    const game = await duel(t, 'a', id);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 0.2), new THREE.MeshBasicMaterial());
    wall.position.set(0, 1, 2);
    wall.updateMatrixWorld(true);
    Object.assign(game.shooter.game.world, { spatialGrid: null, getSolidMeshes: () => [wall] });
    rules(game.host, 'pinball');
    // Mira para trás, na parede; a volta passa pelo atirador e chega ao alvo.
    game.aim(0, 1.3, 5);
    const before = game.health();
    pull(game);
    assert.ok(game.shots()[0].pellets[0].bouncePoints?.length > 0, 'não quicou');
    assert.ok(game.health() < before || game.health('a') < 100, 'sem dano depois do quique');
  });
}

// Utilitário parado 6 m à frente; o gatilho fica preso "frames" quadros.
async function shootUtility(t, weaponId, frames, shooterId) {
  const game = await range(t, { weaponId, shooterId });
  // O Taser só alcança 9 m: os 6 m do utilitário ficam dentro.
  game.spawn('frag');
  const press = (held) => {
    game.stand(shooterId, 0, 0);
    // Os quadros do atirador dão gravidade ao utilitário: ele volta ao ponto parado.
    game.hold(at());
    game.aim(at(0.013, 0.007));
    game.render();
    game.shooter.game.input.getMoveInput = () => ({ moveX: 0, moveZ: 0, jump: false, sprint: false, crouch: false, fire: held });
    game.shooter.game._fixedUpdate(FRAME);
    relay(game.host, game.guest);
  };
  for (let i = 0; i < frames; i++) press(true);
  press(false);
  press(false);
  return game;
}

// [arma, quadros presos, estoura]: 40 de dano ou mais estoura; menos só empurra.
for (const [id, frames, explodes] of [['famas', 1, false], ['lever_rifle', 1, true], ['compound_bow', 1, false],
  ['compound_bow', 60, true], ['taser', 1, false]]) {
  for (const shooterId of ['a', 'b']) {
    test(`T-51 comp. 14: ${id} (${frames} quadros, ${shooterId}) ${explodes ? 'estoura' : 'empurra'} o utilitário`, async (t) => {
      const game = await shootUtility(t, id, frames, shooterId);
      assert.equal(game.explosions().length, explodes ? 1 : 0);
      if (!explodes) assert.ok(sentOf(game.host, MSG.GRENADE_PUSH).length > 0, 'sem empurrão');
    });
  }
}

test('T-51 comp. 14: a Roleta estoura o utilitário', async (t) => {
  const game = await shootUtility(t, 'russian_roulette', 1, 'a');
  assert.equal(game.explosions().length, 1);
});
