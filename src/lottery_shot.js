// Regras da Loteria: tabela de efeitos, sorteio, mira aceita e crédito do dano. Não conhece o Game nem a rede.
import { GRENADES } from './config.js';
import { hasLineOfSight } from './physics.js';

export const LOTTERY_ID = 'lottery_gun';
export const LOTTERY_NAME = 'Loteria';
const PROJECTILE_PREFIX = 'lottery:';
const MAX_ORIGIN_DISTANCE = 3;

const grenadeEffect = (source, weight = 6) => ({ id: source, kind: 'grenade', source, weight, name: GRENADES[source].name });

export const LOTTERY_EFFECTS = [
  { id: 'bullet', kind: 'hitscan', source: 'ak47', weight: 14, name: 'Bala' },
  { id: 'sniper_shot', kind: 'hitscan', source: 'sniper', weight: 6, name: 'Tiro de sniper' },
  { id: 'buckshot', kind: 'hitscan', source: 'shotgun', weight: 10, name: 'Chumbo de 12' },
  { id: 'missile', kind: 'rocket', source: 'bazooka', weight: 8, name: 'Míssil' },
  { id: 'wind', kind: 'rocket', source: 'wind_launcher', weight: 8, name: 'Vento' },
  { id: 'glue', kind: 'rocket', source: 'glue_launcher', weight: 7, name: 'Cola' },
  ...['frag', 'molotov', 'flash', 'smoke', 'impulse', 'heal', 'vortex'].map((source) => grenadeEffect(source)),
  grenadeEffect('recursion', 3),
  { id: 'confetti', kind: 'confetti', weight: 8, name: 'Confete' },
];

export function drawLotteryEffect() {
  const total = LOTTERY_EFFECTS.reduce((sum, effect) => sum + effect.weight, 0);
  let ticket = Math.random() * total;
  return LOTTERY_EFFECTS.find((effect) => (ticket -= effect.weight) < 0) ?? LOTTERY_EFFECTS.at(-1);
}

const isFiniteVector = (v) => [v?.x, v?.y, v?.z].every(Number.isFinite);

function isTrustedOrigin(eye, origin, colliders) {
  return Math.hypot(origin.x - eye.x, origin.y - eye.y, origin.z - eye.z) <= MAX_ORIGIN_DISTANCE &&
    // Sem isto, os 3 m de folga deixariam o tiro sair do outro lado de uma parede.
    hasLineOfSight(eye.x, eye.y, eye.z, origin.x, origin.y, origin.z, colliders);
}

// Devolve a mira com a direção normalizada, ou null se ela não é um número finito.
// Origem em que o host não confia vira os olhos que ele conhece: o clique nunca fica sem efeito.
export function admitLotteryAim(eye, { origin, direction } = {}, colliders) {
  if (!isFiniteVector(origin) || !isFiniteVector(direction)) return null;
  const length = Math.hypot(direction.x, direction.y, direction.z);
  if (!(length > 1e-6) || !Number.isFinite(length)) return null;
  const from = isTrustedOrigin(eye, origin, colliders) ? origin : eye;
  return {
    origin: { x: from.x, y: from.y, z: from.z },
    direction: { x: direction.x / length, y: direction.y / length, z: direction.z / length },
  };
}

export function createLotteryProjectileId(shooterId, sequence) {
  return `${PROJECTILE_PREFIX}${shooterId}-${sequence}`;
}

// Só o host cria ids com este prefixo: o convidado não consegue passar o próprio projétil por Loteria.
export function isLotteryProjectile(id) {
  return typeof id === 'string' && id.startsWith(PROJECTILE_PREFIX);
}

// Argumentos de arma e nome do dano: um projétil da Loteria é creditado a ela.
export function creditDamage(projectileId, weaponId = null, weaponName = null) {
  return isLotteryProjectile(projectileId) ? [LOTTERY_ID, null] : [weaponId, weaponName];
}
