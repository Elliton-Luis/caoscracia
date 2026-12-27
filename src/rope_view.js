// Cordas do Arpão e do Gancho na tela. Só desenho: quem puxa é harpoon.js.
import * as THREE from 'three';
import { seesBody } from './harpoon.js';

const THICKNESS = 0.025;
const MISS_SECONDS = 0.35;
const HOOK_SPEED_SECONDS = 1.7;
const ARRIVAL_DISTANCE = 1.6;
const CHEST_HEIGHT = 0.95;
const HAND_OFFSET = [0.18, -0.13, -0.6];
const Z_AXIS = new THREE.Vector3(0, 0, 1);

const _from = new THREE.Vector3();
const _to = new THREE.Vector3();
const _along = new THREE.Vector3();

export class Ropes {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.geometry = new THREE.BoxGeometry(THICKNESS, THICKNESS, 1);
    this.material = new THREE.MeshBasicMaterial({ color: 0xe7c98a });
  }

  showShot(shooterId, config, pellets) {
    const pellet = pellets[0];
    if (!config.rope || !pellet) return;
    const hooked = config.hook && pellet.hitNormal && !pellet.hitPlayerId;
    this._add({ shooterId, weaponId: config.id, point: { ...pellet.hitPoint },
      kind: hooked ? 'hook' : 'miss', duration: hooked ? HOOK_SPEED_SECONDS : MISS_SECONDS });
  }

  link(shooterId, targetId, weaponId, duration, stopDistance) {
    this._add({ shooterId, weaponId, targetId, kind: 'pull', duration, stopDistance });
  }

  _add(rope) {
    // Um alvo só é puxado por uma corda: a nova tira a antiga.
    this._removeWhere((other) => other.shooterId === rope.shooterId || (rope.targetId && other.targetId === rope.targetId));
    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.visible = false;
    this.game.scene.add(mesh);
    this.list.push({ ...rope, age: 0, closest: Infinity, mesh });
  }

  update(dt) {
    this._removeWhere((rope) => {
      rope.age += dt;
      return rope.age >= rope.duration || !this._stretch(rope);
    });
  }

  clear() {
    this._removeWhere(() => true);
  }

  _removeWhere(isDone) {
    this.list = this.list.filter((rope) => {
      if (!isDone(rope)) return true;
      this.game.scene.remove(rope.mesh);
      return false;
    });
  }

  // Devolve false quando a corda não pode mais existir.
  _stretch(rope) {
    const shooter = this.game.players.get(rope.shooterId);
    if (!shooter?.alive || shooter.weaponId !== rope.weaponId) return false;
    this._placeHand(shooter);
    if (rope.kind === 'pull') {
      const target = this.game.players.get(rope.targetId);
      if (!target?.alive) return false;
      const gap = Math.hypot(target.x - shooter.x, target.y - shooter.y, target.z - shooter.z);
      if (gap <= rope.stopDistance + 0.2 || this.game.world.isShieldedFrom?.(_from, target) ||
          !seesBody(_from, target, this.game.world.getColliders())) return false;
      _to.set(target.x, target.y + CHEST_HEIGHT, target.z);
    } else {
      _to.copy(rope.point);
      if (rope.kind === 'miss') _to.lerpVectors(_from, rope.point, Math.sin((rope.age / rope.duration) * Math.PI));
      else if (!this._stillHooked(rope, shooter)) return false;
    }
    _along.subVectors(_to, _from);
    rope.mesh.scale.z = _along.length();
    rope.mesh.position.copy(_from).addScaledVector(_along, 0.5);
    rope.mesh.quaternion.setFromUnitVectors(Z_AXIS, _along.normalize());
    rope.mesh.visible = true;
    return true;
  }

  // O dono sabe que soltou; as outras telas percebem quando ele chega ou começa a se afastar.
  _stillHooked(rope, shooter) {
    if (shooter === this.game.localPlayer) return Boolean(shooter.grapple?.hook);
    const gap = Math.hypot(rope.point.x - shooter.x, rope.point.y - shooter.y - CHEST_HEIGHT, rope.point.z - shooter.z);
    rope.closest = Math.min(rope.closest, gap);
    return gap > ARRIVAL_DISTANCE && gap < rope.closest + 1;
  }

  _placeHand(shooter) {
    const { camera, localPlayer } = this.game;
    if (shooter === localPlayer) _from.set(...HAND_OFFSET).applyQuaternion(camera.quaternion).add(camera.position);
    else _from.set(shooter.x, shooter.y + 1.2, shooter.z);
  }
}
