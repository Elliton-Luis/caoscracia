// Estande da task 70, sobre o das tasks 53 e 54: host "a", convidado "b" e "c", um alvo sem tela.
// Cada máquina manda na própria pessoa; o host só aceita a posição do convidado pela mensagem de estado real.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../src/game.js';
import { GRENADES, UTILITY_IDS } from '../src/config.js';
import { MSG } from '../src/network/protocol.js';
import { WEIRD_UTILITIES } from '../src/weapon_groups.js';
import { mountMenu } from './fake_menu_dom.js';
import { drop, idleInput, player, sentOf } from './fake_party_game.js';
import { live, sceneMeshes } from './live_items_range.js';

export async function utility(t, options) {
  const game = await live(t, options);
  const { host, guest, peers } = game;
  for (const peer of peers) {
    peer.states = [];
    peer.game.net.hasConnectedPeers = () => true;
    peer.game.net.broadcastState = (msg) => peer.states.push(structuredClone(msg));
    if (peer !== game.shooter) peer.game._setupBindings();
    peer.game.input.isLocked = true;
  }
  const own = (id) => player(game.peerOf(id), id);
  const mirror = () => {
    for (const [from, to] of [[host, guest], [guest, host]]) {
      const { interpolator } = to.game;
      for (const msg of from.states.splice(0)) {
        const real = interpolator.pushSnapshot;
        interpolator.pushSnapshot = (id, state, now) => {
          if (player(to, id)) Object.assign(player(to, id), { x: state.x, y: state.y, z: state.z });
          return real.call(interpolator, id, state, now);
        };
        to.game._onStateMessage(from.id, msg);
        interpolator.pushSnapshot = real;
      }
    }
  };
  const step = (frames = 1) => { for (let i = 0; i < frames; i++) { game.step(); mirror(); } };
  const wait = (seconds) => step(Math.round(seconds / 0.05));
  // Anda de verdade, na própria máquina, com o olhar em -z.
  const walk = (id, seconds, input = { moveZ: 1 }) => {
    const peer = game.peerOf(id);
    peer.game.camera.quaternion.set(0, 0, 0, 1);
    peer.game.input.getMoveInput = () => ({ ...idleInput(), ...input });
    wait(seconds);
    peer.game.input.getMoveInput = idleInput;
  };
  const items = (type) => game.live(type);
  const leave = () => { drop(host, 'b'); step(2); };
  const changeMap = () => {
    for (const peer of peers) peer.game._loadMap = Game.prototype._loadMap;
    host.game._hostStartMapVote();
    host.game._hostFinishMapVote();
    wait(1);
  };
  // O pedido de arremesso do convidado, como foi para o host.
  const captured = () => {
    const receive = host.game._onEventMessage.bind(host.game);
    const kept = [];
    host.game._onEventMessage = (peerId, msg) => {
      if (msg.type === MSG.GRENADE_THROW) kept.push(structuredClone(msg));
      return receive(peerId, msg);
    };
    return { kept, send: (msg) => receive('b', structuredClone(msg)) };
  };
  const shots = (id) => sentOf(host, MSG.SHOT).filter((msg) => msg.shooterId === id).length;
  return { ...game, own, mirror, step, wait, walk, items, leave, changeMap, captured, shots, meshList: sceneMeshes };
}

// Ficha, menu, Só Bizarrice e o fim da lista, iguais para as quatro.
export function listing(id, name, cooldown) {
  test(`T-70 ficha: ${id} é ${name}, ${cooldown} s, no fim da lista e no Só Bizarrice, sem dano`, () => {
    const added = ['banana_peel', 'swap_grenade', 'fan', 'portal'];
    const old = ('frag flash recursion molotov smoke impulse heal vortex frog_mine c4 instant_wall trampoline decoy '
      + 'sticky_grenade bubble chicken_bomb cow_drop').split(' ');
    assert.deepEqual(UTILITY_IDS.filter((item) => !added.includes(item)), old);
    assert.ok(UTILITY_IDS.indexOf(id) >= old.length, `${id} fora do fim`);
    assert.deepEqual([GRENADES[id]?.name, GRENADES[id]?.cooldown, GRENADES[id]?.damage ?? 0], [name, cooldown, 0]);
    assert.ok(GRENADES[id].icon);
    assert.ok(WEIRD_UTILITIES.includes(id));
  });

  test(`T-70 comum: ${name} aparece na escolha de utilitárias do menu`, (t) => {
    const menu = mountMenu(t);
    menu.$('#btn-open-weapon-select').click();
    menu.$('[data-start-cat="utility"]').click();
    assert.ok(menu.$('#weapon-select-grid').textContent.includes(name));
  });
}

export const exists = (id) => assert.ok(GRENADES[id], `${id} ainda não existe`);
