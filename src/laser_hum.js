// Zumbido contínuo do Raio do Caos: uma voz por jogador que está atirando.
const VOLUME = 0.11;
const PITCHES = [110, 223, 880];
const NEAR_DISTANCE = 4;
const FAR_DISTANCE = 70;
const FADE_SECONDS = 0.03;

export class LaserHum {
  constructor(audio) {
    this.audio = audio;
    this.voices = new Map();
  }

  update(shooters) {
    const muted = !this.audio.sfxEnabled || this.audio.masterVolume === 0;
    const heard = muted ? [] : shooters;
    for (const player of heard) this._sound(player);
    const ids = new Set(heard.map((player) => player.id));
    for (const id of [...this.voices.keys()]) {
      if (!ids.has(id)) this._stop(id);
    }
  }

  _sound(player) {
    const voice = this.voices.get(player.id) ?? this._start(player.id);
    if (!voice) return;
    const near = player.isLocal ? 1 : this.audio.computeDistanceGain(player, NEAR_DISTANCE, FAR_DISTANCE);
    voice.gain.gain.setTargetAtTime(VOLUME * this.audio.masterVolume * near, this.audio.ctx.currentTime, FADE_SECONDS);
    if (voice.panner) voice.panner.pan.value = player.isLocal ? 0 : this.audio.computeStereoPan(player);
  }

  _start(id) {
    const ctx = this.audio._ensureContext();
    if (!ctx) return null;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const panner = ctx.createStereoPanner?.() ?? null;
    if (panner) gain.connect(panner).connect(ctx.destination);
    else gain.connect(ctx.destination);
    const oscillators = PITCHES.map((pitch) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = pitch;
      osc.connect(gain);
      osc.start();
      return osc;
    });
    const voice = { oscillators, gain, panner };
    this.voices.set(id, voice);
    return voice;
  }

  _stop(id) {
    const { oscillators, gain } = this.voices.get(id);
    const now = this.audio.ctx.currentTime;
    gain.gain.setTargetAtTime(0, now, FADE_SECONDS);
    for (const osc of oscillators) osc.stop(now + FADE_SECONDS * 5);
    this.voices.delete(id);
  }
}

const BLAST_SECONDS = 0.28;

// Som da rajada: um varrido grave e curto.
export function playBlast(audio, player) {
  if (!audio.sfxEnabled || audio.masterVolume === 0) return;
  const ctx = audio._ensureContext();
  if (!ctx) return;
  const near = player.isLocal ? 1 : audio.computeDistanceGain(player, NEAR_DISTANCE, FAR_DISTANCE);
  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.value = 0.3 * audio.masterVolume * near;
  gain.gain.setTargetAtTime(0, now, BLAST_SECONDS / 3);
  gain.connect(ctx.destination);
  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.value = 520;
  osc.frequency.setTargetAtTime?.(60, now, BLAST_SECONDS / 3);
  osc.connect(gain);
  osc.start(now);
  osc.stop(now + BLAST_SECONDS);
}
