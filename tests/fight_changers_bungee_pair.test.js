// Task 65, comportamento 5: corda entre dois rivais. Um terceiro jogador, "d", entra com o próprio Game.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { World } from '../src/world.js';
import { relay } from './grenade_range.js';
import { connect, idleInput, place } from './fake_party_game.js';
import { FRAME, player, ready, ROLES, seconds } from './fight_changers_range.js';

// Os dois rivais ficam a 10 m do atirador, separados por "apart" metros.
async function trio(t, id, apart) {
  const game = await ready(t, id, 'bungee_gun');
  const [host, guest] = game.peers;
  const third = await connect(t, host, 'd');
  third.game.world = Object.assign(Object.create(World.prototype), guest.game.world, { scene: new THREE.Scene() });
  third.game.mapData = guest.game.mapData;
  third.game.input.getMoveInput = idleInput;
  third.game.input.isLocked = true;
  relay(host, guest);
  const peers = [host, guest, third];
  const rivals = [game.targetId, 'd'];
  const owner = { a: host, b: guest, d: third };
  // Cada máquina manda na própria posição.
  const sync = () => {
    for (const [key, peer] of Object.entries(owner)) {
      const own = player(peer, key);
      for (const other of peers) {
        if (other === peer) continue;
        for (const field of ['x', 'y', 'z', 'vx', 'vy', 'vz']) player(other, key)[field] = own[field];
      }
    }
  };
  const step = (count, held = {}, each = () => {}) => game.frames(count, held, (i) => {
    third.game._fixedUpdate(FRAME);
    sync();
    relay(host, third);
    each(i);
  });
  peers.forEach((peer) => {
    place(peer, id, 0, 0);
    place(peer, rivals[0], -apart / 2, -10);
    place(peer, 'd', apart / 2, -10);
  });
  step(5);
  const body = (key) => player(owner[key], key);
  const shootAt = (key) => {
    const rival = body(key);
    game.aim(rival.x, 1, rival.z);
    step(1, { [id]: { fire: true } });
    step(1);
  };
  return { ...game, peers, rivals, step, body, shootAt, sync };
}

// Acerta os dois e devolve a maior velocidade de cada um na direção do outro, e a maior velocidade total.
function tie(game) {
  const [left, right] = game.rivals;
  game.shootAt(left);
  game.step(seconds(0.7));
  assert.ok(Math.hypot(game.body(left).vx, game.body(left).vz) < 0.2, 'controle: um acerto só já puxou');
  game.shootAt(right);
  const top = { toward: [0, 0], fastest: 0 };
  game.step(seconds(0.5), {}, () => [left, right].forEach((key, i) => {
    const { vx, vz } = game.body(key);
    top.toward[i] = Math.max(top.toward[i], i === 0 ? vx : -vx);
    top.fastest = Math.max(top.fastest, Math.hypot(vx, vz));
  }));
  return top;
}

const gap = (game) => {
  const [one, two] = game.rivals.map((key) => game.body(key));
  return Math.hypot(one.x - two.x, one.z - two.z);
};

for (const [role, id] of ROLES) {
  for (const apart of [9, 24]) {
    test(`T-65 comp. 5: a corda do ${role} puxa dois rivais a ${apart} m um para o outro, até 25 m/s`, async (t) => {
      const game = await trio(t, id, apart);
      const top = tie(game);
      assert.ok(top.toward[0] > 4 && top.toward[1] > 4, `puxões ${top.toward}`);
      assert.ok(top.fastest <= 25.5, `${top.fastest} m/s`);
      assert.ok(gap(game) < apart - 2, `não se aproximaram: ${gap(game)}`);
      assert.deepEqual(game.rivals.map((key) => game.health(key)), [100, 100]);
      for (const peer of game.peers.slice(0, 2)) {
        const [one, two] = game.rivals.map((key) => game.body(key));
        assert.ok(game.rope(peer, one, two), `sem corda em ${peer.id}`);
      }
    });
  }

  test(`T-65 comp. 5: rivais a 3 m um do outro não são puxados (${role})`, async (t) => {
    const game = await trio(t, id, 3);
    const top = tie(game);
    assert.ok(top.fastest < 0.2, `puxados a ${top.fastest}`);
    assert.ok(Math.abs(gap(game) - 3) < 0.05, `saíram do lugar: ${gap(game)}`);
  });
}
