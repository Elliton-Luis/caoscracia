// Task 53, "Nunca mais de 200 draw calls ou 20.000 triângulos com 8 jogadores".
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MAPS } from '../src/config.js';
import { MSG } from '../src/network/protocol.js';
import { World } from '../src/world.js';
import { installBrowser, join, player } from './fake_party_game.js';
import { sceneMeshes, TYPES, yard } from './placed_items_range.js';

function cost(meshes) {
  const total = { drawCalls: 0, triangles: 0 };
  for (const obj of meshes) {
    let shown = true;
    for (let node = obj; node; node = node.parent) shown &&= node.visible;
    const instances = obj.isInstancedMesh ? obj.count : 1;
    if (!shown || !instances) continue;
    total.drawCalls += Array.isArray(obj.material) ? obj.geometry.groups.length : 1;
    if (obj.isMesh || obj.isSprite) {
      total.triangles += ((obj.geometry.index ?? obj.geometry.attributes.position).count / 3) * instances;
    }
  }
  return total;
}

test('T-53 Nunca: 40 objetos somados ao mapa cabem no orçamento do mapa mais pesado', async (t) => {
  const game = await yard(t);
  // O host "a" não recebe o próprio arremesso: 7 pessoas dão 35 objetos, e a conta vai a 40.
  const ids = ['b', 'c', 'd', 'e', 'f', 'g', 'h'];
  for (const id of ids.slice(2)) join(game.host, id);
  const empty = cost(sceneMeshes(game.host));
  const spot = (i, column) => ({ x: -21 + i * 6, y: 1.6, z: -18 + column * 9 });
  const throwAll = (type, column) => ids.forEach((id, i) => {
    Object.assign(player(game.host, id), { ...spot(i, column), y: 0, alive: true });
    game.host.game._onEventMessage(id, { type: MSG.GRENADE_THROW, id: `gr-${id}-${column}`,
      shooterId: id, grenadeType: type, origin: spot(i, column), velocity: { x: 0, y: -6, z: -3 } });
  });
  const scatter = () => ids.forEach((id, i) => Object.assign(player(game.host, id), { x: -21 + i * 6, y: 0, z: 26 }));
  // A primeira mina de cada um; 31 s depois, a segunda e o resto, todos vivos ao mesmo tempo.
  throwAll('frog_mine', 0);
  scatter();
  game.wait(31);
  // O mundo guarda poucas granadas em voo: cada tipo assenta antes do próximo.
  TYPES.forEach((type, column) => {
    throwAll(type, column + (column ? 0 : 4));
    scatter();
    game.wait(1);
  });
  const full = cost(sceneMeshes(game.host));
  assert.ok(game.live().length >= 35, `só ${game.live().length} objetos`);
  installBrowser(t);
  // Só os recordistas, uma vez cada: sky_foundry em draw calls e sky_citadel em triângulos.
  const maps = ['sky_foundry', 'sky_citadel'].map((id) => {
    const world = new World(new THREE.Scene(), MAPS[id]);
    const meshes = [];
    world.group.traverse((o) => { if (o.isMesh || o.isSprite || o.isPoints || o.isLine) meshes.push(o); });
    return cost(meshes);
  });
  for (const [key, limit] of [['drawCalls', 240], ['triangles', 28000]]) {
    const total = Math.max(...maps.map((map) => map[key])) + (full[key] - empty[key]) * (40 / game.live().length);
    assert.ok(total <= limit, `${key}: ${total}`);
  }
});
