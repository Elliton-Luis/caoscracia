// Feixe do Raio do Caos na tela: um conjunto de malhas por atirador, reaproveitado entre os pulsos.
import * as THREE from 'three';
import { PLAYER, WEAPONS } from './config.js';
import { LaserHum } from './laser_hum.js';
import { Weapon } from './weapon.js';
import { bodyScaleOf } from './shrink.js';

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const _eye = new THREE.Vector3();
const _aim = new THREE.Vector3();
const _muzzle = new THREE.Vector3();
const _end = new THREE.Vector3();
const _start = new THREE.Vector3();
const BLAST_SECONDS = 0.25;
const BLAST_LENGTH = 14;

const glow = (color, opacity) => new THREE.MeshBasicMaterial({
  color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
});

// Ponta na boca da arma, abrindo para +Z.
function createCone() {
  const geometry = new THREE.ConeGeometry(Math.tan((35 * Math.PI) / 180) * BLAST_LENGTH, BLAST_LENGTH, 20, 1, true)
    .translate(0, -BLAST_LENGTH / 2, 0).rotateX(-Math.PI / 2);
  const material = glow(WEAPONS.chaos_laser.tracerColor, 0.22);
  material.side = THREE.DoubleSide;
  return [geometry, material];
}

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
    this.cones = new Map();
    this.cone = createCone();
    // Só faz a conta do caminho: a mesma do disparo, com as quicadas.
    this.tracer = new Weapon(WEAPONS.chaos_laser);
  }

  blast(player, direction) {
    let cone = this.cones.get(player.id);
    if (!cone) {
      cone = { mesh: new THREE.Mesh(...this.cone) };
      cone.mesh.frustumCulled = false;
      this.game.scene.add(cone.mesh);
      this.cones.set(player.id, cone);
    }
    this._aimFrom(player);
    this._findMuzzle(player);
    cone.mesh.position.copy(_muzzle);
    cone.mesh.quaternion.setFromUnitVectors(Z_AXIS, _aim.set(direction.x, direction.y, direction.z).normalize());
    cone.left = BLAST_SECONDS;
    cone.mesh.visible = true;
  }

  _fadeCones(dt, isLive) {
    for (const cone of this.cones.values()) {
      cone.left -= dt;
      cone.mesh.visible = Boolean(isLive) && cone.left > 0;
      cone.mesh.scale.setScalar(1 - Math.max(0, cone.left) / BLAST_SECONDS * 0.7);
    }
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
    this._fadeCones(dt, isLive);
    this.hum.update(shooters);
  }

  clear() {
    for (const { group } of this.beams.values()) group.removeFromParent();
    this.beams.clear();
    for (const { mesh } of this.cones.values()) mesh.removeFromParent();
    this.cones.clear();
    this.hum.update([]);
  }

  _beamOf(id) {
    let beam = this.beams.get(id);
    if (beam) return beam;
    beam = { group: new THREE.Group(), segments: [], glints: [] };
    const add = (name) => {
      const mesh = new THREE.Mesh(...this.parts[name]);
      mesh.frustumCulled = false;
      beam.group.add(mesh);
      return mesh;
    };
    // Um trecho por quicada, mais o primeiro.
    for (let i = 0; i <= WEAPONS.chaos_laser.ricochetBounces; i++) beam.segments.push([add('core'), add('halo')]);
    for (let i = 0; i < WEAPONS.chaos_laser.ricochetBounces; i++) beam.glints.push(add('flare'));
    for (const name of ['muzzle', 'flare', 'spark']) beam[name] = add(name);
    this.game.scene.add(beam.group);
    this.beams.set(id, beam);
    return beam;
  }

  _draw(player) {
    const beam = this._beamOf(player.id);
    this._aimFrom(player);
    const pellet = this._findPath(player);
    this._findMuzzle(player);
    const points = [_muzzle, ...(pellet.bouncePoints ?? []), pellet.hitPoint];
    const pulse = 1 + Math.sin(this.time * 55) * 0.22;
    beam.segments.forEach((meshes, i) => this._stretch(meshes, points[i], points[i + 1], pulse));
    beam.glints.forEach((mesh, i) => {
      mesh.visible = i < points.length - 2;
      if (!mesh.visible) return;
      mesh.position.copy(points[i + 1]);
      mesh.scale.setScalar(pulse * 0.8);
    });
    beam.muzzle.position.copy(_muzzle);
    for (const [mesh, spin] of [[beam.flare, 7], [beam.spark, -11]]) {
      mesh.position.copy(pellet.hitPoint);
      mesh.rotation.set(this.time * spin, this.time * spin * 0.7, 0);
      mesh.scale.setScalar(pulse * (0.85 + Math.random() * 0.3));
    }
    beam.group.visible = true;
  }

  _stretch(meshes, from, to, pulse) {
    for (const mesh of meshes) {
      mesh.visible = Boolean(to);
      if (!to) continue;
      _start.copy(from);
      _end.copy(to);
      mesh.position.lerpVectors(_start, _end, 0.5);
      mesh.scale.set(pulse, pulse, _start.distanceTo(_end));
      mesh.quaternion.setFromUnitVectors(Z_AXIS, _end.sub(_start).normalize());
    }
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

  // As quicadas até o primeiro jogador ou superfície; a Bolha corta em qualquer trecho.
  _findPath(player) {
    const { game } = this;
    const { world } = game;
    const targets = world.getGrenadeHitMeshes?.(world.getRocketHitMeshes()) ?? [];
    const pellets = this.tracer.performHitscan(_eye, _aim, world.spatialGrid || world.getSolidMeshes(),
      game._listShotTargetMeshes(player.id), false, targets, null, WEAPONS.chaos_laser.ricochetBounces);
    return (world.clipShot?.(_eye, pellets) ?? pellets)[0];
  }

  _findMuzzle(player) {
    const model = player === this.game.localPlayer ? player.viewmodelWeapon : player.remoteWeaponMesh;
    const flash = model?.userData.muzzleFlash;
    if (flash) flash.getWorldPosition(_muzzle);
    else _muzzle.copy(_eye);
  }
}
