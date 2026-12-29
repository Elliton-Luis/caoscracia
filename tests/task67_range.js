// Estande da task 67, sobre o da task 65. O clarão e a camuflagem dependem do laço de desenho: loop() o roda.
import * as THREE from 'three';
import { Game } from '../src/game.js';
import { run } from './fake_party_game.js';
import { player, ready, seconds, setAll } from './fight_changers_range.js';

export { player, ready, run, seconds, setAll, THREE };
export const ROLES = [['host', 'a'], ['convidado', 'b']];

// O estande desliga o desenho dos bonecos dos outros; aqui roda o do jogo.
// Os lugares são os que o teste deu: sem isto, um retrato velho da rede moveria o boneco.
export function draw(peer) {
  const { interpolator } = peer.game;
  const { sample } = interpolator;
  interpolator.sample = () => null;
  Game.prototype._updateRemotePlayers.call(peer.game, peer.now, 1 / 64);
  interpolator.sample = sample;
}
// Idem para a arma na própria mão.
export const drawOwn = (peer) => Game.prototype._updateFirstPersonWeaponSprite.call(peer.game, 1 / 64);

// Peças desenhadas na tela de "peer" a até 1,2 m (no chão) do boneco de "id". Sombras (instâncias) ficam fora.
export function drawnNear(peer, id) {
  const person = player(peer, id);
  const center = person.meshGroup.position;
  let count = 0;
  const world = new THREE.Vector3();
  for (const scene of new Set([peer.game.scene, peer.game.world.scene])) {
    scene.updateMatrixWorld(true);
    scene.traverseVisible((object) => {
      if (!(object.isMesh || object.isSprite || object.isPoints || object.isLine) || object.isInstancedMesh) return;
      if (object.material.visible === false) return;
      object.getWorldPosition(world);
      if (Math.hypot(world.x - center.x, world.z - center.z) < 1.2) count++;
    });
  }
  return count;
}

// "me" se camufla de verdade; "observer" é o outro jogador, a 6 m.
export async function cloaked(t, id, { activate = true } = {}) {
  const game = await ready(t, id, 'cloak_device');
  const me = game.shooterId;
  const mine = game.peerOf(me);
  const observer = game.peerOf(game.targetId);
  // Anda os dois e desenha a tela do observador.
  const step = (frames = 4, held = {}) => {
    game.frames(frames, held);
    run(observer, 50);
    draw(observer);
  };
  const seen = () => drawnNear(observer, me);
  const use = () => {
    game.trigger();
    step(10);
  };
  step(10);
  const shown = seen();
  if (activate) use();
  return { ...game, me, mine, observer, step, seen, use, shown };
}
