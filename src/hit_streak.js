// Sequência de acertos: cada acerto seguido acelera a cadência, até o máximo da arma.
import { areAllies } from './teams.js';

export function fireRateBoost(config, count) {
  return 1 + (config.hitStreak?.step ?? 0) * count;
}

export function maxFireRateBoost(config) {
  return fireRateBoost(config, config.hitStreak?.max ?? 0);
}

export function hitsRival(pellets, shooter, players) {
  return pellets.some((pellet) => {
    const target = players.get(pellet.hitPlayerId);
    return Boolean(target) && target !== shooter && !areAllies(shooter, target);
  });
}

export class HitStreak {
  constructor() {
    this.clear();
  }

  record(config, hit) {
    this.count = hit ? Math.min(config.hitStreak.max, this.count + 1) : 0;
    this._idleSeconds = 0;
  }

  step(dt, config) {
    if (this.count === 0) return;
    this._idleSeconds += dt;
    if (this._idleSeconds >= config.hitStreak.window) this.clear();
  }

  clear() {
    this.count = 0;
    this._idleSeconds = 0;
  }
}
