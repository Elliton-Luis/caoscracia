// Escudo de Choque em 3D: pequeno no canto em 1ª pessoa e grande na frente do corpo em 3ª.
import * as THREE from 'three';

const PLATE_WIDTH = 0.21;
const PLATE_HEIGHT = 0.3;

export function buildRiotShieldModel() {
  const group = new THREE.Group();
  const shield = new THREE.Group();
  const paint = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
  const part = (width, height, depth, color, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), paint(color));
    mesh.position.set(x, y, z);
    shield.add(mesh);
  };
  part(PLATE_WIDTH, PLATE_HEIGHT, 0.022, 0x1e293b, 0, 0, 0);
  for (const side of [-1, 1]) {
    part(0.018, PLATE_HEIGHT + 0.01, 0.034, 0x64748b, side * PLATE_WIDTH / 2, 0, 0);
    part(PLATE_WIDTH, 0.018, 0.034, 0x64748b, 0, side * PLATE_HEIGHT / 2, 0);
  }
  part(0.14, 0.05, 0.03, 0x7dd3fc, 0, 0.085, 0);
  part(0.19, 0.035, 0.028, 0xfacc15, 0, 0.012, 0);
  part(0.03, 0.09, 0.03, 0x38bdf8, 0.014, -0.06, 0);
  part(0.03, 0.05, 0.032, 0xe0f2fe, -0.012, -0.085, 0);
  // Canto de baixo, para o centro da tela ficar livre.
  shield.position.set(0.04, -0.03, -0.04);
  shield.rotation.y = -0.18;
  group.add(shield);
  group.userData.thirdPerson = { position: [-0.45, -0.21, -0.49], scale: 3.9 };
  return group;
}
