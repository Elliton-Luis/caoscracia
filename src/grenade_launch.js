// Ponto de saída e velocidade de uma utilitária arremessada na direção da mira.
export function grenadeLaunch(eye, direction, cfg, thrower) {
  return {
    origin: {
      x: eye.x + direction.x * 0.5,
      y: eye.y + direction.y * 0.5 - 0.1,
      z: eye.z + direction.z * 0.5,
    },
    velocity: {
      x: direction.x * cfg.throwSpeed + (thrower.vx || 0) * 0.35,
      y: direction.y * cfg.throwSpeed + 4.2,
      z: direction.z * cfg.throwSpeed + (thrower.vz || 0) * 0.35,
    },
  };
}
