// Task 56, comportamento 2 e "a pessoa encolhida não passa por parede nem fica presa ao crescer".
import assert from 'node:assert/strict';
import test from 'node:test';
import { PLAYER } from '../src/config.js';
import { eye, face, height, ROLES, seconds, shrunk } from './pack_weapons_6_range.js';

for (const [role, id] of ROLES) {
  test(`T-56 comp. 2: sob teto baixo o rival do ${role} continua pequeno até ter espaço`, async (t) => {
    const game = await shrunk(t, id);
    const { targetId } = game;
    const own = game.peerOf(targetId);
    // Cabe quem mede 0,9 m, não quem mede 1,8 m.
    game.wall({ x: [8, 14], y: [1.1, 3], z: [-9, -3] });
    game.put(targetId, 11, -6);
    game.frames(seconds(6));
    assert.ok(eye(own, targetId) < 1, `cresceu dentro do teto: ${eye(own, targetId)}`);
    assert.ok(game.body(targetId).y < 0.1, 'foi empurrado para cima do teto');
    game.put(targetId, 0, -6);
    game.frames(seconds(0.5));
    assert.ok(eye(own, targetId) > 1.5, `não cresceu: ${eye(own, targetId)}`);
  });

  test(`T-56 Nunca: o rival encolhido pelo ${role} não atravessa parede nem fica nela ao crescer`, async (t) => {
    const game = await shrunk(t, id);
    const { targetId } = game;
    const own = game.peerOf(targetId);
    game.wall({ z: [-9.1, -9] });
    // Virado para -z: andar para a frente leva à parede.
    face(game, targetId, 0);
    game.frames(seconds(1.5), { [targetId]: { moveZ: 1 } }, () => {
      assert.ok(game.body(targetId).z > -9, `atravessou: ${game.body(targetId).z}`);
    });
    assert.ok(game.body(targetId).z < -8.5, 'não andou até a parede');
    game.frames(seconds(5));
    const gap = game.body(targetId).z - -9;
    assert.ok(eye(own, targetId) < 1 || gap >= PLAYER.RADIUS - 0.02, `cresceu dentro da parede: ${gap}`);
    assert.ok(gap > 0, 'saiu pelo outro lado');
  });

  test(`T-56 comp. 2 e Nunca: no canto, a 0,15 m de cada parede, o rival do ${role} volta ao tamanho normal sem andar`, async (t) => {
    const game = await shrunk(t, id);
    const { targetId } = game;
    game.wall({ x: [1, 2], z: [-9, -6] });
    game.wall({ x: [-2, 2], z: [-10, -9] });
    game.put(targetId, 0.85, -8.85);
    game.frames(seconds(6));
    const { x, z } = game.body(targetId);
    assert.ok(eye(game.peerOf(targetId), targetId) > 1.5, 'continua pequeno');
    assert.ok(1 - x >= PLAYER.RADIUS - 0.02 && z - -9 >= PLAYER.RADIUS - 0.02, `cresceu dentro da parede: ${x}, ${z}`);
    assert.ok(Math.hypot(x - 0.85, z - -8.85) < 0.3, `foi jogado para longe: ${x}, ${z}`);
  });

  test(`T-56 comp. 1: o Arpão do ${role} puxa o rival encolhido que está sob teto baixo`, async (t) => {
    const game = await shrunk(t, id);
    const { targetId } = game;
    // A troca de loadout espera 30 s; o teste libera a espera.
    for (const peer of game.peers) peer.game.players.get(id).weaponSwitchReadyAt = 0;
    game.equip('primary', 'harpoon');
    // O host conta a cadência desde o tiro da Encolhedora: passa um intervalo do Arpão.
    game.frames(50);
    assert.equal(game.shooter.game.weapon.config.id, 'harpoon');
    game.wall({ x: [-3, 3], y: [1.1, 3], z: [-9, -3] });
    game.heal();
    // Desenha o rival para as caixas de acerto pequenas; o tiro passa por baixo da borda do teto.
    height(game.shooter, targetId);
    game.aim(0, 0.5, -6);
    game.trigger();
    game.frames(seconds(0.8) + 3);
    assert.ok(game.health() < 100, 'o arpão não feriu');
    assert.ok(game.body(targetId).z > -2.4, `não puxou: z=${game.body(targetId).z}`);
  });
}
