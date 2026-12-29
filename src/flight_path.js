// Caminho de um voo preso: a mão, um desvio por cima ou pelos lados, ou o rastro de onde ela passou.
import { castSolids } from './flight_cast.js';

// Ponto já alcançado: não serve mais de alvo.
const REACHED = 0.05;
const SEEN_MIN = 0.3;
const LIFTS = [2.5, 5, 9];
const SIDES = [3, -3, 7, -7, 12, -12];

const between = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
const clear = (game, from, to) => !castSolids(game, from, to);

export const newTrail = (point) => ({ points: [{ ...point }], last: { ...point } });

// Guarda só os pontos necessários para que cada trecho do caminho seja livre.
export function trackTrail(game, trail, point) {
  if (trail.last && castSolids(game, trail.points.at(-1), point)) trail.points.push(trail.last);
  if (!trail.points.length) trail.points.push({ ...point });
  trail.last = { ...point };
}

// Deslocamentos para cima e para os lados da linha até a mão.
function detours(from, hand) {
  const length = Math.hypot(hand.x - from.x, hand.z - from.z) || 1;
  const side = { x: (hand.z - from.z) / length, z: (from.x - hand.x) / length };
  return [...LIFTS.map((lift) => ({ x: 0, y: lift, z: 0 })),
    ...SIDES.map((offset) => ({ x: side.x * offset, y: 0, z: side.z * offset }))];
}

const moved = (point, offset) => ({ x: point.x + offset.x, y: point.y + offset.y, z: point.z + offset.z });

// Desvio com uma ou duas pernas, todas livres. Devolve os pontos a seguir, ou null.
function findDetour(game, from, hand, legs) {
  for (const offset of detours(from, hand)) {
    const first = moved(from, offset);
    if (!clear(game, from, first)) continue;
    const second = legs > 1 ? moved(hand, offset) : null;
    if (second ? clear(game, first, second) && clear(game, second, hand) : clear(game, first, hand)) {
      return second ? [first, second] : [first];
    }
  }
  return null;
}

// Do fim da mão para o começo do voo: o primeiro ponto à vista é o mais adiantado.
function findOnTrail(game, flight, hand) {
  const { ownerTrail, trail } = flight;
  const chain = [ownerTrail.last, ...[...ownerTrail.points].reverse(), ...trail.points, trail.last];
  return chain.find((point) => point && between(point, flight.position) > SEEN_MIN && clear(game, flight.position, point));
}

export function findWaypoint(game, flight, hand) {
  const from = flight.position;
  if (clear(game, from, hand)) return hand;
  const [next] = flight.via;
  if (next && between(from, next) > REACHED && clear(game, from, next)) return next;
  flight.via.shift();
  if (flight.via.length && clear(game, from, flight.via[0])) return flight.via[0];
  flight.via = findDetour(game, from, hand, 1) ?? [];
  if (flight.via.length) return flight.via[0];
  const seen = findOnTrail(game, flight, hand);
  if (seen) return seen;
  flight.via = findDetour(game, from, hand, 2) ?? [];
  return flight.via[0] ?? null;
}
