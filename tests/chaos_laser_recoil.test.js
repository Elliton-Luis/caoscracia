// Task 60, comportamentos 1 a 4 e 8: os números do empurrão em quem atira.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { WEAPONS, WEAPON_LIST } from '../src/config.js';
import { ID, ROLES, seconds } from './chaos_laser_range.js';
import { atWall, diagonal, down, fly, me, solo, tap } from './chaos_laser_recoil_range.js';

// Superfície inclinada entre z = -1 e z = -3, como a face de uma rampa.
function slope(game) {
  for (const peer of game.peers) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.83), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    mesh.rotation.x = -Math.PI / 4;
    mesh.position.set(0, 1, -2);
    mesh.updateMatrixWorld(true);
    peer.game.world.solidMeshes.push(mesh);
    peer.game.world.ramps.push({ minX: -2, maxX: 2, minZ: -3, maxZ: -1, yLow: 0, yHigh: 2, dir: '-z' });
  }
}

test('T-60 comp. 8: o resumo diz que atirar no chão faz subir e não é maior que os outros', () => {
  const summary = String(WEAPONS[ID]?.summary);
  assert.match(summary, /ch[aã]o/i);
  assert.match(summary, /sob|sub|voa|salt|pul/i);
  const longest = Math.max(...WEAPON_LIST.filter((w) => w.id !== ID).map((w) => String(w.summary ?? '').length));
  assert.ok(summary.length <= longest, `${summary.length} letras, o maior dos outros tem ${longest}`);
});

for (const [role, id] of ROLES) {
  test(`T-60 comp. 2: um toque para baixo sobe o ${role} de 12 a 18 m, sem dano`, async (t) => {
    const game = await solo(t, id);
    down(game);
    tap(game);
    const highest = fly(game, 5);
    assert.ok(highest >= 12 && highest <= 18, `subiu ${highest} m`);
    assert.ok(me(game).y < 0.05, 'controle: não voltou ao chão');
    assert.equal(game.health(id), 100);
  });

  test(`T-60 comp. 3: um toque a 45 graus leva o ${role} a 8 m ou mais e o tira do chão`, async (t) => {
    const game = await solo(t, id);
    diagonal(game);
    tap(game);
    const highest = fly(game, 4);
    assert.ok(highest > 0.5 && me(game).z >= 8, `altura ${highest}, andou ${me(game).z} m`);
  });

  test(`T-60 comp. 3: na parede a 1,5 m, um toque leva o ${role} a 5 m ou mais para trás`, async (t) => {
    const game = await solo(t, id);
    atWall(game, 1.5);
    fly(game, 4);
    assert.ok(me(game).z >= 5, `andou ${me(game).z} m`);
    assert.equal(game.health(id), 100);
  });

  test(`T-60 comp. 1: o empurrão do ${role} é maior perto e acaba em 12 m`, async (t) => {
    const pushAt = async (distance) => {
      const game = await solo(t, id);
      atWall(game, distance);
      return me(game).vz;
    };
    const [near, middle, far, beyond] = [await pushAt(1.5), await pushAt(6), await pushAt(11), await pushAt(12.4)];
    assert.ok(near > middle && middle > far && far > 0.1, `${near}, ${middle}, ${far}`);
    assert.ok(Math.abs(beyond) < 0.01, `empurrou a 12,4 m: ${beyond}`);
  });

  // [superfície, preparo (devolve o ponto mirado), altura de quem atira]
  const SURFACES = [
    ['o teto', (game) => { game.wall({ x: [-3, 3], y: [8, 9], z: [-4, 3] }); return [0, 8, -0.01]; }, 3],
    ['uma caixa', (game) => { game.wall({ x: [-1, 1], y: [0, 1], z: [-3, -1] }); return [0, 1, -1.5]; }, 3],
    ['uma rampa', (game) => { slope(game); return [0, 1, -2]; }, 3],
  ];
  for (const [name, build, height] of SURFACES) {
    test(`T-60 comp. 1: acertar ${name} empurra o ${role} para o lado contrário à mira`, async (t) => {
      const game = await solo(t, id);
      const point = build(game);
      game.put(id, 0, 0, height);
      const eye = me(game).getEyePosition();
      const aim = new THREE.Vector3(...point).sub(eye).normalize();
      game.aim(...point);
      tap(game);
      const push = new THREE.Vector3(me(game).vx, me(game).vy, me(game).vz);
      assert.ok(push.length() > 2 && push.normalize().dot(aim) < -0.9, `${push.toArray()} contra ${aim.toArray()}`);
    });
  }

  test(`T-60 comp. 4: segurar o gatilho no chão mantém o ${role} no ar, abaixo de 20 m`, async (t) => {
    const game = await solo(t, id);
    down(game);
    let highest = 0;
    let lowest = Infinity;
    game.frames(seconds(5), { [id]: { fire: true } }, (i) => {
      highest = Math.max(highest, me(game).y);
      if (i > seconds(1)) lowest = Math.min(lowest, me(game).y);
    });
    assert.ok(lowest > 0.5, `tocou o chão: ${lowest}`);
    assert.ok(highest <= 20, `subiu ${highest} m`);
    assert.equal(game.health(id), 100);
  });

  for (const [name, held, moved] of [['para a frente', { moveZ: 1 }, (b) => -b.z], ['de lado', { moveX: 1 }, (b) => Math.abs(b.x)]]) {
    test(`T-60 comp. 4: no voo próprio a tecla ${name} move o ${role}`, async (t) => {
      const game = await solo(t, id);
      down(game);
      tap(game);
      fly(game, 0.8, held);
      assert.ok(me(game).y > 2, 'controle: não estava no ar');
      assert.ok(moved(me(game)) > 2, `andou ${moved(me(game))} m`);
    });
  }
}
