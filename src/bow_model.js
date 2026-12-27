// Arco na mão (1ª pessoa): braços e corda finos, flecha para a mira e corda puxada pela carga.
import * as THREE from 'three';

const AIM_DISTANCE = 1.5;
const CANT = -0.22;
// Os braços giram sobre o punho para a curva do arco aparecer de trás.
const LIMB_TURN = 0.7;
const GRIP_Z = -0.14;
const NOCK_REST_Z = 0;
const DRAW_LENGTH = 0.11;
const ARROW_LENGTH = 0.42;
// Metade de cima dos braços, como [altura, profundidade]; a de baixo é o espelho.
const LIMB_PROFILE = [[0.05, GRIP_Z], [0.14, -0.115], [0.2, -0.07], [0.235, -0.015]];
const Z_AXIS = new THREE.Vector3(0, 0, 1);

const paint = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });

function addBox(parent, size, color, position) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), paint(color));
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function stretch(segment, from, to) {
  const direction = to.clone().sub(from);
  segment.scale.z = direction.length();
  segment.position.copy(from).addScaledVector(direction, 0.5);
  segment.quaternion.setFromUnitVectors(Z_AXIS, direction.normalize());
}

function addSegment(parent, thickness, color, from, to) {
  const segment = addBox(parent, [thickness, thickness, 1], color, [0, 0, 0]);
  stretch(segment, from, to);
  return segment;
}

function limbPoint([height, depth], side) {
  const behindGrip = depth - GRIP_Z;
  return new THREE.Vector3(behindGrip * Math.sin(LIMB_TURN), height * side, GRIP_Z + behindGrip * Math.cos(LIMB_TURN));
}

function buildFrame(bow, handColor) {
  addBox(bow, [0.028, 0.11, 0.034], 0x4d7c0f, [0, 0, GRIP_Z]);
  addBox(bow, [0.052, 0.058, 0.055], handColor, [0.008, -0.04, GRIP_Z + 0.006]);
  return [1, -1].map((side) => {
    const points = LIMB_PROFILE.map((point) => limbPoint(point, side));
    points.slice(1).forEach((point, index) => addSegment(bow, 0.02 - index * 0.003, 0x1f2937, points[index], point));
    const tip = points.at(-1);
    addBox(bow, [0.012, 0.034, 0.034], 0x94a3b8, tip.toArray());
    return tip;
  });
}

function buildArrow() {
  const arrow = new THREE.Group();
  addBox(arrow, [0.008, 0.008, ARROW_LENGTH], 0xd6a760, [0, 0, -ARROW_LENGTH / 2]);
  addBox(arrow, [0.022, 0.022, 0.03], 0xe2e8f0, [0, 0, -ARROW_LENGTH]).rotation.z = Math.PI / 4;
  addBox(arrow, [0.003, 0.034, 0.05], 0xef4444, [0, 0, -0.035]);
  addBox(arrow, [0.034, 0.003, 0.05], 0xef4444, [0, 0, -0.035]);
  return arrow;
}

function buildCompoundBow(handColor) {
  const bow = new THREE.Group();
  const tips = buildFrame(bow, handColor);
  const arrow = buildArrow();
  arrow.position.x = -0.022;
  bow.add(arrow);
  const nock = new THREE.Vector3(arrow.position.x, 0, NOCK_REST_Z);
  const strings = tips.map((tip) => addSegment(bow, 0.0028, 0xf8fafc, tip, nock));

  // A flecha converge para o centro da tela a partir de onde o arco está.
  bow.userData.pose = (charge, position, loaded) => {
    const ahead = AIM_DISTANCE + position.z;
    bow.rotation.set(Math.atan(-position.y / ahead), Math.atan(position.x / ahead), CANT);
    nock.z = NOCK_REST_Z + DRAW_LENGTH * charge;
    arrow.position.z = nock.z;
    arrow.visible = loaded;
    strings.forEach((string, index) => stretch(string, tips[index], nock));
  };
  return bow;
}

export const HAND_MODELS = { compound_bow: buildCompoundBow };
