// Objetos fixos das utilitárias de colocar: estado em todas as máquinas, criados e removidos pelo host.
import { PLAYER } from './config.js';
import { MSG } from './network/protocol.js';
import { followChicken, receiveChickenMove } from './chicken.js';
import { showHurt, startCowDrop } from './cow_drop.js';
import { listDecoyShadows, stepLiveViews } from './live_item_view.js';
import { placePortal } from './portal.js';
import { distanceToBox, PLACED_TYPES, placedBox, snapYaw } from './placed_item_shapes.js';
import { ejectFromWalls, launchFromTrampolines } from './placed_items_bodies.js';
import { detonateC4, updateDetonatorHud } from './placed_items_detonator.js';
import { isSpotFree, MINE_FUSE, stepMinesAndWalls, WALL_WAIT_SECONDS } from './placed_items_host.js';
import { animatePlacedView, attachPlacedView, crackPlacedView, detachPlacedView } from './placed_items_view.js';
import { bodyScaleOf } from './shrink.js';
import { clearStickyGrenades, receiveStick, stepStickyGrenades } from './sticky.js';

const GUEST_REST_SECONDS = 3;
const GRENADE_RADIUS = 0.14;
// Distância até onde um objeto conta como apoiado numa superfície.
const SUPPORT_REACH = 0.2;

// O sapo encara quem o jogou; o Muro vira em passos de 90 graus.
function placedYaw(itemType, throwYaw) {
  if (itemType === 'frog_mine') return throwYaw + Math.PI;
  return PLACED_TYPES[itemType].solid ? snapYaw(throwYaw) : throwYaw;
}

export class PlacedItems {
  constructor(game) {
    this.game = game;
    this.items = new Map();
    this.pending = [];
    this.detonatorReady = false;
    this.stickySeconds = null;
    this.wilting = [];
  }

  has(id) {
    return this.items.has(id) || this.pending.some(({ item }) => item.id === id);
  }

  // Host: a utilitária arremessada assentou e vira objeto.
  settle(grenade, point) {
    const { game } = this;
    const itemType = grenade.grenadeType;
    const ownerId = grenade.ownerId ?? grenade.shooterId;
    if (!game.isHost || game._matchEnded || !game.players.has(ownerId) || point.y < -0.5) return;
    let base = { x: point.x, y: point.y, z: point.z };
    if (itemType !== 'c4' || !grenade.touched) {
      const ground = game.world.getGroundBelow(point).y - 0.05;
      base.y = itemType === 'c4' ? ground + GRENADE_RADIUS : ground;
    }
    const item = {
      id: grenade.id, itemType, ownerId, point: base, yaw: placedYaw(itemType, grenade.throwYaw ?? 0),
      thrownAt: game._gameTimeMs - grenade.age * 1000,
    };
    if (itemType === 'cow_drop') return startCowDrop(this, item);
    if (itemType === 'portal') return placePortal(this, item, point);
    if (itemType !== 'instant_wall') this.create(item);
    else if (isSpotFree(this.game, placedBox({ itemType, ...base, yaw: item.yaw }))) this.create(item);
    else this.pending.push({ item, wait: WALL_WAIT_SECONDS });
  }

  // Convidado: a utilitária fica parada onde bateu até o host avisar.
  restOnGuest(grenade) {
    Object.assign(grenade, { restLeft: GUEST_REST_SECONDS, vx: 0, vy: 0, vz: 0 });
    grenade.group.position.set(grenade.x, grenade.y, grenade.z);
  }

  create(item) {
    // Sem criar o novo, não se remove o antigo.
    if (this.items.has(item.id)) return;
    const owned = [...this.items.values()].filter((o) => o.ownerId === item.ownerId && o.itemType === item.itemType);
    const { limit } = PLACED_TYPES[item.itemType];
    for (const old of owned.slice(0, Math.max(0, owned.length - limit + 1))) this.remove(old.id);
    const { id, itemType, ownerId, point, yaw } = item;
    this.add(item);
    this.game.net.broadcastEvent({ type: MSG.PLACED_ADD, id, itemType, ownerId, point, yaw });
    this.pushLocalPlayerOut(itemType);
  }

  pushLocalPlayerOut(itemType) {
    if (PLACED_TYPES[itemType]?.solid && this.game.localPlayer) this.moveBody(this.game.localPlayer);
  }

  add({ id, itemType, ownerId, point, yaw, health, thrownAt }) {
    const type = PLACED_TYPES[itemType];
    if (!type || this.items.has(id) || ![point?.x, point?.y, point?.z, yaw].every(Number.isFinite)) return;
    const item = {
      id, itemType, ownerId, x: point.x, y: point.y, z: point.z, yaw,
      health: health ?? type.health, age: 0, thrownAt, triggerLeft: null,
    };
    this.items.set(id, item);
    this.game.world.removeGrenade(id);
    attachPlacedView(this.game.world, item, this.game);
    if (type.solid && item.health < type.health / 2) crackPlacedView(this.game.world, item);
  }

  drop(id, broken = false) {
    const item = this.items.get(id);
    if (!item) return;
    this.items.delete(id);
    detachPlacedView(this.game.world, item, broken, this.wilting);
  }

  remove(id, broken = false) {
    const item = this.items.get(id);
    if (!item) return;
    this.drop(id, broken);
    this.game.net.broadcastEvent({ type: MSG.PLACED_REMOVE, id, ...(broken ? { broken } : {}) });
    if (PLACED_TYPES[item.itemType].solid) this.removeUnsupported(placedBox(item));
  }

  // O que estava no Muro e ficaria no ar some junto, sem explodir.
  removeUnsupported(wall) {
    const { world } = this.game;
    for (const item of [...this.items.values()]) {
      if (PLACED_TYPES[item.itemType].solid || distanceToBox(item, wall) > SUPPORT_REACH) continue;
      const onGround = item.y - world.getGroundBelow(item).y <= SUPPORT_REACH;
      if (!onGround && !world.getColliders().some((box) => distanceToBox(item, box) <= SUPPORT_REACH)) this.remove(item.id);
    }
  }

  receive(peerId, msg) {
    if (this.game.isHost) {
      if (msg.type === MSG.PLACED_DETONATE) detonateC4(this, peerId);
      return;
    }
    if (msg.type === MSG.PLACED_ADD) {
      this.add(msg);
      this.pushLocalPlayerOut(msg.itemType);
    }
    else if (msg.type === MSG.PLACED_REMOVE) this.drop(msg.id, msg.broken);
    else if (msg.type === MSG.GRENADE_STICK) receiveStick(this.game, msg);
    else {
      const item = this.items.get(msg.id);
      if (!item) return;
      if (msg.type === MSG.PLACED_TRIGGER) item.triggerLeft = MINE_FUSE;
      if (msg.type === MSG.PLACED_MOVE) receiveChickenMove(item, msg);
      if (msg.type === MSG.PLACED_HURT) showHurt(this.game, item, msg.health);
    }
  }

  snapshot() {
    return [...this.items.values()].map(({ id, itemType, ownerId, x, y, z, yaw, health }) =>
      ({ id, itemType, ownerId, point: { x, y, z }, yaw, health }));
  }

  restore(list) {
    for (const data of list ?? []) this.add(data);
  }

  step(dt) {
    for (const item of this.items.values()) animatePlacedView(item, dt, MINE_FUSE);
    if (this.game.isHost && !this.game._matchEnded) stepMinesAndWalls(this, dt);
    for (const item of this.items.values()) if (PLACED_TYPES[item.itemType].moves) followChicken(this, item, dt);
    stepLiveViews(this, dt);
    stepStickyGrenades(this);
    updateDetonatorHud(this);
  }

  decoyShadows() {
    return listDecoyShadows(this.items);
  }

  moveBody(body, radius = PLAYER.RADIUS * bodyScaleOf(body), height = PLAYER.HEIGHT * bodyScaleOf(body)) {
    if (!this.items.size || body.alive === false) return;
    const { world, mapData } = this.game;
    const walls = [...this.items.values()].filter((item) => PLACED_TYPES[item.itemType].solid);
    const boxes = walls.map(placedBox);
    const trapping = ejectFromWalls(body, boxes, world.getColliders(), mapData.size / 2, radius, height);
    // Sem saída, o Muro é que some; só o host remove.
    if (this.game.isHost) for (const box of trapping) this.remove(walls[boxes.indexOf(box)].id, true);
    launchFromTrampolines(body, this.items.values());
  }

  removeFlying(matches) {
    for (const grenade of [...(this.game.world?.grenades?.values?.() ?? [])]) {
      if (PLACED_TYPES[grenade.grenadeType] && matches(grenade)) this.game.world.removeGrenade(grenade.id);
    }
  }

  removeOwner(ownerId, onlyType = null) {
    const matches = (ownedType, id) => id === ownerId && (!onlyType || ownedType === onlyType);
    this.removeFlying((g) => matches(g.grenadeType, g.ownerId));
    this.pending = this.pending.filter(({ item }) => !matches(item.itemType, item.ownerId));
    if (!this.game.isHost) return;
    for (const item of [...this.items.values()]) {
      if (matches(item.itemType, item.ownerId)) this.remove(item.id);
    }
  }

  clear() {
    for (const id of [...this.items.keys()]) this.drop(id);
    this.pending = [];
    this.removeFlying(() => true);
    clearStickyGrenades(this);
    for (const ghost of this.wilting.splice(0)) ghost.dispose();
    updateDetonatorHud(this);
  }
}
