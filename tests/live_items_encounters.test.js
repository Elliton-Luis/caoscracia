// Tasks 54, 55 e 56 juntas: a Bolha contra as armas novas, a Cola-Tudo no encolhido e a Galinha contra os projéteis.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MSG } from '../src/network/protocol.js';
import { player, sentOf } from './fake_party_game.js';
import { arena, FRAME, seconds, shrunk, skill } from './pack_weapons_6_range.js';

// Lança a utilitária de "id" na direção pedida, pela tecla de verdade.
function toss(game, id, type, look) {
  const peer = game.peerOf(id);
  if (peer !== game.shooter) { peer.game._setupBindings(); peer.game.input.isLocked = true; }
  peer.game.equippedUtilities = [type, 'flash'];
  const eye = player(peer, id).getEyePosition();
  game.aim(eye.x + look[0], eye.y + look[1], eye.z + look[2], id);
  peer.game.input.onGrenadePressed(0);
}

const placed = (game, type) => sentOf(game.host, MSG.PLACED_ADD).filter((msg) => msg.itemType === type);

// Bolha com centro em (0, 0), lançada por "id" nos próprios pés.
function raiseBubble(game, id) {
  game.put(id, 0, 0);
  toss(game, id, 'bubble', [0, -1, -0.01]);
  game.frames(seconds(0.6));
  const [bubble] = placed(game, 'bubble');
  assert.ok(bubble && Math.hypot(bubble.point.x, bubble.point.z) < 0.5, 'a Bolha não nasceu no centro');
}

// Cada arma atira uma vez e diz se fez efeito em quem (ou onde) estava na mira.
const WEAPONS_5_AND_6 = {
  'disco do Lança-Serras': ['saw_launcher', (game) => game.trigger()],
  'Arpão': ['harpoon', (game) => game.trigger()],
  'Canhão Gauss carregado': ['gauss', (game) => game.charge(seconds(1.6))],
  'Bumerangue': ['boomerang', (game) => skill(game, game.shooterId)],
};

async function duel(t, id, weaponId, fire, { from, to, bubble }) {
  const game = await arena(t, id, weaponId);
  const { targetId } = game;
  if (bubble) raiseBubble(game, id);
  game.put(id, 0, from);
  game.put(targetId, 0, to);
  game.aim(0, 1.1, to);
  fire(game);
  game.frames(seconds(1.2));
  return { health: game.health(), moved: Math.abs(game.body(targetId).z - to) };
}

for (const [name, [weaponId, fire]] of Object.entries(WEAPONS_5_AND_6)) {
  for (const [side, id, from, to] of [['de fora para dentro', 'b', 8, 0], ['de dentro para fora', 'a', 0, -8]]) {
    test(`T-54 decisões: a Bolha para o ${name} ${side}`, async (t) => {
      const result = await duel(t, id, weaponId, fire, { from, to, bubble: true });
      assert.equal(result.health, 100, 'feriu o outro lado');
      assert.ok(result.moved < 0.1, `puxou ${result.moved} m`);
    });
  }

  test(`T-54 decisões (c): com os dois dentro da Bolha, o ${name} funciona`, async (t) => {
    const result = await duel(t, 'b', weaponId, fire, { from: 2.5, to: -2, bubble: true });
    assert.ok(result.health < 100, 'não feriu');
  });

  test(`T-54 decisões (controle): sem a Bolha, o ${name} chega a 8 m`, async (t) => {
    const result = await duel(t, 'b', weaponId, fire, { from: 8, to: 0, bubble: false });
    assert.ok(result.health < 100, 'o controle não feriu');
  });
}

// Parede com a face em z = face; "from" é onde o atirador parte. Devolve onde ele parou mais longe.
async function hook(t, id, { from, face, bubble }) {
  const game = await arena(t, id, 'grapple_gun');
  game.put(game.targetId, 20, 0);
  if (bubble) raiseBubble(game, id);
  game.wall({ y: [0, 7], z: [face - 0.3, face] });
  game.put(id, 0, from);
  game.aim(0, 1.6, face);
  game.trigger();
  let reached = from;
  game.frames(seconds(1), {}, () => { reached = Math.min(reached, game.body(id).z); });
  return reached;
}

for (const [side, id, from, face, limit] of [['de fora para dentro', 'b', 8, -10, 3.4], ['de dentro para fora', 'a', 0, -10, -3.6]]) {
  test(`T-54 decisões: o cabo do Gancho não agarra do outro lado da Bolha, ${side}`, async (t) => {
    const reached = await hook(t, id, { from, face, bubble: true });
    assert.ok(reached > limit, `atravessou a casca: z=${reached}`);
  });
}

for (const [label, from, face, bubble] of [['com tudo dentro da Bolha', 2.5, -2.5, true], ['sem a Bolha', 8, -10, false]]) {
  test(`T-54 decisões (c): o Gancho puxa ${label}`, async (t) => {
    const reached = await hook(t, 'b', { from, face, bubble });
    assert.ok(reached < from - 2, `não puxou: z=${reached}`);
  });
}

// O convidado "b" diz que acertou "a" num ponto antes da casca (ou na própria vítima, no controle).
async function claim(t, weaponId, { bubble, hitZ }) {
  const game = await arena(t, 'b', weaponId);
  if (bubble) raiseBubble(game, 'b');
  game.put('b', 0, 8);
  game.put('a', 0, 0);
  game.frames(1);
  game.host.game._gameTimeMs += 5000;
  game.host.game._onEventMessage('b', { type: MSG.SHOT, shooterId: 'b', weaponId, charge: 1, origin: { x: 0, y: 1.6, z: 8 },
    pellets: [{ hitPoint: { x: 0, y: 1, z: hitZ }, hitPlayerId: 'a', isHead: false, hitZone: 'body', distance: 8 - hitZ }] });
  game.frames(seconds(1));
  return game;
}

for (const [name, weaponId] of [['Gauss', 'gauss'], ['Arpão', 'harpoon']]) {
  test(`T-54 Nunca: o hitPoint forjado antes da casca não deixa o ${name} ferir`, async (t) => {
    const game = await claim(t, weaponId, { bubble: true, hitZ: 4 });
    assert.equal(game.health('a'), 100);
    assert.ok(Math.abs(game.body('a').z) < 0.1, 'puxou a vítima');
  });

  test(`T-54 Nunca (controle): sem a Bolha, o host aceita o acerto honesto do ${name}`, async (t) => {
    const game = await claim(t, weaponId, { bubble: false, hitZ: 0 });
    assert.ok(game.health('a') < 100);
  });
}

for (const [role, id] of [['host', 'a'], ['convidado', 'b']]) {
  test(`T-54 comp. 4 e T-56: a Cola-Tudo do ${role} gruda no encolhido e explode nele`, async (t) => {
    const game = await shrunk(t, id);
    const { targetId } = game;
    game.heal(100);
    game.put(id, 0, -3);
    toss(game, id, 'sticky_grenade', [0, -0.55, -0.835]);
    game.frames(seconds(0.5));
    game.put(targetId, 10, -10);
    game.put(id, -15, 15);
    game.frames(seconds(2));
    const [boom] = sentOf(game.host, MSG.GRENADE_EXPLODE).filter((msg) => msg.grenadeType === 'sticky_grenade');
    assert.ok(boom, 'não explodiu');
    assert.ok(Math.hypot(boom.point.x - 10, boom.point.z + 10) < 1, `não grudou: ${boom.point.x}, ${boom.point.z}`);
    assert.ok(game.health() < 40, `vida ${game.health()}`);
  });
}

const meshesOf = (peer) => {
  const found = [];
  for (const scene of new Set([peer.game.scene, peer.game.world.scene])) {
    scene.updateMatrixWorld(true);
    scene.traverse((node) => { if (node.isMesh) found.push(node); });
  }
  return found;
};

for (const [name, weaponId, fire, lead] of [['o disco', 'saw_launcher', (game) => game.trigger(), 0.82],
  ['o Bumerangue', 'boomerang', (game) => skill(game, game.shooterId), 0.75]]) {
  test(`T-54 comp. 9: a Galinha perde a vida com ${name}`, async (t) => {
    const game = await arena(t, 'a', weaponId);
    game.put('a', 0, 12);
    game.put('b', 0, -20);
    const before = new Set(meshesOf(game.host));
    toss(game, 'b', 'chicken_bomb', [0, -0.3, 1]);
    for (let i = 0; i < 200 && placed(game, 'chicken_bomb').length === 0; i++) game.frames(1);
    game.frames(2);
    assert.equal(placed(game, 'chicken_bomb').length, 1, 'sem Galinha');
    const box = new THREE.Box3();
    for (const mesh of meshesOf(game.host).filter((m) => !before.has(m))) box.expandByObject(mesh);
    const chicken = box.getCenter(new THREE.Vector3());
    const gap = 12 - chicken.z;
    assert.ok(gap > 6, `a Galinha já está a ${gap} m`);
    game.aim(0, 0.35, 12 - gap * lead);
    fire(game);
    // Até aqui a Galinha, a 7 m/s, ainda não alcançou ninguém.
    game.frames(Math.floor((gap - 2) / 7 / FRAME));
    assert.equal(sentOf(game.host, MSG.PLACED_REMOVE).length, 1, 'a Galinha não perdeu a vida');
    assert.equal(game.health('a'), 100);
  });
}
