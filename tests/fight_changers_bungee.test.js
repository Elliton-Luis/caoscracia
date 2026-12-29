// Task 65, Corda Elástica (comp. 4 a 6 e 13). O rival está em [0, -6]; a corda presa no bloco em x = "edge" o puxa para +x.
import assert from 'node:assert/strict';
import test from 'node:test';
import { drop, rules } from './fake_party_game.js';
import { listing } from './fight_changers_listing.js';
import {
  equip, face, lie, peak, player, putItem, ready, ROLES, seconds, setAll, shoot,
} from './fight_changers_range.js';

const ID = 'bungee_gun';
listing(ID, 'primary', { slot: 75, name: 'Corda Elástica', maxRange: 35, magSize: 2, reloadTime: 3 });

async function rig(t, id, { edge = 14, infinite = false } = {}) {
  const game = await ready(t, id, ID);
  if (infinite) game.peers.forEach((peer) => rules(peer, 'infinite_ammo'));
  const remove = game.wall({ x: [edge, edge + 1], z: [-12, 0] });
  const anchor = { x: edge, y: 1.2, z: -6 };
  const onRival = () => { const body = game.body(game.targetId); game.aim(body.x, body.y + 1, body.z); shoot(game, 0.7); };
  const onAnchor = () => { game.aim(anchor.x, anchor.y, anchor.z); shoot(game, 0); };
  return { ...game, anchor, remove, onRival, onAnchor };
}

const pull = (game, time = 0.6) => peak(game, game.targetId, time);
const still = (game) => { const top = pull(game); assert.ok(top.h < 0.2, `puxado a ${top.h}`); };
const roped = (game) => game.peers.map((peer) => game.rope(peer, game.body(game.targetId), game.anchor));
const held = (game, time) => game.frames(seconds(time), {}, () => game.put(game.targetId, 0, -6)); // o rival parado

for (const [role, id] of ROLES) {
  for (const order of ['rival e depois a parede', 'parede e depois o rival']) {
    test(`T-65 comp. 4 e 5: ${order}, o ${role} puxa o rival para o ponto, sem dano`, async (t) => {
      const game = await rig(t, id);
      if (order.startsWith('rival')) { game.onRival(); still(game); game.onAnchor(); } else {
        game.onAnchor();
        game.frames(seconds(0.7));
        game.aim(0, 1, -6);
        shoot(game, 0);
      }
      const top = pull(game);
      assert.ok(top.vx > 4 && top.h <= 25.5, `puxão ${top.vx}, ${top.h}`);
      assert.equal(game.health(), 100);
      assert.deepEqual(roped(game), [true, true], 'sem corda na tela');
    });
  }

  test(`T-65 comp. 5: a até 4 m a corda do ${role} é frouxa`, async (t) => {
    const game = await rig(t, id, { edge: 3 });
    game.onRival();
    game.onAnchor();
    still(game);
  });

  test(`T-65 comp. 5: a corda do ${role} puxa mais de longe e não passa de 25 m/s`, async (t) => {
    const strength = async (edge) => {
      const game = await rig(t, id, { edge });
      game.onRival();
      game.onAnchor();
      return pull(game, 0.25).h;
    };
    const [near, far] = [await strength(7), await strength(22)];
    assert.ok(near > 0.2 && far > near * 1.3 && far <= 25.5, `${near} m/s a 7 m, ${far} m/s a 22 m`);
  });

  for (const [wait, ties] of [[4, true], [5.6, false]]) {
    test(`T-65 comp. 4: o segundo acerto do ${role} ${wait} s depois ${ties ? '' : 'não '}liga`, async (t) => {
      const game = await rig(t, id);
      game.onRival();
      held(game, wait - 0.7);
      game.onAnchor();
      const top = pull(game);
      assert.ok(ties ? top.vx > 4 : top.h < 0.2, `${top.h}`);
    });
  }

  test(`T-65 comp. 4: duas superfícies não fazem corda (${role})`, async (t) => {
    const game = await rig(t, id);
    game.wall({ x: [-15, -14], z: [-12, 0] });
    game.onAnchor();
    game.frames(seconds(0.7));
    game.aim(-14, 1.2, -6);
    shoot(game);
    assert.deepEqual(game.peers.map((peer) => game.rope(peer, { x: -14, z: -6 }, game.anchor)), [false, false]);
    still(game);
  });

  test(`T-65 comp. 6: a corda do ${role} dura 6 s`, async (t) => {
    const game = await rig(t, id);
    game.onRival();
    game.onAnchor();
    held(game, 5.5);
    assert.deepEqual(roped(game), [true, true]);
    held(game, 1);
    assert.deepEqual(roped(game), [false, false]);
    still(game);
  });

  test(`T-65 comp. 6: parede no meio por mais de 1 s corta a corda do ${role}`, async (t) => {
    const game = await rig(t, id);
    game.onRival();
    game.onAnchor();
    const remove = game.wall({ x: [6, 6.3], z: [-12, 0] });
    held(game, 0.5);
    assert.deepEqual(roped(game), [true, true], 'cortou antes de 1 s');
    held(game, 1);
    assert.deepEqual(roped(game), [false, false]);
    remove();
    still(game);
  });

  test(`T-65 Nunca: o puxão do ${role} não põe o rival dentro da parede`, async (t) => {
    const game = await rig(t, id);
    game.wall({ x: [5, 5.3], z: [-12, 0] });
    game.onRival();
    game.onAnchor();
    let farthest = 0;
    game.frames(seconds(2), {}, () => { farthest = Math.max(farthest, game.body(game.targetId).x); });
    assert.ok(farthest <= 4.71, `entrou na parede: ${farthest}`);
  });

  test(`T-65 comp. 5: o rival do ${role} tem no máximo uma corda`, async (t) => {
    const game = await rig(t, id, { infinite: true });
    game.onRival();
    game.onAnchor();
    held(game, 0.7);
    game.wall({ x: [-15, -14], z: [-12, 0] });
    game.onRival();
    held(game, 0.7);
    game.aim(-14, 1.2, -6);
    shoot(game, 0);
    const top = pull(game);
    assert.ok(top.vx < -4, `continua puxado pela primeira: ${top.vx}`);
    assert.deepEqual(roped(game), [false, false], 'a primeira corda ficou');
  });

  for (const [event, happen] of [['a morte', (game) => { game.kill(game.targetId); game.frames(seconds(12)); }],
    ['a troca de mapa', (game) => { game.changeMap(); game.frames(30); }]]) {
    test(`T-65 comp. 6: ${event} apaga a corda do ${role}`, async (t) => {
      const game = await rig(t, id);
      game.onRival();
      game.onAnchor();
      happen(game);
      game.put(game.targetId, 0, -6);
      game.frames(5);
      assert.deepEqual(roped(game), [false, false]);
      still(game);
    });
  }

  const refusals = [
    ['o companheiro', (game) => { setAll(game, id, { teamId: 'blue' }); setAll(game, game.targetId, { teamId: 'blue' }); }],
    ['o protegido do respawn', (game) => setAll(game, game.targetId, { spawnProtectionTimer: 30, hasMovedSinceSpawn: false })],
    ['o rival na Bolha', (game) => { putItem(game, 'bubble', 0, -6); game.frames(10); }],
    ['o rival com o Escudo de frente', (game) => {
      equip(game, game.targetId, 'melee', 'riot_shield');
      face(game, game.targetId, Math.PI);
      game.frames(2);
    }],
  ];
  // Controle: o "comp. 4 e 5", sem o impedimento.
  for (const [name, build] of refusals) {
    test(`T-65 comp. 13: a corda do ${role} não prende ${name}`, async (t) => {
      const game = await rig(t, id);
      build(game);
      game.onRival();
      game.onAnchor();
      still(game);
    });
  }
}

for (const [meters, ties] of [[6, true], [45, false]]) {
  test(`T-65 Nunca: o convidado vê o rival a 6 m e o host a ${meters} m: ${ties ? 'liga' : 'não liga'}`, async (t) => {
    const game = await rig(t, 'b');
    for (const peer of game.peers) {
      peer.game.world.colliders.splice(0, 4);
      peer.game.world.solidMeshes.splice(0, 4);
      peer.game.mapData.size = 200;
    }
    game.put('a', 0, -meters);
    const tell = lie(game, 'a', { x: 0, y: 0, z: -6 });
    game.aim(0, 1, -6);
    game.frames(1, { b: { fire: true } }, tell);
    game.frames(seconds(0.7), {}, () => game.put('a', 0, -meters));
    game.put('a', 0, -6);
    game.frames(3);
    game.onAnchor();
    const top = pull(game);
    assert.ok(ties ? top.vx > 4 : top.h < 0.2, `${top.h}`);
  });
}
test('T-65 comp. 6: a saída do rival apaga a corda', async (t) => {
  const game = await rig(t, 'a');
  game.onRival();
  game.onAnchor();
  held(game, 0.5); // o traçante do tiro já sumiu: o que sobra é a corda
  const spot = { ...player(game.host, 'b') };
  assert.equal(game.rope(game.host, spot, game.anchor), true, 'controle: sem corda');
  drop(game.host, 'b');
  for (let i = 0; i < 10; i++) game.host.game._fixedUpdate(1 / 64); // só o host anda
  assert.equal(game.rope(game.host, spot, game.anchor), false);
});
