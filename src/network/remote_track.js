// Relógio e suavização de um rival: a hora é a de quem criou a posição, nunca a da chegada.
export const MIN_DELAY_MS = 80;
export const MAX_DELAY_MS = 250;
// Quanto o atraso sobe e desce por segundo: muda aos poucos, sem salto.
const RISE_PER_MS = 0.15;
const FALL_PER_MS = 0.03;
// O pico de atraso e de buraco é esquecido devagar.
const PEAK_DECAY_PER_MS = 0.02;
const CLOCK_DRIFT_PER_MS = 0.001;
const CLOCK_RESET_MS = 5000;
const STALE_MS = 1000;
// Sob os 0,2 s, com folga para o quadro em que o salto aparece.
const SLIDE_MS = 180;
const SNAP_DISTANCE = 4;
const BUMP_DISTANCE = 0.25;
const MOVING_SPEED = 0.5;
const AXES = ['x', 'y', 'z'];

export class RemoteClock {
  constructor() {
    this.offset = null;
    this.source = -Infinity;
    this.arrival = 0;
    this.peak = 0;
    this.delay = MIN_DELAY_MS;
    this.sampledAt = null;
  }

  // Devolve a hora local da posição, ou null quando ela é mais velha que a última.
  admit(snapshot, nowMs) {
    const source = snapshot.t;
    const elapsed = Math.max(0, nowMs - this.arrival);
    if (source <= this.source && elapsed < STALE_MS && this.source - source < CLOCK_RESET_MS) return null;
    const measured = nowMs - source;
    const reset = this.offset === null || Math.abs(measured - this.offset) > CLOCK_RESET_MS;
    this.offset = reset ? measured : Math.min(measured, this.offset + elapsed * CLOCK_DRIFT_PER_MS);
    const moving = Math.hypot(snapshot.vx ?? 0, snapshot.vy ?? 0, snapshot.vz ?? 0) > MOVING_SPEED;
    const gap = moving && !reset && source > this.source ? Math.min(MAX_DELAY_MS, source - this.source) : 0;
    this.peak = Math.max(this.peak - elapsed * PEAK_DECAY_PER_MS, measured - this.offset + gap);
    this.source = source;
    this.arrival = nowMs;
    return source + this.offset;
  }

  delayAt(nowMs) {
    const elapsed = this.sampledAt === null ? 0 : Math.max(0, Math.min(100, nowMs - this.sampledAt));
    this.sampledAt = nowMs;
    const target = Math.max(MIN_DELAY_MS, Math.min(MAX_DELAY_MS, this.peak + 10));
    const step = target - this.delay;
    this.delay += Math.max(-FALL_PER_MS * elapsed, Math.min(RISE_PER_MS * elapsed, step));
    return this.delay;
  }
}

// Depois de um buraco, o desenho desliza até o lugar certo em vez de pular.
export function smoothPosition(shown, sample, nowMs) {
  const elapsed = shown.at === undefined ? 0 : nowMs - shown.at;
  const left = Math.max(0, 1 - (nowMs - (shown.since ?? -Infinity)) / SLIDE_MS);
  const expected = {};
  const error = {};
  for (const axis of AXES) {
    expected[axis] = shown.at === undefined ? sample[axis]
      : shown[axis] + ((shown.velocity?.[axis] ?? 0) * elapsed) / 1000;
    error[axis] = (shown.error?.[axis] ?? 0) * left;
  }
  // Salto é o que a posição mudou além do movimento e do erro que o desenho já carregava.
  const bump = Math.hypot(...AXES.map((axis) => expected[axis] - sample[axis] - (shown.applied?.[axis] ?? 0)));
  if (bump > BUMP_DISTANCE && elapsed < STALE_MS) {
    const gap = Math.hypot(...AXES.map((axis) => expected[axis] - sample[axis]));
    for (const axis of AXES) error[axis] = gap > SNAP_DISTANCE ? 0 : expected[axis] - sample[axis];
    shown.since = nowMs;
    shown.error = { ...error };
  } else if (!left) shown.error = null;
  shown.applied = error;
  const out = { ...sample };
  for (const axis of AXES) out[axis] = sample[axis] + error[axis];
  shown.velocity = { x: sample.vx ?? 0, y: sample.vy ?? 0, z: sample.vz ?? 0 };
  Object.assign(shown, { x: out.x, y: out.y, z: out.z, at: nowMs });
  return out;
}
