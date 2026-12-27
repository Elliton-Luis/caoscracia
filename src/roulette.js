// Tambor da Roleta-Russa. Só o host usa: a ordem das balas nunca sai daqui.
const CHAMBERS = ['lethal', 'treacherous', 'normal', 'normal', 'normal', 'normal'];
// Mesma fração da recarga que o host usa para concluir que a arma foi recarregada.
const RELOAD_GAP = 900;
const LETHAL_OVERKILL = 20;

export const TREACHEROUS_BULLET_NAME = 'Bala Traiçoeira';

// Sobra para passar de qualquer redução de dano, como guarda e escudo.
export function lethalDamage(victim) {
  return victim.health * LETHAL_OVERKILL;
}

function shuffleDrum(random) {
  const drum = [...CHAMBERS];
  for (let i = drum.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [drum[i], drum[j]] = [drum[j], drum[i]];
  }
  return drum;
}

export class Roulette {
  constructor(random = Math.random) {
    this._random = random;
    this._drums = new Map();
  }

  pull(shooterId, config, nowMs) {
    let drum = this._drums.get(shooterId);
    const reloaded = drum && nowMs - drum.lastShotMs >= config.reloadTime * RELOAD_GAP;
    if (!drum || reloaded || drum.bullets.length === 0) {
      drum = { bullets: shuffleDrum(this._random), lastShotMs: nowMs };
      this._drums.set(shooterId, drum);
    }
    drum.lastShotMs = nowMs;
    return drum.bullets.pop();
  }

  forget(shooterId) {
    this._drums.delete(shooterId);
  }

  clear() {
    this._drums.clear();
  }
}
