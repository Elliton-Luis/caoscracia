// Armas de carga: apertar começa a carga e soltar dispara. Dano e alcance crescem com ela.
export const CHARGE_SLACK = 1.25;
// Cobre o arredondamento de `charge` na mensagem.
const RANGE_MARGIN = 0.1;

const clampCharge = (value) => (Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0);
const mix = (from, to, amount) => from + (to - from) * amount;

export function chargedWeapon(config, charge) {
  if (!config.charge) return config;
  const amount = clampCharge(charge);
  return {
    ...config,
    chargeLevel: amount,
    damage: mix(config.charge.minDamage, config.damage, amount),
    maxRange: mix(config.charge.minRange, config.maxRange, amount),
  };
}

// O host não aceita carga maior que o tempo desde o último tiro permite.
export function admitCharge(config, claimed, elapsedMs) {
  if (!config.charge) return 0;
  const allowed = Math.min(1, (elapsedMs * CHARGE_SLACK) / (config.charge.time * 1000));
  return Math.min(clampCharge(claimed), allowed);
}

export function limitPelletsToRange(pellets, config) {
  if (!config.charge) return pellets;
  return pellets.map((pellet) => (pellet.distance <= config.maxRange + RANGE_MARGIN
    ? pellet
    : { ...pellet, hitPlayerId: null, hitRocketId: null, hitGrenadeId: null, piercedPlayers: null }));
}

export class ChargeShot {
  constructor() {
    this.level = null;
  }

  start() {
    if (this.level === null) this.level = 0;
  }

  step(dt, config) {
    if (this.level !== null) this.level = Math.min(1, this.level + dt / config.charge.time);
  }

  // Devolve a carga acumulada, ou null quando não há carga para disparar.
  release() {
    const { level } = this;
    this.level = null;
    return level;
  }

  cancel() {
    this.level = null;
  }
}
