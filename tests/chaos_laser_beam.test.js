// Task 58, comportamentos 4 e 10 e "Nunca um objeto gráfico por pulso".
import assert from 'node:assert/strict';
import test from 'node:test';
import { hold, laser, ROLES, seconds, setAll } from './chaos_laser_range.js';

const MUZZLE = { x: 0, z: 0 };
const AHEAD = { x: 0, z: -10 };

// Sem rival na linha: o feixe termina numa parede a 10 m.
async function aimed(t, id) {
  const game = await laser(t, id);
  game.put(game.targetId, 20, 0);
  game.wall({ x: [-15, 15], z: [-11, -10] });
  game.aim(0, 1.2, -10);
  return game;
}

const beams = (game, to = AHEAD) => game.peers.map((peer) => game.rope(peer, MUZZLE, to));
const humming = (game) => game.peers.map((peer) => game.sound(peer).oscillators.some((osc) => !osc.stopped));

function sceneObjects(game) {
  return game.peers.map((peer) => {
    let count = 0;
    for (const scene of new Set([peer.game.scene, peer.game.world.scene])) scene.traverse(() => { count++; });
    return count;
  });
}

for (const [role, id] of ROLES) {
  test(`T-58 comp. 4: o feixe do ${role} aparece nas duas telas, sem falha, e some ao soltar`, async (t) => {
    const game = await aimed(t, id);
    assert.deepEqual(beams(game), [false, false], 'controle: já havia algo no caminho');
    hold(game, 8);
    const gaps = [];
    hold(game, seconds(0.5), { each: (i) => { if (beams(game).includes(false)) gaps.push(i); } });
    assert.deepEqual(gaps, []);
    game.frames(8);
    assert.deepEqual(beams(game), [false, false]);
  });

  test(`T-58 comp. 4: o feixe do ${role} para na parede e segue a mira`, async (t) => {
    const game = await aimed(t, id);
    game.aim(-8, 1.2, -10);
    hold(game, 8);
    assert.deepEqual(beams(game, { x: -8, z: -10 }), [true, true]);
    assert.deepEqual(beams(game, { x: -16, z: -20 }), [false, false], 'passou da parede');
    // O vão medido é um retângulo no chão: a mira nova fica do outro lado, para não conter a antiga.
    game.aim(8, 1.2, -10);
    hold(game, 8);
    assert.deepEqual(beams(game, { x: 8, z: -10 }), [true, true]);
    assert.deepEqual(beams(game, { x: -8, z: -10 }), [false, false], 'ficou na mira antiga');
  });

  test(`T-58 comp. 4: o som do raio do ${role} é contínuo nas duas telas e para com o tiro`, async (t) => {
    const game = await aimed(t, id);
    hold(game, seconds(0.5));
    assert.deepEqual(humming(game), [true, true]);
    game.frames(8);
    assert.deepEqual(humming(game), [false, false]);
  });

  test(`T-58 Nunca: o feixe do ${role} não cria objeto gráfico a cada pulso`, async (t) => {
    const game = await aimed(t, id);
    let traced = 0;
    for (const peer of game.peers) peer.game.world.addTracer = () => { traced++; };
    hold(game, seconds(0.5));
    const early = sceneObjects(game);
    hold(game, seconds(2));
    assert.deepEqual(sceneObjects(game), early);
    assert.equal(traced, 0, 'um traçante por pulso');
    assert.deepEqual(beams(game), [true, true], 'controle: não havia feixe');
  });

  const ends = [
    ['a troca de arma', (game) => {
      setAll(game, id, { weaponSwitchReadyAt: 0 });
      game.peerOf(id).game._requestWeaponSwitch('primary', 'ak47');
    }],
    ['a morte', (game) => game.kill(id)],
    ['o fim da partida', (game) => game.peers[0].game._hostEndMatch()],
    ['a troca de mapa', (game) => game.changeMap()],
  ];
  for (const [name, end] of ends) {
    test(`T-58 comp. 10: ${name} apaga o feixe e o som do ${role} em todas as telas`, async (t) => {
      const game = await aimed(t, id);
      hold(game, seconds(0.3));
      assert.deepEqual([beams(game), humming(game)], [[true, true], [true, true]]);
      end(game);
      // O botão continua apertado só na troca de arma: nas outras, o jogo não deixa atirar.
      game.frames(seconds(0.5));
      assert.deepEqual([beams(game), humming(game)], [[false, false], [false, false]]);
    });
  }
}
