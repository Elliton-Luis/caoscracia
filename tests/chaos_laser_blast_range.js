// Ajudas da rajada (task 63).
import assert from 'node:assert/strict';
import { skill } from './pack_weapons_6_range.js';
import { laser, seconds } from './chaos_laser_range.js';

// Rival a "meters" do atirador, "degrees" para a direita da mira.
export const at = (meters, degrees = 0) => ({
  x: meters * Math.sin(degrees * Math.PI / 180), z: -meters * Math.cos(degrees * Math.PI / 180),
});

export async function ready(t, id, spot = { x: 0, z: -6 }) {
  const game = await laser(t, id);
  game.put(game.targetId, spot.x, spot.z);
  game.heal();
  game.aim(0, 1.2, -6);
  game.frames(2);
  return game;
}

function watch(game, ids, act) {
  const top = Object.fromEntries(ids.map((id) => [id, { h: 0, vx: 0, vz: 0, up: 0 }]));
  act();
  game.frames(8, {}, () => ids.forEach((id) => {
    const body = game.body(id);
    const h = Math.hypot(body.vx, body.vz);
    if (h > top[id].h) Object.assign(top[id], { h, vx: body.vx, vz: body.vz });
    top[id].up = Math.max(top[id].up, body.vy);
  }));
  return top;
}

// Aperta o botão direito e devolve o maior empurrão do rival (ou de cada id pedido).
export function peak(game, ids) {
  const list = ids ?? [game.targetId];
  const top = watch(game, list, () => game.peerOf(game.shooterId).game.input.onScopeToggle());
  return ids ? top : top[game.targetId];
}

// Guarda a mensagem da rajada do convidado, para o teste repetir e estragar.
export async function recording(t) {
  const game = await ready(t, 'b');
  const [host] = game.peers;
  const receive = host.game._onEventMessage.bind(host.game);
  let log = [];
  host.game._onEventMessage = (peerId, msg) => { log.push(structuredClone(msg)); receive(peerId, msg); };
  game.frames(20);
  const usual = new Set(log.map((msg) => msg.type));
  log = [];
  skill(game, 'b');
  game.frames(3);
  const message = log.find((msg) => !usual.has(msg.type) && msg.type !== 'shot');
  assert.ok(message, `o botão direito não mandou mensagem: ${log.map((msg) => msg.type)}`);
  // Entrega "msg" ao host depois de "wait" segundos, com o rival de volta ao lugar.
  const replay = (msg, wait = 1.7) => {
    if (wait) {
      game.frames(seconds(wait));
      game.put('a', 0, -6);
      game.frames(2);
    }
    return watch(game, ['a'], () => assert.doesNotThrow(() => receive('b', structuredClone(msg)))).a.h;
  };
  return { game, replay, message };
}
