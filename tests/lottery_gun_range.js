// Estande da Loteria (task 52): Game real; o teste força o efeito pelo Math.random e só observa o que o jogo emite.
import assert from 'node:assert/strict';
import { MSG } from '../src/network/protocol.js';
import { FRAME, range, relay } from './grenade_range.js';
import { player, sentOf } from './fake_party_game.js';

export { FRAME, relay };

export const WEIGHTS = { bala: 14, sniper: 6, chumbo: 10, missil: 8, vento: 8, cola: 7, frag: 6, molotov: 6, flash: 6,
  smoke: 6, impulse: 6, heal: 6, vortex: 6, recursion: 3, confete: 8 };
export const GRENADE_IDS = ['frag', 'molotov', 'flash', 'smoke', 'impulse', 'heal', 'vortex', 'recursion'];
export const ROCKET_IDS = ['missil', 'vento', 'cola'];
const TOTAL = 106;

// Dano no corpo a 3 m: AK-47, Sniper e os 8 chumbos da Escopeta.
const DAMAGE = { 26: 'bala', 31: 'sniper', 156: 'chumbo', 0: 'confete' };
// Raio da explosão de cada projétil original.
const ROCKET = { 4.5: 'missil', 6: 'vento', 3.8: 'cola' };

export const TARGET = { x: 0, y: 1.0, z: -3 };

export async function lottery(t, shooterId = 'b') {
  const game = await range(t, { weaponId: 'lottery_gun', shooterId });
  const { host, guest, shooter, peers } = game;
  const roll = (value) => Math.random.mock.mockImplementation(() => value);
  const logs = new Map(peers.map((peer) => {
    const log = { spawnRocket: [], spawnGrenade: [], addTracer: [] };
    const { world } = peer.game;
    for (const name of Object.keys(log)) {
      const original = world[name];
      world[name] = (...args) => { log[name].push(args); return original.apply(world, args); };
    }
    return [peer, log];
  }));
  const log = (peer = host) => logs.get(peer);
  game.stand('c', 0, -3);
  const render = (peer) => {
    for (const body of peer.game.players.values()) {
      body.meshGroup?.position.set(body.x, body.y, body.z);
      body.meshGroup?.updateMatrixWorld(true);
    }
  };
  const clear = () => {
    host.outbox.length = 0;
    guest.read = 0;
    for (const peer of peers) {
      for (const id of [...peer.game.world.rockets.keys()]) peer.game.world.removeRocket(id);
      for (const id of [...peer.game.world.grenades.keys()]) peer.game.world.removeGrenade(id);
      for (const list of Object.values(log(peer))) list.length = 0;
    }
  };
  const health = (value, id = 'c') => peers.forEach((peer) => {
    const body = player(peer, id);
    if (!body.alive) body.setAlive(true);
    body.health = value;
  });
  // Um clique de verdade; devolve as mensagens que saíram, sem entregá-las.
  const click = (point = TARGET) => {
    render(host);
    shooter.game.input.getMoveInput = () => ({ moveX: 0, moveZ: 0, jump: false, sprint: false, crouch: false, fire: false });
    shooter.game._fixedUpdate(FRAME);
    const before = shooter.outbox.length;
    game.fire(point, false);
    return shooter.outbox.slice(before);
  };
  // Quadros sem gatilho, para a cadência e a recarga do atirador passarem.
  const wait = (seconds) => game.step(Math.ceil(seconds / FRAME));

  // O pedido que o convidado manda ao host em um clique.
  const request = (point = TARGET) => {
    wait(2.5);
    guest.outbox.length = 0;
    const sent = click(point).map((entry) => entry.msg).filter((msg) => msg.type !== MSG.STATE);
    assert.equal(sent.length, 1, `o clique do convidado mandou ${sent.length} pedidos`);
    guest.outbox.length = 0;
    return structuredClone(sent[0]);
  };

  // O que o host criou desde a última limpeza: um nome da tabela, ou 'recusado' se não saiu a mensagem de efeito.
  const observe = (target = 'c') => {
    const { spawnRocket, spawnGrenade } = log(host);
    const hurt = Math.round(500 - player(host, target).health);
    const sent = sentOf(host, MSG.WEAPON_EFFECT).length;
    const found = [
      ...spawnRocket.map(([rocket]) => ROCKET[rocket.splashRadius] ?? `míssil de raio ${rocket.splashRadius}`),
      ...spawnGrenade.map(([grenade]) => grenade.grenadeType),
      ...(hurt ? [DAMAGE[hurt] ?? `dano ${hurt}`] : []),
    ];
    assert.ok(found.length <= 1, `um clique, ${found.length} efeitos: ${found}`);
    assert.equal(sent, found.length ? 1 : Math.min(sent, 1), `${sent} mensagens de efeito para: ${found}`);
    return sent ? found[0] ?? 'confete' : 'recusado';
  };
  // Entrega o pedido ao host como vindo de "b", "afterMs" depois.
  const inject = (msg, value, afterMs = 2500, target = 'c') => {
    clear();
    health(500, target);
    host.game._gameTimeMs += afterMs;
    render(host);
    roll(value);
    host.game._onEventMessage('b', structuredClone(msg));
    return observe(target);
  };
  return { ...game, roll, log, render, clear, health, click, wait, request, observe, inject };
}

// Varre os 106 pontos do sorteio: cada peso inteiro ocupa exatamente esse número deles.
export function survey(game, msg) {
  const counts = {};
  const values = {};
  for (let i = 0; i < TOTAL; i++) {
    const value = (i + 0.5) / TOTAL;
    const effect = game.inject(msg, value);
    counts[effect] = (counts[effect] ?? 0) + 1;
    values[effect] ??= value;
  }
  return { counts, values };
}

// Valor do Math.random que dá cada efeito, descoberto no próprio jogo.
export async function forced(t) {
  const game = await lottery(t);
  const msg = game.request();
  const { counts, values } = survey(game, msg);
  assert.deepEqual(counts, WEIGHTS);
  game.clear();
  game.health(100);
  return { ...game, msg, values };
}
