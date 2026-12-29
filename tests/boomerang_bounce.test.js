// Task 73, comportamentos 1 a 9: o voo quica, não cruza nada e volta. "a" é o host, "b" o convidado.
import assert from 'node:assert/strict';
import test from 'node:test';
import { apart, clean, delayed, FRAME, lone, ROLES, seconds, span } from './boomerang_bounce_range.js';
import { recorded } from './pack_weapons_1_range.js';

// Voo inteiro: nada é cruzado e o bumerangue some perto do dono, em menos de "within" segundos.
function returns(game, home = { x: 0, z: 0 }, within = 6) {
  for (const peer of game.peers) {
    const [path, ...rest] = game.track.paths(peer);
    assert.ok(path?.length > 5, `${peer.id}: nada no ar`);
    assert.equal(rest.length, 0);
    clean(game, peer, path);
    assert.equal(game.track.air(peer), 0, `${peer.id}: ainda no ar`);
    assert.ok(apart(path.at(-1), home) < 2.5, `${peer.id}: acabou em ${path.at(-1).x}, ${path.at(-1).z}`);
    assert.ok(span(path) < within, `${peer.id}: ${span(path)} s`);
  }
  assert.equal(game.shooter.game.weapon.ammo, 6);
}
const farthest = (game, pick) => game.peers.map((peer) => pick(game.track.paths(peer)[0]));

for (const [role, id] of ROLES) {
  test(`T-73 comp. 1 e 2: a parede à frente faz o bumerangue do ${role} quicar e voltar`, async (t) => {
    const game = await lone(t, id);
    game.wall({ x: [-6, 6], z: [-10, -9.6] });
    game.track.fire();
    game.track.run(4);
    returns(game);
    for (const z of farthest(game, (path) => Math.min(...path.map((p) => p.z)))) assert.ok(z > -9.65 && z < -8, `ponta em ${z}`);
  });

  for (const [name, walls, move] of [
    ['uma parede que aparece no meio da volta', [{ x: [-3, 3], z: [-7, -6.6] }], null],
    ['o canto, com o dono atrás da parede', [{ x: [4, 4.4], z: [-8, 4] }], { x: 8, z: 0 }],
    ['o canto em L', [{ x: [4, 4.4], z: [-8, 4] }, { x: [4.4, 9], z: [-8, -7.6] }], { x: 8, z: -2 }],
  ]) {
    test(`T-73 comp. 3 e 4: o bumerangue do ${role} volta apesar de ${name}`, async (t) => {
      const game = await lone(t, id);
      game.track.fire();
      game.track.run(0.6);
      walls.forEach((wall) => game.wall(wall));
      if (move) game.put(id, move.x, move.z);
      game.track.run(6.5);
      returns(game, move ?? undefined, 6.2);
    });
  }

  test(`T-73 comp. 1 e 3: no corredor o bumerangue do ${role} quica e volta, entre 18 e 30 m/s`, async (t) => {
    const game = await lone(t, id);
    game.wall({ x: [-2.2, -1.8], z: [-24, 4] });
    game.wall({ x: [1.8, 2.2], z: [-24, 4] });
    game.aim(3, 1.4, -12);
    game.track.fire();
    game.track.run(5);
    returns(game);
    for (const peer of game.peers) {
      const [path] = game.track.paths(peer);
      assert.ok(path.every((p) => Math.abs(p.x) < 1.85), `${peer.id}: saiu do corredor`);
    }
    const [path] = game.track.paths(game.host);
    const tip = path.reduce((far, p, i) => (p.z < path[far].z ? i : far), 0);
    const speeds = path.slice(tip + 2, -1).map((p, i) => {
      const last = path[tip + 1 + i];
      return Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) / ((p.frame - last.frame) * FRAME);
    });
    assert.ok(Math.max(...speeds) <= 31, `${Math.max(...speeds)} m/s`);
    assert.ok(speeds.filter((v) => v >= 17).length >= speeds.length * 0.85, `lento: ${speeds.map(Math.round)}`);
  });

  for (const [name, wall, aim] of [['no chão', null, [0, 0, -6]], ['no teto', { x: [-8, 8], y: [3, 3.4], z: [-25, -4] }, [0, 6, -10]]]) {
    test(`T-73 comp. 1: o bumerangue do ${role} que bate ${name} quica e volta`, async (t) => {
      const game = await lone(t, id);
      if (wall) game.wall(wall);
      else game.floor();
      game.aim(...aim);
      game.track.fire();
      game.track.run(5);
      returns(game);
    });
  }

  test(`T-73 comp. 5: sem caminho nenhum, o bumerangue do ${role} some em 6 s e volta para o pente`, async (t) => {
    const game = await lone(t, id);
    game.track.fire();
    game.track.run(0.7);
    for (const wall of [{ x: [-5, -4.6], z: [-5, 5] }, { x: [4.6, 5], z: [-5, 5] }, { x: [-5, 5], z: [-5, -4.6] },
      { x: [-5, 5], z: [4.6, 5] }, { x: [-5, 5], y: [7, 7.4], z: [-5, 5] }]) game.wall(wall);
    game.track.run(3);
    assert.equal(game.track.air(game.host), 1, 'sumiu cedo');
    game.track.run(3);
    for (const peer of game.peers) {
      clean(game, peer, game.track.paths(peer)[0]);
      assert.equal(game.track.air(peer), 0, `${peer.id}: passou de 6 s`);
    }
    assert.equal(game.shooter.game.weapon.ammo, 6);
  });

  test(`T-73 comp. 6: cada quicada do ${role} solta faísca nas duas telas, com som sem repetir antes de 80 ms`, async (t) => {
    const game = await lone(t, id);
    game.wall({ x: [-2.2, -1.8], z: [-24, 4] });
    game.wall({ x: [1.8, 2.2], z: [-24, 4] });
    game.aim(3, 1.4, -12);
    game.track.fire();
    const logs = game.peers.map((peer) => {
      const log = { sparks: 0, heard: [] };
      peer.game.world.addImpactSparks = () => { log.sparks++; };
      const calls = [];
      peer.game.audio = recorded(peer.game.audio, calls);
      return { ...log, log, calls, peer };
    });
    const names = new Map(logs.map((l) => [l, []]));
    game.track.run(4, {}, (i) => logs.forEach((l) => {
      l.calls.splice(0).filter(([name]) => !/Hum|update|Step/i.test(name)).forEach(([name]) => names.get(l).push([name, i]));
    }));
    for (const l of logs) {
      assert.ok(l.log.sparks >= 2, `${l.peer.id}: ${l.log.sparks} faíscas`);
      const heard = names.get(l);
      assert.ok(heard.length >= 1, `${l.peer.id}: sem som`);
      heard.forEach(([name, i], at) => {
        const last = heard.slice(0, at).reverse().find(([other]) => other === name);
        assert.ok(!last || (i - last[1]) * FRAME >= 0.079, `${l.peer.id}: ${name} repetiu em ${((i - last?.[1]) * FRAME).toFixed(3)} s`);
      });
    }
  });

  test(`T-73 comp. 7: quicar no corredor não dá acerto extra ao ${role}`, async (t) => {
    const game = await lone(t, id);
    game.wall({ x: [-2.2, -1.8], z: [-24, 4] });
    game.wall({ x: [1.8, 2.2], z: [-24, 4] });
    game.wall({ x: [-2, 2], z: [-12, -11.6] });
    game.put(game.targetId, 0, -10.9);
    game.aim(0, 1.1, -10.9);
    game.track.fire();
    game.track.run(5);
    assert.ok(game.taken() > 0 && game.taken() <= 24, `${game.taken()} de dano`);
  });

  test(`T-73 comp. 9: com 100 ms de rede, as duas telas mostram o mesmo caminho do ${role} quicando`, async (t) => {
    const game = await lone(t, id);
    game.wall({ x: [-2.2, -1.8], z: [-24, 4] });
    game.wall({ x: [1.8, 2.2], z: [-24, 4] });
    game.aim(3, 1.4, -12);
    const lag = seconds(0.1);
    const step = delayed(game, lag);
    game.track.run(5.5, {}, () => {}, (i) => step(i === 0 ? id : null));
    const [mine, theirs] = game.peers.map((peer) => game.track.paths(peer)[0]);
    assert.ok(mine?.length > 30 && theirs?.length > 30, 'controle: o voo não apareceu nas duas telas');
    // O convidado vê o host com atraso: vale o ponto do host mais perto, até ida e volta da rede atrás.
    let [off, worst] = [0, 0];
    for (const q of theirs) {
      const near = mine.filter((p) => p.frame >= q.frame - 2 * lag - 3 && p.frame <= q.frame + 3);
      off = near.some((p) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) <= 0.5) ? 0 : off + 1;
      worst = Math.max(worst, off);
    }
    assert.ok(worst <= seconds(0.2), `${worst} quadros com mais de 0,5 m`);
    for (const peer of game.peers) assert.equal(game.track.air(peer), 0, `${peer.id}: ainda no ar`);
  });
}
