// Task 73, parte B: a porta nasce no primeiro contato, virada para o lado livre, e dura até faltar 1 s de recarga.
import assert from 'node:assert/strict';
import test from 'node:test';
import { idleInput } from './fake_party_game.js';
import { exists, utility } from './util70_range.js';

const ID = 'portal';
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ROLES = [['host', 'a'], ['convidado', 'b']];

async function ready(t, owner, obstacles = []) {
  exists(ID);
  return utility(t, { shooterId: owner, map: { obstacles } });
}
const block = (game, box) => {
  for (const peer of game.peers) peer.game.world.colliders.push({ minY: 0, maxY: 4, ...box });
};

// Joga uma porta e anota o caminho da peça no host, os segundos até nascer e o ponto.
function lob(game, owner, { from = [0, 0], look = [0, -0.7, -0.7] } = {}) {
  const known = game.adds(ID).length;
  const trail = [];
  // O terceiro número de "from" é a altura de quem joga.
  game.toss(ID, { by: owner, from, look });
  let frames = 0;
  while (frames < 100 && game.adds(ID).length === known) {
    for (const g of game.host.game.world.grenades.values()) trail.push({ x: g.x, y: g.y, z: g.z });
    game.step();
    frames++;
  }
  const door = game.adds(ID)[known];
  assert.ok(door, 'a porta não nasceu');
  game.stand(owner, -22, -22);
  game.wait(0.6);
  return { door, seconds: frames * 0.05, last: trail.at(-1) };
}

// "id" anda até a porta do chão, em -z, e devolve a velocidade com que sai da outra.
function cross(game, id, entry, exit) {
  game.stand(id, entry.point.x, entry.point.z + 1.5, entry.point.y);
  const peer = game.peerOf(id).game;
  peer.camera.quaternion.set(0, 0, 0, 1);
  peer.input.getMoveInput = () => ({ ...idleInput(), moveZ: 1 });
  const out = () => flat(game.own(id), exit.point) < 2;
  for (let i = 0; i < 40 && !out(); i++) game.step();
  const { vx, vz } = game.own(id);
  peer.input.getMoveInput = idleInput;
  assert.ok(out(), `não saiu pela porta: ${game.own(id).x}, ${game.own(id).z}`);
  return { vx, vz };
}

for (const [role, owner] of ROLES) {
  for (const [name, look] of [['de perto', [0, -0.7, -0.7]], ['reto', [0, 0, -1]]]) {
    test(`T-73 comp. 16: jogada ${name} pelo ${role}, a porta nasce no primeiro contato com o chão`, async (t) => {
      const game = await ready(t, owner);
      const { door, seconds, last } = lob(game, owner, { look });
      // Jogada reto, a peça sobe antes de cair: voa cerca de 0,65 s.
      assert.ok(seconds <= 0.8, `${seconds} s`);
      assert.ok(Math.abs(door.point.y) < 0.1, `altura ${door.point.y}`);
      assert.ok(last.y < 0.8 && flat(door.point, last) < 1, `a peça estava em ${last.y}, ${last.z}; porta em ${door.point.z}`);
      game.wait(0.1);
      for (const peer of game.peers) assert.equal(peer.game.placed.items.size, 1, peer.id);
    });
  }

  test(`T-73 comp. 16 e 17: na parede, a porta do ${role} nasce no chão embaixo, virada para fora`, async (t) => {
    const game = await ready(t, owner);
    block(game, { minX: -4, maxX: 4, minZ: -3.6, maxZ: -3 });
    const wall = lob(game, owner, { look: [0, 0, -1] });
    assert.ok(Math.abs(wall.door.point.y) < 0.1, `altura ${wall.door.point.y}`);
    assert.ok(Math.abs(wall.door.point.x) < 0.5 && wall.door.point.z > -3 && wall.door.point.z < -1.8,
      `porta em ${wall.door.point.x}, ${wall.door.point.z}`);
    assert.ok(wall.seconds <= 0.5, `${wall.seconds} s`);
    const floor = lob(game, owner, { from: [12, 0] });
    for (const id of ['a', 'b']) {
      const { vz } = cross(game, id, floor.door, wall.door);
      assert.ok(vz > 3, `${id} saiu contra a parede: vz ${vz}`);
      game.stand(id, id === 'a' ? -22 : 22, 22);
    }
  });

  test(`T-73 comp. 17: com parede a menos de 1 m atrás, a porta do ${role} no chão vira para o lado livre`, async (t) => {
    const game = await ready(t, owner);
    block(game, { minX: -4, maxX: 4, minZ: -3, maxZ: -2.4 });
    const near = lob(game, owner);
    assert.ok(near.door.point.z + 2.4 < 1, `porta longe da parede: ${near.door.point.z}`);
    const floor = lob(game, owner, { from: [12, 0] });
    const { vz } = cross(game, owner, floor.door, near.door);
    assert.ok(vz > 3, `saiu contra a parede: vz ${vz}`);
  });

  test(`T-73 comp. 16: em cima da caixa, a porta do ${role} nasce no topo dela`, async (t) => {
    // Uma caixa do mapa: o World só dá chão ao que está no mapa.
    const game = await ready(t, owner, [{ x: 0, y: 0.4, z: -4.9, w: 8, h: 0.8, d: 8.2, mat: 'crate' }]);
    const { door } = lob(game, owner, { look: [0, -0.4, -1] });
    assert.ok(Math.abs(door.point.y - 0.8) < 0.15, `altura ${door.point.y}`);
    assert.ok(door.point.z < -0.8 && door.point.z > -9, `porta em ${door.point.z}`);
  });

  test(`T-73 comp. 18: o par do ${role} dura até faltar 1 s; 1 s depois ele joga outro`, async (t) => {
    const game = await ready(t, owner);
    lob(game, owner);
    game.wait(3);
    const thrown = game.host.game._gameTimeMs;
    lob(game, owner, { from: [12, 0] });
    const until = (seconds) => game.step(Math.round((seconds * 1000 - (game.host.game._gameTimeMs - thrown)) / 50));
    const doorsOn = () => game.peers.map((peer) => peer.game.placed.items.size);
    until(33.5);
    assert.deepEqual(doorsOn(), [2, 2], 'sumiu antes de faltar 1 s');
    until(34.5);
    assert.deepEqual(doorsOn(), [0, 0], 'ficou depois de faltar 1 s');
    const left = game.cooldown(ID, game.peerOf(owner));
    assert.ok(left > 0 && left <= 1, `recarga em ${left} s`);
    until(35.3);
    lob(game, owner);
    game.wait(0.1);
    assert.deepEqual(doorsOn(), [1, 1], 'não deu para jogar outro');
  });
}

test('T-73 comp. 18: com munição infinita o par fica 34 s', async (t) => {
  const game = await ready(t, 'a');
  game.infinite();
  lob(game, 'a');
  lob(game, 'a', { from: [12, 0] });
  game.wait(33);
  assert.equal(game.host.game.placed.items.size, 2, 'sumiu cedo');
  game.wait(1.6);
  assert.equal(game.host.game.placed.items.size, 0, 'ficou');
});

test('T-73 comp. 18: com munição infinita, um par novo tira o antigo', async (t) => {
  const game = await ready(t, 'a');
  game.infinite();
  const old = [lob(game, 'a').door, lob(game, 'a', { from: [12, 0] }).door];
  const fresh = [lob(game, 'a', { from: [0, 12] }).door, lob(game, 'a', { from: [12, 12] }).door];
  assert.deepEqual([...old, ...fresh].map((door) => game.alive(door)), [false, false, true, true]);
});

// O objeto é criado pelo jogo, jogado de [0, 0] para -z; a colisão nova dele é a medida.
const OBJECTS = { 'o Muro Instantâneo': 'instant_wall', 'a vaca': 'cow_drop' };
function solid(game, type) {
  game.toss(type, { by: 'a', from: [0, 0] });
  assert.ok(game.until(() => game.colliders().length > 0, 8) !== null, `${type} não apareceu`);
  game.stand('a', -22, -22);
  const box = game.boxOf(game.colliders());
  return { box, x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2 };
}
// Dentro da colisão, com "pad" de folga para o corpo.
const within = ({ min, max }, p, pad = 0) => p.x > min.x - pad && p.x < max.x + pad && p.z > min.z - pad
  && p.z < max.z + pad && p.y < max.y - 0.05;
const THROWS = {
  contra: ({ box, x }) => ({ from: [x, box.max.z + 1.5], look: [0, -0.3, -1] }),
  // Quem joga está no ar, logo acima, e solta a peça para baixo. A peça sai 0,35 m à frente.
  'em cima de': ({ x, z }) => ({ from: [x, z + 0.35, 4], look: [0, -1, -0.01] }),
};

// A porta do objeto e a do chão; "id" entra na do chão e precisa conseguir sair andando da outra.
function throughObject(game, owner, type, where) {
  const object = solid(game, type);
  const door = lob(game, owner, THROWS[where](object)).door;
  assert.ok(!within(object.box, door.point),
    `porta dentro: ${door.point.x}, ${door.point.y}, ${door.point.z}; topo em ${object.box.max.y}`);
  // Sem isto o caso passa sem o portal tocar o objeto.
  const gap = Math.hypot(...['x', 'z'].map((k) => Math.max(object.box.min[k] - door.point[k], 0, door.point[k] - object.box.max[k])));
  assert.ok(gap <= 1.2, `porta longe do objeto: ${gap} m`);
  const floor = lob(game, owner, { from: [12, 0] }).door;
  cross(game, owner, floor, door);
  game.wait(0.3);
  const body = game.own(owner);
  assert.ok(!within(object.box, body, 0.25), `preso em ${body.x}, ${body.y}, ${body.z}`);
  const start = { x: body.x, z: body.z };
  // Sai andando: algum dos quatro rumos tem de estar livre.
  const free = [{ moveZ: -1 }, { moveZ: 1 }, { moveX: 1 }, { moveX: -1 }].some((input) => {
    game.walk(owner, 0.4, input);
    return flat(game.own(owner), start) > 1;
  });
  assert.ok(free, `não anda: ${game.own(owner).x}, ${game.own(owner).z}`);
}

for (const [role, owner] of ROLES) {
  for (const [name, type] of Object.entries(OBJECTS)) {
    for (const where of Object.keys(THROWS)) {
      test(`T-73 comp. 16 e 17: a porta do ${role} ${where} ${name} não nasce dentro e não prende quem sai`, async (t) => {
        throughObject(await ready(t, owner), owner, type, where);
      });
    }
  }
}
