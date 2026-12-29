// Atirar o Raio do Caos numa superfície perto empurra quem atira. Cada máquina move o próprio corpo.
// Sem dependência de Three.js: physics.js importa este módulo.

const REACH = 12;
// Velocidade a distância zero; cai em linha reta até zero no alcance.
const FULL_SPEED = 26;
// Sai do chão também com a mira na horizontal, para o atrito não segurar.
const LIFT_PER_STRENGTH = 6;
const MAX_LIFT = 5;
const MAX_HEIGHT_ABOVE_HIT = 20;

// Jogador, chefe, objeto colocado e o vazio não são superfície do mapa.
function isMapSurface(world, pellet) {
  return Boolean(pellet?.hitNormal) && !pellet.hitPlayerId && !pellet.hitRocketId && !pellet.hitGrenadeId &&
    !pellet.hitPlacedId && !world.isOnPlacedSolid?.(pellet.hitPoint);
}

// A velocidade contra a mira sobe até a força do pulso e não acumula entre pulsos.
function pushAgainstAim(body, aim, strength) {
  const along = -(body.vx * aim.x + body.vy * aim.y + body.vz * aim.z);
  const gain = Math.max(0, FULL_SPEED * strength - along);
  for (const axis of ['x', 'y', 'z']) {
    const delta = -aim[axis] * gain;
    // No voo causado por um rival, o pulso próprio só soma: não tira a velocidade que o rival deu.
    if (!body.rivalFlight || body[`v${axis}`] * delta >= 0) body[`v${axis}`] += delta;
  }
  if (body.grounded && aim.y <= 0.5) body.vy = Math.max(body.vy, Math.min(MAX_LIFT, LIFT_PER_STRENGTH * strength));
  if (body.vy > 0) body.grounded = false;
}

// A primeira superfície do mapa que o raio tocou, também quando ele quica nela e segue.
function findFirstSurface(world, pellet) {
  const bounce = pellet?.bouncePoints?.[0];
  if (bounce) return world.isOnPlacedSolid?.(bounce) ? null : bounce;
  return isMapSurface(world, pellet) ? pellet.hitPoint : null;
}

export function applyLaserRecoil(game, body, eye, pellet, aim, scale = 1) {
  const surface = findFirstSurface(game.world, pellet);
  if (!surface) return;
  const { x, y, z } = surface;
  const strength = scale * (1 - Math.hypot(x - eye.x, y - eye.y, z - eye.z) / REACH);
  if (!(strength > 0)) return;
  game.party.shoved(body.id);
  pushAgainstAim(body, aim, strength);
  if (!body.rivalFlight) body.selfPush = { maxY: y + MAX_HEIGHT_ABOVE_HIT };
  // Os mesmos passos curtos e a mesma borda de quem o raio empurra: não atravessa parede.
  body.beamPushed = true;
}

// No ar, sem tecla a velocidade fica; com tecla ela vira, sem perder o embalo de quem só ajusta o rumo.
export function steerSelfFlight(body, wishX, wishZ, maxSpeed, blend) {
  if (!wishX && !wishZ) return;
  const limit = Math.max(maxSpeed, Math.hypot(body.vx, body.vz));
  body.vx += wishX * maxSpeed * blend;
  body.vz += wishZ * maxSpeed * blend;
  const speed = Math.hypot(body.vx, body.vz);
  if (speed <= limit) return;
  body.vx *= limit / speed;
  body.vz *= limit / speed;
}

// Depois de cada passo: tocar o chão encerra, e a altura tem teto também com pouca gravidade.
export function settleSelfFlight(body) {
  if (body.grounded && !body.beamFlight) body.rivalFlight = false;
  if (!body.selfPush) return;
  if (body.grounded) body.selfPush = null;
  else if (body.y >= body.selfPush.maxY) body.vy = Math.min(body.vy, 0);
}
