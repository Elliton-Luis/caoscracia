// Task 59, comportamentos 1 a 3 e os "Nunca" do voo, da altura e das paredes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { hold, laser, player, putItem, ROLES, seconds } from './chaos_laser_range.js';

// Sem o muro externo e com mapa grande: nada no caminho do voo.
function openField(game) {
  for (const peer of game.peers) {
    peer.game.world.colliders.splice(0, 4);
    peer.game.mapData.size = 600;
  }
}

async function field(t, id) {
  const game = await laser(t, id);
  openField(game);
  game.heal(100000);
  game.aim(0, 1.6, -6);
  return game;
}

const tap = (game, held = {}) => game.frames(1, { [game.shooterId]: { fire: true }, ...held });
const flown = (game) => -6 - game.body(game.targetId).z;
const flatSpeed = (body) => Math.hypot(body.vx, body.vz);

// O rival vira as costas para o raio e anda contra ele.
function against(game) {
  player(game.peerOf(game.targetId), game.targetId).yaw = Math.PI;
  return { [game.targetId]: { moveZ: 1 } };
}

for (const [role, id] of ROLES) {
  for (const [name, keys] of [['parado', () => ({})], ['com a tecla contra o raio', against]]) {
    test(`T-59 comp. 2: um toque do ${role} leva o rival ${name} a 65 m ou mais`, async (t) => {
      const game = await field(t, id);
      const held = keys(game);
      tap(game, held);
      let highest = 0;
      game.frames(seconds(0.9), held, () => { highest = Math.max(highest, game.body(game.targetId).y); });
      game.frames(seconds(1.5), {}, () => { highest = Math.max(highest, game.body(game.targetId).y); });
      assert.ok(flown(game) >= 65, `foi a ${flown(game)} m`);
      assert.ok(highest > 0.1 && highest <= 3, `altura ${highest}`);
    });

    test(`T-59 comp. 1: por 0,9 s o rival ${name} segue a 75 m/s, mesmo no chão (${role})`, async (t) => {
      const game = await field(t, id);
      const held = keys(game);
      tap(game, held);
      let slowest = Infinity;
      let landed = false;
      game.frames(seconds(0.3), held);
      // O levante dura quase o voo todo: empurra o corpo para baixo para ele bater no chão.
      player(game.peerOf(game.targetId), game.targetId).vy = -20;
      game.frames(seconds(0.52), held, () => {
        const rival = game.body(game.targetId);
        slowest = Math.min(slowest, flatSpeed(rival));
        landed ||= rival.y < 0.1;
      });
      assert.ok(landed, 'controle: não tocou o chão');
      assert.ok(slowest >= 74, `freou a ${slowest}`);
      game.frames(seconds(0.6), held);
      assert.ok(flatSpeed(game.body(game.targetId)) < 30, `não voltou o controle: ${flatSpeed(game.body(game.targetId))}`);
    });
  }

  test(`T-59 comp. 2: cinco pulsos do ${role} levam o rival a 65 m ou mais`, async (t) => {
    const game = await field(t, id);
    hold(game, seconds(0.42), { follow: true });
    game.frames(seconds(3));
    assert.ok(flown(game) >= 65, `foi a ${flown(game)} m`);
  });

  for (const hit of [true, false]) {
    test(`T-59 comp. 3: ${hit ? 'depois de bater, as teclas voltam na hora' : 'controle, em voo as teclas não mudam nada'} (${role})`, async (t) => {
      const game = await field(t, id);
      if (hit) game.wall({ x: [-5, 5], z: [-13, -12] });
      tap(game);
      game.frames(seconds(0.25));
      const from = game.body(game.targetId).z;
      game.frames(seconds(0.3), against(game));
      const back = game.body(game.targetId).z - from;
      assert.ok(hit ? back > 0.5 : back < -10, `andou ${back} m para trás`);
    });
  }

  test(`T-59 Nunca: quem o raio do ${role} não empurrou continua a frear no ar`, async (t) => {
    const game = await field(t, id);
    tap(game);
    game.put(id, 10, 0, 20);
    player(game.peerOf(id), id).vz = -30;
    game.frames(seconds(0.5));
    assert.ok(flatSpeed(game.body(id)) < 10, `atirador a ${flatSpeed(game.body(id))}`);
    assert.ok(flatSpeed(game.body(game.targetId)) > 74, 'controle: o rival não estava em voo');
  });

  test(`T-59 Nunca: com a mira para cima, o raio do ${role} não leva o rival acima de 45 m`, async (t) => {
    const game = await field(t, id);
    game.put(game.targetId, 0, -2, 3);
    game.aim(0, 4, -2);
    let highest = 0;
    hold(game, seconds(4), { follow: true, each: () => { highest = Math.max(highest, game.body(game.targetId).y); } });
    game.frames(seconds(4), {}, () => { highest = Math.max(highest, game.body(game.targetId).y); });
    assert.ok(highest > 10, `controle: só subiu ${highest}`);
    assert.ok(highest <= 45, `subiu ${highest} m`);
  });

  for (const dt of [1 / 64, 0.25]) {
    test(`T-62 Nunca: o rival do ${role} jogado para cima não atravessa o teto, com passo de ${dt.toFixed(3)} s`, async (t) => {
      const game = await field(t, id);
      game.wall({ x: [-10, 10], y: [10, 10.05], z: [-20, 2] });
      game.put(game.targetId, 0, -2, 3);
      game.aim(0, 4, -2);
      tap(game);
      let highest = 0;
      for (let i = 0; i < Math.ceil(1 / dt); i++) {
        game.peerOf(game.targetId).game._fixedUpdate(dt);
        highest = Math.max(highest, game.body(game.targetId).y + 1.8);
      }
      assert.ok(highest > 8, `controle: não chegou (${highest})`);
      assert.ok(highest <= 10.01, `atravessou: ${highest}`);
    });
  }

  // [nome, o que põe no caminho, limite de z]
  const BARRIERS = [
    ['a parede fina', (game) => game.wall({ x: [-10, 10], z: [-12.05, -12] }), -12],
    // Alta o bastante para o corpo não passar por cima, baixa o bastante para não caber no vão de baixo.
    ['a rampa', (game) => game.peers.forEach((peer) => peer.game.world.ramps.push(
      { minX: -4, maxX: 4, minZ: -16, maxZ: -12, yLow: 0, yHigh: 2.2, dir: '+z' })), -12],
    ['o Muro', (game) => putItem(game, 'instant_wall', 0, -12), -12],
    ['a borda', (game) => game.peers.forEach((peer) => { peer.game.mapData.size = 60; }), -30.01],
  ];
  for (const [name, build, limit] of BARRIERS) {
    for (const dt of [1 / 64, 0.25]) {
      test(`T-59 Nunca: a 75 m/s o rival do ${role} não atravessa ${name}, com passo de ${dt.toFixed(3)} s`, async (t) => {
        const game = await field(t, id);
        build(game);
        tap(game);
        const peer = game.peerOf(game.targetId);
        let lowest = 0;
        for (let i = 0; i < Math.ceil(1 / dt); i++) {
          peer.game._fixedUpdate(dt);
          lowest = Math.min(lowest, game.body(game.targetId).z);
        }
        assert.ok(lowest < limit + 2, `controle: não chegou (${lowest})`);
        assert.ok(lowest >= limit, `atravessou: ${lowest}`);
      });
    }
  }
}
