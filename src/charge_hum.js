// Zumbido da carga (Canhão Gauss): um oscilador por jogador que está carregando.
import { WEAPONS } from './config.js';

const LOW_PITCH = 90;
const HIGH_PITCH = 560;
const VOLUME = 0.12;
const NEAR_DISTANCE = 3;
const FAR_DISTANCE = 30;
const FADE_SECONDS = 0.04;

const isHumming = (player) => Boolean(player.alive && player.charging && WEAPONS[player.weaponId]?.chargeHum);

export class ChargeHum {
  constructor(audio) {
    this.audio = audio;
    this.voices = new Map();
  }

  update(players, dt) {
    const charging = new Set();
    const muted = !this.audio.sfxEnabled || this.audio.masterVolume === 0;
    for (const player of muted ? [] : players) {
      if (!isHumming(player)) continue;
      charging.add(player.id);
      this._sound(player, dt);
    }
    for (const id of [...this.voices.keys()]) {
      if (!charging.has(id)) this._stop(id);
    }
  }

  _sound(player, dt) {
    const voice = this.voices.get(player.id) ?? this._start(player.id);
    if (!voice) return;
    voice.level = Math.min(1, voice.level + dt / WEAPONS[player.weaponId].charge.time);
    const near = player.isLocal ? 1 : this.audio.computeDistanceGain(player, NEAR_DISTANCE, FAR_DISTANCE);
    const now = this.audio.ctx.currentTime;
    voice.osc.frequency.setTargetAtTime(LOW_PITCH + (HIGH_PITCH - LOW_PITCH) * voice.level, now, FADE_SECONDS);
    voice.gain.gain.setTargetAtTime(VOLUME * this.audio.masterVolume * near, now, FADE_SECONDS);
    if (voice.panner) voice.panner.pan.value = player.isLocal ? 0 : this.audio.computeStereoPan(player);
  }

  _start(id) {
    const ctx = this.audio._ensureContext();
    if (!ctx) return null;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = LOW_PITCH;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const panner = ctx.createStereoPanner?.() ?? null;
    osc.connect(gain);
    if (panner) gain.connect(panner).connect(ctx.destination);
    else gain.connect(ctx.destination);
    osc.start();
    const voice = { osc, gain, panner, level: 0 };
    this.voices.set(id, voice);
    return voice;
  }

  _stop(id) {
    const { osc, gain } = this.voices.get(id);
    const now = this.audio.ctx.currentTime;
    gain.gain.setTargetAtTime(0, now, FADE_SECONDS);
    osc.stop(now + FADE_SECONDS * 5);
    this.voices.delete(id);
  }
}
