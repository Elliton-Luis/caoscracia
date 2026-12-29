// Estande da task 66, sobre o das tasks 53 e 54: host "a", convidado "b" e "c", um alvo sem tela.
// Suposições: o marcador é uma granada do World que some onde para; a vaca pousada é uma colisão nova,
// como o Muro; o mugido é um método do audio com "moo", "cow" ou "vaca" no nome.
// "type" troca a utilitária: os controles usam o Muro, que já existe.
import assert from 'node:assert/strict';
import { FlagRound } from '../src/flag_mode.js';
import { Game } from '../src/game.js';
import { live, sceneMeshes } from './live_items_range.js';

export const flying = (game) => game.host.game.world.grenades.size;
export const inside = (box, x, z) => x > box.min.x && x < box.max.x && z > box.min.z && z < box.max.z;

export async function herd(t, options) {
  const game = await live(t, options);
  const moos = new Map(game.peers.map((peer) => [peer, 0]));
  for (const peer of game.peers) {
    const { audio } = peer.game;
    peer.game.audio = new Proxy({}, { get: (_, key) => (...args) => {
      if (/moo|cow|vaca/i.test(String(key))) moos.set(peer, moos.get(peer) + 1);
      return audio[key](...args);
    } });
  }
  const solid = (peer = game.host) => game.colliders(peer).length > 0;
  const box = (peer = game.host) => game.boxOf(game.colliders(peer));
  // Joga o marcador e espera a vaca pousar.
  const drop = ({ by = 'a', from = [0, 0], type = 'cow_drop', during = () => {} } = {}) => {
    game.toss(type, { by, from });
    during();
    assert.ok(game.until(() => solid(), 8, during) !== null, `${type} não pousou`);
    const cow = box();
    return { cow, x: (cow.min.x + cow.max.x) / 2, z: (cow.min.z + cow.max.z) / 2 };
  };
  // Onde a vaca cai quando sai de [0, 0]. Depois espera ela sumir e a recarga.
  const aimed = (by = 'a') => {
    const spot = drop({ by });
    game.stand(by, -22, -22);
    game.wait(40);
    assert.ok(!solid(), 'a primeira vaca ficou');
    game.park();
    return spot;
  };
  // Mantém as pessoas no lugar até o pouso.
  const under = (spot, ids, by = 'a') => {
    let landed = false;
    drop({ by, during: () => { landed ||= solid(); if (!landed) ids.forEach((id) => game.stand(id, spot.x, spot.z)); } });
    game.wait(0.3);
  };
  // Um tiro no meio do objeto, a 3 m dele.
  const shot = ({ cow, x, z }, seconds = 0.3) => {
    game.stand('a', x, z + 3);
    game.trigger({ x, y: (cow.min.y + cow.max.y) / 2, z });
    game.wait(seconds);
  };
  // Troca o mapa depois de "seconds" e confere que não sobrou nada do que a utilitária criou.
  const changeMap = (type, seconds) => {
    const before = new Map(game.peers.map((peer) => [peer, new Set(sceneMeshes(peer))]));
    game.toss(type);
    game.wait(seconds);
    const made = new Map(game.peers.map((peer) => [peer, sceneMeshes(peer).filter((m) => !before.get(peer).has(m))]));
    for (const peer of game.peers) assert.ok(made.get(peer).length > 0, `${peer.id}: nada para limpar`);
    for (const peer of game.peers) peer.game._loadMap = Game.prototype._loadMap;
    game.host.game._hostStartMapVote();
    game.host.game._hostFinishMapVote();
    game.wait(4);
    for (const peer of game.peers) {
      const left = new Set(sceneMeshes(peer));
      assert.equal(made.get(peer).filter((m) => left.has(m)).length, 0, `${peer.id}: sobrou`);
      assert.equal(peer.game.world.getColliders().length, game.host.game.world.getColliders().length, peer.id);
    }
  };
  return { ...game, moos: (peer = game.host) => moos.get(peer), solid, box, drop, aimed, under, shot, changeMap };
}

// Golpe de Estado de verdade, com o relógio da rodada parado: o dispositivo fica caído ou armado no ponto.
function coupDevice(game, fields) {
  for (const peer of game.peers) {
    peer.game.input.keys = new Set();
    peer.game._matchObjective = 'coup';
    peer.game.mapData.coupSites = [{ x: 25, y: 0, z: 25 }, { x: -25, y: 0, z: 25 }];
    peer.game.coup.start();
  }
  game.wait(1);
  const { round } = game.host.game.coup;
  round.step = () => false;
  Object.assign(round, { phaseEndsAt: 1e12, carrierId: null, ...fields });
  game.wait(1);
  game.park();
}

// Cada ponto protegido fica onde a vaca cairia: sem a regra, ela o cobre.
export const PROTECTED = {
  'um respawn': (game, spot) => {
    for (const { game: peer } of game.peers) peer.mapData.spawns = [...peer.mapData.spawns, { ...spot, yaw: 0 }];
  },
  'a bandeira': (game, spot) => {
    for (const { game: peer } of game.peers) {
      peer.mapData.flagTower = spot;
      peer.flagState = { carrierId: null, position: spot, dropped: false, scores: [] };
    }
    game.host.game.flagRound = new FlagRound(spot, {});
  },
  'o dispositivo caído': (game, spot) => coupDevice(game, { phase: 'live', dropped: spot }),
  'o dispositivo armado': (game, spot) => coupDevice(game, { phase: 'armed', armedAt: spot }),
};
