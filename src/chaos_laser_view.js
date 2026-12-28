// Feixe do Raio do Caos na tela: um conjunto de malhas por atirador, reaproveitado entre os pulsos.
import * as THREE from 'three';
import { PLAYER, WEAPONS } from './config.js';
import { LaserHum } from './laser_hum.js';
import { bodyScaleOf } from './shrink.js';

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const _eye = new THREE.Vector3();
const _aim = new THREE.Vector3();
const _muzzle = new THREE.Vector3();
const _end = new THREE.Vector3();
const raycaster = new THREE.Raycaster();

const glow = (color, opacity) => new THREE.MeshBasicMaterial({
  color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
});

function createParts() {
  const beam = (radius) => new THREE.CylinderGeometry(radius, radius, 1, 8, 1, true).rotateX(Math.PI / 2);
  const color = WEAPONS.chaos_laser.tracerColor;
  return {
    core: [beam(0.028), glow(0xffffff, 0.95)],
    halo: [beam(0.085), glow(color, 0.5)],
    muzzle: [new THREE.IcosahedronGeometry(0.055, 0), glow(0xf5d0fe, 0.9)],
    flare: [new THREE.IcosahedronGeometry(0.26, 0), glow(color, 0.65)],
    spark: [new THREE.OctahedronGeometry(0.42, 0), glow(0x22d3ee, 0.8)],
  };
}

const isBeaming = (player) => Boolean(player.alive && player.beaming && WEAPONS[player.weaponId]?.laser);

export class LaserBeams {
  constructor(game) {
    this.game = game;
    this.beams = new Map();
    this.parts = createParts();
    this.hum = new LaserHum(game.audio);
    this.time = 0;
  }

  update(dt) {
    const { game } = this;
    this.time += dt;
    const isLive = game.inMatch && game.world && !game._matchEnded && !game._ruleVoteOpen;
    const shooters = isLive ? [...game.players.values()].filter(isBeaming) : [];
    const active = new Set(shooters.map((player) => player.id));
    for (const [id, beam] of this.beams) {
      if (!active.has(id)) beam.group.visible = false;
    }
    for (const player of shooters) this._draw(player);
    this.hum.update(shooters);
  }

  clear() {
    for (const { group } of this.beams.values()) group.removeFromParent();
    this.beams.clear();
    this.hum.update([]);
  }

  _beamOf(id) {
    let beam = this.beams.get(id);
    if (!beam) {
      const group = new THREE.Group();
      beam = { group };
      for (const [name, [geometry, material]] of Object.entries(this.parts)) {
        beam[name] = new THREE.Mesh(geometry, material);
        beam[name].frustumCulled = false;
        group.add(beam[name]);
      }
      this.game.scene.add(group);
      this.beams.set(id, beam);
    }
    return beam;
  }

  _draw(player) {
    const beam = this._beamOf(player.id);
    this._aimFrom(player);
    this._findEnd(player);
    this._findMuzzle(player);
    const length = _muzzle.distanceTo(_end);
    const pulse = 1 + Math.sin(this.time * 55) * 0.22;
    for (const mesh of [beam.core, beam.halo]) {
      mesh.position.lerpVectors(_muzzle, _end, 0.5);
      mesh.quaternion.setFromUnitVectors(Z_AXIS, _aim.subVectors(_end, _muzzle).normalize());
      mesh.scale.set(pulse, pulse, length);
    }
    beam.muzzle.position.copy(_muzzle);
    for (const [mesh, spin] of [[beam.flare, 7], [beam.spark, -11]]) {
      mesh.position.copy(_end);
      mesh.rotation.set(this.time * spin, this.time * spin * 0.7, 0);
      mesh.scale.setScalar(pulse * (0.85 + Math.random() * 0.3));
    }
    beam.group.visible = true;
  }

  _aimFrom(player) {
    if (player === this.game.localPlayer) {
      _eye.copy(player.getEyePosition());
      _aim.set(0, 0, -1).applyQuaternion(this.game.camera.quaternion).normalize();
      return;
    }
    const height = player.crouching ? PLAYER.CROUCH_EYE_HEIGHT : PLAYER.EYE_HEIGHT;
    _eye.set(player.x, player.y + height * bodyScaleOf(player), player.z);
    const flat = Math.cos(player.pitch);
    _aim.set(-Math.sin(player.yaw) * flat, Math.sin(player.pitch), -Math.cos(player.yaw) * flat);
  }

  // Até o primeiro jogador ou superfície; a Bolha corta antes.
  _findEnd(player) {
    const { game } = this;
    const range = WEAPONS[player.weaponId].maxRange;
    raycaster.set(_eye, _aim);
    raycaster.far = range;
    const solids = game.world.getSolidMeshesForRay?.(_eye, _aim, range) ?? game.world.getSolidMeshes();
    const [hit] = raycaster.intersectObjects([...solids, ...game._listShotTargetMeshes(player.id)], false);
    const hitPoint = hit ? hit.point : _end.copy(_eye).addScaledVector(_aim, range);
    const [pellet] = game.world.clipShot?.(_eye, [{ hitPoint }]) ?? [{ hitPoint }];
    _end.copy(pellet.hitPoint);
  }

  _findMuzzle(player) {
    const model = player === this.game.localPlayer ? player.viewmodelWeapon : player.remoteWeaponMesh;
    const flash = model?.userData.muzzleFlash;
    if (flash) flash.getWorldPosition(_muzzle);
    else _muzzle.copy(_eye);
  }
}
