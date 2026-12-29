// Quicadas do Raio do Caos: o host refaz cada trecho nas próprias malhas antes de aceitar o pulso de um convidado.
import * as THREE from 'three';
import { eyeOf } from './chaos_laser.js';

// Distância máxima entre o ponto avisado e o que o host acha no mesmo rumo.
const POINT_SLACK = 0.25;
// Quanto o olho que o host tem pode estar atrasado; vale só para o ângulo da primeira quicada.
const EYE_SLACK = 2;
const ANGLE_SLACK = 0.06;
const RANGE_SLACK = 4;
const SURFACE_LIFT = 0.05;

const raycaster = new THREE.Raycaster();
const toVector = ({ x, y, z }) => new THREE.Vector3(x, y, z);
const isFinitePoint = (p) => [p?.x, p?.y, p?.z].every(Number.isFinite);

// Primeira superfície do mapa entre `from` e um pouco além de `to`.
export function castToward(world, from, to) {
  const direction = to.clone().sub(from);
  const length = direction.length();
  direction.normalize();
  raycaster.set(from, direction);
  raycaster.near = 0;
  raycaster.far = length + POINT_SLACK;
  const meshes = world.getSolidMeshesForRay?.(from, direction, raycaster.far) ?? world.getSolidMeshes();
  const [hit] = raycaster.intersectObjects(meshes, false);
  return { hit, length, direction };
}

// Devolve a saída da quicada em `point`, ou null se ela não bate com a superfície e o ângulo.
function checkBounce(world, from, point, next, eyeSlack) {
  const { hit, length, direction } = castToward(world, from, point);
  if (!hit?.face || hit.point.distanceTo(point) > POINT_SLACK) return null;
  const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  if (normal.dot(direction) > 0) normal.negate();
  const out = next.clone().sub(point);
  const tolerance = ANGLE_SLACK + Math.atan(eyeSlack / Math.max(length, 0.1)) +
    Math.atan(0.003 / Math.max(out.length(), 0.003));
  if (direction.reflect(normal).angleTo(out) > tolerance) return null;
  return point.clone().addScaledVector(normal, SURFACE_LIFT);
}

// De onde sai o último trecho e para onde ele vai; null quando o caminho não confere.
function traceBounces(game, shooter, cfg, pellet) {
  const bounces = pellet.bouncePoints;
  if (bounces.length > cfg.ricochetBounces || !bounces.every(isFinitePoint)) return null;
  const path = [eyeOf(shooter), ...bounces, pellet.hitPoint].map(toVector);
  const total = path.slice(1).reduce((sum, point, i) => sum + point.distanceTo(path[i]), 0);
  if (total > cfg.maxRange + RANGE_SLACK) return null;
  let from = path[0];
  for (let i = 1; i <= bounces.length; i++) {
    from = checkBounce(game.world, from, path[i], path[i + 1], i === 1 ? EYE_SLACK : 0);
    if (!from) return null;
  }
  const { hit, length } = castToward(game.world, from, path.at(-1));
  return hit && hit.distance < length - POINT_SLACK ? null : from;
}

// No host: o pulso forjado sai; o quicado ganha `beamFrom`, de onde o último trecho parte.
export function admitLaserPellets(game, shooterId, cfg, pellets) {
  const shooter = game.players.get(shooterId);
  if (!shooter) return [];
  return pellets.flatMap((pellet) => {
    // `beamFrom` só o host escreve.
    const { beamFrom: _ignored, ...shot } = pellet;
    if (!shot.bouncePoints?.length) return [shot];
    const from = traceBounces(game, shooter, cfg, shot);
    return from ? [{ ...shot, beamFrom: { x: from.x, y: from.y, z: from.z } }] : [];
  });
}
