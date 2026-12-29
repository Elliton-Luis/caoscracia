// Medidas e regras fixas dos objetos que as utilitárias de colocar deixam no mapa.
import { GRENADES } from './config.js';
export const PLACED_TYPES = {
  frog_mine: { health: 20, lifetime: 60, limit: 2, half: 0.3, height: 0.4, blast: { damage: 85, radius: 4 } },
  c4: { health: 30, lifetime: 45, limit: 1, half: 0.18, height: 0.36, centered: true, blast: { damage: 110, radius: 5 } },
  instant_wall: { health: 300, lifetime: 12, limit: 1, width: 3.6, height: 2.4, thickness: 0.35, solid: true },
  trampoline: { health: 60, lifetime: 15, limit: 1, half: 0.9, height: 0.35 },
  decoy: { health: 60, lifetime: 15, limit: 1, half: 0.32, height: 1.8 },
  banana_peel: { health: 20, lifetime: 40, limit: 3, half: 0.4, height: 0.25 },
  fan: { health: 80, lifetime: 12, limit: 1, half: 0.5, height: 1.27 },
  // As portas somem 1 s antes de o Portal poder ser usado de novo.
  portal: { health: 100, lifetime: GRENADES.portal.cooldown - 1, limit: 2, half: 0.5, height: 2.2 },
  // Sem vida: a Bolha não é alvo, só para o que cruza a casca.
  bubble: { lifetime: 5, limit: 1, half: 0, height: 0 },
  cow_drop: { health: 250, lifetime: 20, limit: 1, width: 2.2, height: 1.35, thickness: 1.1, solid: true },
  // A vaca no ar e o círculo: sem vida, não é alvo nem sólido.
  cow_fall: { lifetime: 2.5, limit: 1, half: 0, height: 0 },
  chicken_bomb: { health: 25, lifetime: 8, limit: 1, half: 0.32, height: 0.75, blast: { damage: 75, radius: 3.5 }, moves: true },
};

// Só há colisão alinhada aos eixos: o Muro vira em passos de 90 graus.
export const snapYaw = (yaw) => Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2);

export function placedBox({ itemType, x, y, z, yaw }) {
  const type = PLACED_TYPES[itemType];
  const acrossX = Math.abs(Math.sin(yaw)) < 0.5;
  const halfX = type.solid ? (acrossX ? type.width : type.thickness) / 2 : type.half;
  const halfZ = type.solid ? (acrossX ? type.thickness : type.width) / 2 : type.half;
  const minY = type.centered ? y - type.height / 2 : y;
  return { minX: x - halfX, maxX: x + halfX, minY, maxY: minY + type.height, minZ: z - halfZ, maxZ: z + halfZ };
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function closestPointOnBox(point, box) {
  return {
    x: clamp(point.x, box.minX, box.maxX),
    y: clamp(point.y, box.minY, box.maxY),
    z: clamp(point.z, box.minZ, box.maxZ),
  };
}

export function distanceToBox(point, box) {
  const near = closestPointOnBox(point, box);
  return Math.hypot(point.x - near.x, point.y - near.y, point.z - near.z);
}

export const boxCenter = (box) => ({
  x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2, z: (box.minZ + box.maxZ) / 2,
});

export function bodyTouchesBox(body, box, radius, height) {
  if (body.y >= box.maxY - 0.05 || body.y + height <= box.minY + 0.01) return false;
  return Math.hypot(body.x - clamp(body.x, box.minX, box.maxX), body.z - clamp(body.z, box.minZ, box.maxZ)) < radius;
}
