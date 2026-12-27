// Luneta: dois níveis de zoom e o desvio da mira quando um tiro acerta quem mira.
import { WEAPONS } from './config.js';

const DEFAULT_AIM_FOV = 58;
const DRIFT_FOV_FRACTION = 0.07;
const DRIFT_SECONDS = 0.1;
const DRIFT_PAUSE_SECONDS = 0.25;
const TIME_TOLERANCE = 1e-9;

export function isShotFromOtherPlayer({ damage, health, attackerId, victimId, weaponId, weaponName }) {
  const weapon = WEAPONS[weaponId];
  if (!weapon || weapon.melee || damage <= 0 || health <= 0) return false;
  if (attackerId == null || attackerId === victimId) return false;
  // Granada e evento chegam com a arma da mão do autor; só o nome os separa do tiro.
  return !weaponName || weaponName === weapon.name;
}

export class ScopeAim {
  constructor() {
    this.zoomed = false;
    this._remainingYaw = 0;
    this._remainingSeconds = 0;
    this._pauseSeconds = 0;
  }

  // Avança um clique do botão direito e diz se a mira continua ligada.
  cycle(isAiming, weapon) {
    const goesToSecondLevel = isAiming && !this.zoomed && Boolean(weapon.hasScope && weapon.zoomFov);
    this.zoomed = goesToSecondLevel;
    return !isAiming || goesToSecondLevel;
  }

  release() {
    this.zoomed = false;
    this._remainingYaw = 0;
    this._remainingSeconds = 0;
  }

  fov(weapon) {
    if (this.zoomed) return weapon.zoomFov;
    return weapon.adsFov || weapon.scopeFov || DEFAULT_AIM_FOV;
  }

  sensitivityScale(weapon) {
    return this.zoomed ? weapon.zoomFov / weapon.adsFov : 1;
  }

  startDrift(weapon, random = Math.random) {
    if (this._remainingSeconds > 0 || this._pauseSeconds > 0) return;
    const side = random() < 0.5 ? 1 : -1;
    this._remainingYaw = side * this.fov(weapon) * DRIFT_FOV_FRACTION * (Math.PI / 180);
    this._remainingSeconds = DRIFT_SECONDS;
    this._pauseSeconds = DRIFT_PAUSE_SECONDS;
  }

  // Devolve quanto o yaw anda neste quadro. A pausa só conta com o desvio parado.
  step(dt) {
    if (this._remainingSeconds <= 0) {
      this._pauseSeconds = Math.max(0, this._pauseSeconds - dt);
      return 0;
    }
    const finishes = dt >= this._remainingSeconds - TIME_TOLERANCE;
    const delta = finishes ? this._remainingYaw : this._remainingYaw * (dt / this._remainingSeconds);
    this._remainingYaw -= delta;
    this._remainingSeconds = finishes ? 0 : this._remainingSeconds - dt;
    return delta;
  }
}
