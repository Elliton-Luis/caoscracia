// Estande da task 73, sobre o da task 68. Cada bumerangue é um filho novo da cena; o caminho sai da posição dele.
import assert from 'node:assert/strict';
import { idleInput } from './fake_party_game.js';
import { FRAME, ready, seconds } from './boomerang_gun_range.js';

export { FRAME, ROLES, seconds } from './boomerang_gun_range.js';

// Segue o que cada tela põe no ar a partir de agora.
export function tracker(game) {
  const before = new Map(game.peers.map((peer) => [peer, new Set(peer.game.scene.children)]));
  const blades = new Map(game.peers.map((peer) => [peer, new Map()]));
  const air = new Map(game.peers.map((peer) => [peer, 0]));
  const sample = (frame) => {
    for (const peer of game.peers) {
      const now = peer.game.scene.children.filter((child) => child.isGroup && !before.get(peer).has(child));
      air.set(peer, now.length);
      for (const child of now) {
        if (!blades.get(peer).has(child)) blades.get(peer).set(child, []);
        blades.get(peer).get(child).push({ x: child.position.x, y: child.position.y, z: child.position.z, frame,
          boxes: [...peer.game.world.getColliders()] });
      }
    }
  };
  let frame = 0;
  const run = (time, input = {}, each = () => {}, step = () => game.frames(1, input)) => {
    for (let i = 0; i < seconds(time); i++) {
      each(i);
      step(i);
      sample(++frame);
    }
  };
  const fire = () => { game.trigger(); sample(frame += 2); };
  const paths = (peer) => [...blades.get(peer).values()];
  return { run, fire, paths, air: (peer) => air.get(peer) };
}

export async function lone(t, id) {
  const game = await ready(t, id);
  game.put(game.targetId, 25, 25);
  return { ...game, me: id, track: tracker(game) };
}

// O trecho a-b entra na caixa (encolhida, para não contar o raspão de uma quina)?
function crosses(a, b, box, slack = 0.08) {
  let [from, to] = [0, 1];
  for (const axis of ['X', 'Y', 'Z']) {
    const key = axis.toLowerCase();
    const [low, high] = [box[`min${axis}`] + slack, box[`max${axis}`] - slack];
    const delta = b[key] - a[key];
    if (Math.abs(delta) < 1e-9) {
      if (a[key] <= low || a[key] >= high) return false;
      continue;
    }
    const [one, two] = [(low - a[key]) / delta, (high - a[key]) / delta].sort((p, q) => p - q);
    [from, to] = [Math.max(from, one), Math.min(to, two)];
    if (from >= to) return false;
  }
  return true;
}

export function clean(game, peer, path) {
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    assert.ok(b.y > -0.1, `${peer.id}: abaixo do chão, y = ${b.y}`);
    // Vale o cenário daquele quadro: a parede que aparece depois não conta para trás.
    const box = a.boxes.find((one) => crosses(a, b, one));
    assert.equal(box, undefined, `${peer.id}: cruzou ${JSON.stringify(box)} de ${[a.x, a.y, a.z].map((v) => v.toFixed(2))} ` +
      `a ${[b.x, b.y, b.z].map((v) => v.toFixed(2))} no quadro ${b.frame}`);
  }
}

export const span = (path) => (path.at(-1).frame - path[0].frame) * FRAME;
export const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Um quadro dos dois lados; cada mensagem chega "lag" quadros depois, nos dois sentidos, em ordem.
export function delayed(game, lag) {
  const [host, guest] = game.peers;
  const queue = [];
  let now = 0;
  return (firing) => {
    now++;
    for (const peer of game.peers) {
      peer.game.input.getMoveInput = () => ({ ...idleInput(), fire: firing === peer.id });
      peer.game._fixedUpdate(FRAME);
    }
    for (const { msg } of guest.outbox.splice(0)) queue.push([now + lag, () => host.game._onEventMessage('b', msg)]);
    for (; guest.read < host.outbox.length; guest.read++) {
      const { to, except, msg } = host.outbox[guest.read];
      if (to === 'b' || (to === null && except !== 'b')) {
        queue.push([now + lag, () => guest.game._onEventMessage('a', structuredClone(msg))]);
      }
    }
    while (queue.length && queue[0][0] <= now) queue.shift()[1]();
  };
}
