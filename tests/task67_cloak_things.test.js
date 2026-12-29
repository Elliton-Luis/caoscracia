// Task 67, comportamentos 9, 13 e 16: o que fica preso à pessoa camuflada (marcadores, bandeira, corda, faísca).
import assert from 'node:assert/strict';
import test from 'node:test';
import { PlayerShadows } from '../src/player_shadows.js';
import { TeamMarkers } from '../src/team_markers.js';
import { World } from '../src/world.js';
import { cloaked, player, ROLES, THREE } from './task67_range.js';

function withGroup(peer) {
  const { world } = peer.game;
  world.group = new THREE.Group();
  peer.game.scene.add(world.group);
  return world;
}

for (const [role, id] of ROLES) {
  for (const active of [false, true]) {
    const who = active ? `o ${role} camuflado` : `controle, o ${role} sem camuflagem`;

    test(`T-67 comp. 9 e 16: a bandeira que ${who} carrega ${active ? 'some' : 'aparece'}`, async (t) => {
      const game = await cloaked(t, id, { activate: active });
      const world = withGroup(game.observer);
      world.setFlagPose = World.prototype.setFlagPose;
      const show = (carrierId) => {
        game.observer.game.flagState = { carrierId, position: { x: 3, y: 0, z: -3 }, dropped: !carrierId, scores: [] };
        game.observer.game._updateFlagDisplay();
        return world.flagVisual.visible;
      };
      assert.equal(show(game.me), !active);
      assert.equal(show(null), true, 'a bandeira solta não voltou');
    });

    test(`T-67 comp. 9: o marcador de líder sobre ${who} ${active ? 'some' : 'aparece'}`, async (t) => {
      const game = await cloaked(t, id, { activate: active });
      const world = withGroup(game.observer);
      world.updateLeaderMarker = World.prototype.updateLeaderMarker;
      game.observer.game.objectiveState = { leaderId: game.me };
      game.observer.game.objective.updateLeaderMarker();
      assert.equal(Boolean(world.leaderMarker?.mesh.visible), !active);
    });

    test(`T-67 comp. 9: a corda presa em ${who} ${active ? 'some' : 'aparece'} para o outro`, async (t) => {
      const game = await cloaked(t, id, { activate: active });
      const me = player(game.observer, game.me);
      const end = { x: 6, y: 1, z: me.z };
      game.host.game._emitOddWeaponEffect({ kind: 'fight_rope', ropeId: 'r', ownerId: game.targetId,
        a: { id: game.me, deaths: player(game.host, game.me).deaths }, b: { point: end }, durationMs: 5000 });
      game.step(4);
      game.step(4);
      assert.equal(game.rope(game.observer, me, end), !active);
    });

    test(`T-67 comp. 9: a granada grudada em ${who} ${active ? 'some' : 'aparece'} para o outro`, async (t) => {
      const game = await cloaked(t, id, { activate: active });
      for (const peer of game.peers) {
        const me = player(peer, game.me);
        peer.game.world.spawnGrenade({ id: 's', shooterId: game.targetId, grenadeType: 'sticky_grenade',
          origin: { x: me.x, y: 1, z: me.z }, velocity: { x: 0, y: 0, z: 0 }, fuse: 30 });
        peer.game.world.grenades.get('s').stuck = { playerId: game.me, side: 0 };
      }
      game.step(4);
      game.step(4);
      const { group } = game.observer.game.world.grenades.get('s');
      assert.equal(group.visible, !active);
    });

    test(`T-67 comp. 9: as faíscas de atordoamento em ${who} ${active ? 'somem' : 'aparecem'} para o outro`, async (t) => {
      const game = await cloaked(t, id, { activate: active });
      let sparks = 0;
      game.observer.game.world.addImpactSparks = () => { sparks++; };
      game.host.game._emitOddWeaponEffect({ kind: 'stun', targetId: game.me, weaponId: 'taser', durationMs: 1500 });
      for (let i = 0; i < 8; i++) game.step(6);
      assert.equal(sparks > 0, !active, `${sparks} faíscas`);
    });

    test(`T-67 comp. 9: a sombra de ${who} ${active ? 'some' : 'aparece'}`, async (t) => {
      const game = await cloaked(t, id, { activate: active });
      const shadows = new PlayerShadows(new THREE.Group());
      const me = player(game.observer, game.me);
      me.grounded = true;
      shadows.update(new Map([[me.id, me]]), () => ({ y: 0 }));
      assert.equal(shadows.mesh.count, active ? 0 : 1);
    });

    test(`T-67 comp. 13: o aliado vê o marcador de time e não vê o corpo: ${who}`, async (t) => {
      const game = await cloaked(t, id, { activate: active });
      const [me, ally] = [player(game.observer, game.me), player(game.observer, game.targetId)];
      me.teamId = ally.teamId = 0;
      const parent = new THREE.Group();
      new TeamMarkers(parent).update(game.observer.game.players, ally, { colorId: 'blue', points: [0, 0] });
      assert.equal(parent.children.filter((mesh) => mesh.visible).length, 1);
      me.inSight = true;
      game.step(4);
      assert.equal(player(game.observer, game.me).meshGroup.visible, !active);
    });

    test(`T-67 comp. 9: a marca de revelado sobre ${who} ${active ? 'some' : 'aparece'}`, async (t) => {
      const game = await cloaked(t, id, { activate: active });
      const world = withGroup(game.observer);
      const me = player(game.observer, game.me);
      me.oddStatus.reveal = Infinity;
      world.confettiMarkers = [];
      World.prototype.updateConfettiMarkers.call(world, game.observer.game.players, 0);
      assert.equal(world.confettiMarkers.some((marker) => marker.visible), !active);
    });

    test(`T-67 comp. 9: a poeira do Pisca-Pisca de ${who} ${active ? 'some' : 'aparece'}`, async (t) => {
      const game = await cloaked(t, id, { activate: active });
      let puffs = 0;
      game.observer.game.world.addSmokePuff = () => { puffs++; };
      const me = player(game.observer, game.me);
      Object.assign(me, { chaosInvisible: true, vx: 6, vz: 0 });
      me.oddStatus.nextDustAt = 0;
      game.observer.game._leaveBlinkDust(me);
      assert.equal(puffs, active ? 0 : 1);
    });
  }
}
