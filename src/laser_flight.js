// Voo de quem o raio empurrou, na máquina que move o corpo. Sem dependência de Three.js.

const FLIGHT_SECONDS = 0.9;
const MAX_BEAM_HEIGHT = 45;
const SETTLED_SPEED = 12;
// Um salto maior que isto entre dois passos é teleporte, não voo.
const TELEPORT_DISTANCE = 2;

// `canClimb`: a mira está para cima, e a batida não tira a subida.
export function startLaserFlight(body, canClimb) {
  body.beamPushed = true;
  // O empurrão do rival vale inteiro até o chão, também depois de o voo acabar: sem o teto do voo próprio.
  body.rivalFlight = true;
  body.selfPush = null;
  body.beamFlight = { left: FLIGHT_SECONDS, canClimb, x: body.x, y: body.y, z: body.z };
}

export function endLaserFlight(body) {
  body.beamPushed = false;
  body.beamFlight = null;
  body.selfPush = null;
  body.rivalFlight = false;
}

// A borda da arena segura o empurrado em qualquer altura, também acima da parede.
function keepInsideArena(state, radius, half) {
  if (!half) return false;
  const limit = half - radius;
  let hasHit = false;
  for (const axis of ['x', 'z']) {
    // Quem já está além da parede não é puxado de volta.
    if (Math.abs(state[axis]) <= limit || Math.abs(state[axis]) > half + radius) continue;
    const side = Math.sign(state[axis]);
    state[axis] = side * limit;
    if (state[`v${axis}`] * side > 0) state[`v${axis}`] = 0;
    hasHit = true;
  }
  return hasHit;
}

function limitHeight(state, previousY) {
  if (state.vy <= 0 || state.y <= MAX_BEAM_HEIGHT) return;
  state.y = Math.max(previousY, MAX_BEAM_HEIGHT);
  state.vy = 0;
}

// O voo acaba no prazo, na primeira batida ou quando outra regra tira o corpo do lugar.
function advanceFlight(state, dt, hasHit) {
  const flight = state.beamFlight;
  if (!flight) return;
  flight.left -= dt;
  Object.assign(flight, { x: state.x, y: state.y, z: state.z });
  // Encostado e com a mira quase na horizontal, ele não sobe pela parede com o levante.
  if (hasHit && !flight.canClimb) state.vy = Math.min(state.vy, 0);
  if (hasHit || state.grapple || flight.left <= 1e-9) state.beamFlight = null;
}

// `integrate` move o corpo um passo e devolve verdadeiro quando ele bate em algo que não é o chão.
export function stepPushedBody(state, dt, radius, arenaHalfSize, integrate) {
  const flight = state.beamFlight;
  if (flight && Math.hypot(state.x - flight.x, state.y - flight.y, state.z - flight.z) > TELEPORT_DISTANCE) {
    state.beamFlight = null;
  }
  // Passos curtos para o corpo não pular uma parede.
  const travel = Math.max(Math.hypot(state.vx, state.vz), Math.abs(state.vy)) * dt;
  const steps = Math.max(1, Math.ceil(travel / (radius * 0.5)));
  let landImpact = 0;
  for (let i = 0; i < steps; i++) {
    const previousY = state.y;
    const hasHit = integrate(dt / steps);
    const hasHitEdge = keepInsideArena(state, radius, arenaHalfSize);
    limitHeight(state, previousY);
    landImpact = Math.max(landImpact, state.landImpact);
    advanceFlight(state, dt / steps, hasHit || hasHitEdge);
  }
  state.landImpact = landImpact;
  if (!state.beamFlight && state.grounded && Math.hypot(state.vx, state.vz) < SETTLED_SPEED) state.beamPushed = false;
}
