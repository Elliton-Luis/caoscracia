// Interpolação de estados remotos e agendamento de envio a 20 Hz.
// Completamente independente de Three.js.

import { NETWORK } from '../config.js';
import { RemoteClock, smoothPosition } from './remote_track.js';

const MAX_EXTRAPOLATION_MS = 150;
// Parado e sem mudança envia 4 vezes por segundo.
const IDLE_INTERVAL = 0.25;
const URGENT_KEYS = ['aiming', 'charging', 'beaming', 'crouching', 'umbrellaOpen', 'warpId'];
const MOTION_KEYS = ['x', 'y', 'z', 'yaw', 'pitch'];
const WORLD_KEYS = ['hunterPose', 'companyPose', 'hurricaneTime'];

export class StateInterpolator {
  constructor(delayMs = NETWORK.INTERPOLATION_DELAY_MS, maxBuffer = NETWORK.MAX_SNAPSHOT_BUFFER) {
    this.delayMs = delayMs;
    this.maxBuffer = maxBuffer;
    this.buffers = new Map();
    this.clocks = new Map();
    this.shown = new Map();
  }

  // Sem a hora de quem criou (boas-vindas e testes), vale a hora da chegada.
  _timeOf(playerId, snapshot, nowMs) {
    if (!Number.isFinite(snapshot.t)) return nowMs;
    let clock = this.clocks.get(playerId);
    if (!clock) this.clocks.set(playerId, (clock = new RemoteClock()));
    return clock.admit(snapshot, nowMs);
  }

  pushSnapshot(playerId, snapshot, nowMs = performance.now()) {
    const time = this._timeOf(playerId, snapshot, nowMs);
    if (time === null) return;
    let buf = this.buffers.get(playerId);
    if (!buf) {
      buf = [];
      this.buffers.set(playerId, buf);
    }

    buf.push({
      t: buf.length ? Math.max(time, buf[buf.length - 1].t + 1) : time,
      timed: Number.isFinite(snapshot.t),
      x: snapshot.x,
      y: snapshot.y,
      z: snapshot.z,
      vx: snapshot.vx ?? 0,
      vy: snapshot.vy ?? 0,
      vz: snapshot.vz ?? 0,
      yaw: snapshot.yaw,
      pitch: snapshot.pitch,
      crouching: Boolean(snapshot.crouching),
      umbrellaOpen: Boolean(snapshot.umbrellaOpen),
      aiming: Boolean(snapshot.aiming),
      charging: Boolean(snapshot.charging),
      beaming: Boolean(snapshot.beaming),
    });

    if (buf.length > this.maxBuffer) {
      buf.splice(0, buf.length - this.maxBuffer);
    }
  }

  // O relógio fica: posição de antes do teleporte que ainda chegue continua velha.
  clearPlayer(playerId) {
    this.buffers.delete(playerId);
    this.shown.delete(playerId);
  }

  clearAll() {
    this.buffers.clear();
    this.clocks.clear();
    this.shown.clear();
  }

  sample(playerId, nowMs = performance.now()) {
    const raw = this._sampleRaw(playerId, nowMs);
    if (!raw || !this.buffers.get(playerId).at(-1).timed) return raw;
    let shown = this.shown.get(playerId);
    if (!shown) this.shown.set(playerId, (shown = {}));
    return smoothPosition(shown, raw, nowMs);
  }

  _sampleRaw(playerId, nowMs) {
    const buf = this.buffers.get(playerId);
    if (!buf || buf.length === 0) return null;

    if (buf.length === 1) {
      return buf[0];
    }

    const clock = buf[buf.length - 1].timed && this.clocks.get(playerId);
    const renderTime = nowMs - (clock ? clock.delayAt(nowMs) : this.delayMs);

    // Se renderTime ainda é anterior ao snapshot mais antigo
    if (renderTime <= buf[0].t) {
      return buf[0];
    }

    // Sem posição nova, segue por pouco tempo e para.
    const latest = buf[buf.length - 1];
    if (renderTime >= latest.t) return extrapolate(latest, renderTime);

    // Encontra o par [a, b] que envolve renderTime
    for (let i = buf.length - 2; i >= 0; i--) {
      const a = buf[i];
      const b = buf[i + 1];
      if (renderTime >= a.t && renderTime <= b.t) {
        const span = Math.max(1, b.t - a.t);
        const alpha = (renderTime - a.t) / span;
        return {
          x: lerp(a.x, b.x, alpha),
          y: lerp(a.y, b.y, alpha),
          z: lerp(a.z, b.z, alpha),
          vx: b.vx,
          vy: b.vy || a.vy,
          vz: b.vz,
          yaw: lerpAngle(a.yaw, b.yaw, alpha),
          pitch: lerp(a.pitch, b.pitch, alpha),
          crouching: b.crouching,
          umbrellaOpen: (renderTime < b.t ? a : b).umbrellaOpen,
          aiming: b.aiming,
          charging: b.charging,
          beaming: b.beaming,
        };
      }
    }

    return latest;
  }
}

function extrapolate(latest, renderTime) {
  const extrapSec = Math.min(MAX_EXTRAPOLATION_MS, renderTime - latest.t) / 1000;
  return {
    x: latest.x + latest.vx * extrapSec,
    y: latest.y + latest.vy * extrapSec,
    z: latest.z + latest.vz * extrapSec,
    // De onde partiu: o jogo confere se há parede no meio.
    anchor: { x: latest.x, y: latest.y, z: latest.z },
    vy: latest.vy,
    yaw: latest.yaw,
    pitch: latest.pitch,
    crouching: latest.crouching,
    umbrellaOpen: latest.umbrellaOpen,
    aiming: latest.aiming,
    charging: latest.charging,
    beaming: latest.beaming,
  };
}

export class SyncScheduler {
  constructor(rateHz = NETWORK.SYNC_RATE_HZ) {
    this.interval = 1 / rateHz;
    this.accumulator = 0;
    this.sent = null;
  }

  // Com a mensagem, mudança de postura sai na hora e quem está parado envia menos.
  shouldSend(dt, message = null) {
    this.accumulator += dt;
    const urgent = message && this.sent && URGENT_KEYS.some((key) => message[key] !== this.sent[key]);
    const idle = message && this.sent && !WORLD_KEYS.some((key) => message[key] !== undefined) &&
      MOTION_KEYS.every((key) => message[key] === this.sent[key]);
    if (!urgent && this.accumulator < (idle ? IDLE_INTERVAL : this.interval) - 1e-9) return false;
    // A sobra passa adiante; com `%`, a folga de ponto flutuante mandaria também o quadro seguinte.
    const left = this.accumulator - this.interval;
    this.accumulator = urgent || idle || left >= this.interval ? 0 : Math.max(0, left);
    if (message) this.sent = message;
    return true;
  }

  reset() {
    this.accumulator = 0;
    this.sent = null;
  }
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
