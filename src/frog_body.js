// Corpo de sapo na tela: esconde o corpo da pessoa e mostra um sapo do mesmo tamanho dos alvos de tiro.
import * as THREE from 'three';
import { buildGeometry, frogParts } from './placed_items_view.js';
import { isFrog } from './shrink.js';

// O modelo é o da mina-sapo, esticado até a altura do corpo. A escala do corpo já o deixa pela metade.
const SCALE = [2, 4, 2.4];

let geometry = null;
let material = null;

function buildFrog() {
  geometry ??= buildGeometry(frogParts());
  material ??= new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.set(...SCALE);
  return mesh;
}

function hide(part) {
  part.userData.beforeFrog ??= part.visible;
  part.visible = false;
}

function show(part) {
  if (part.userData.beforeFrog === undefined) return;
  part.visible = part.userData.beforeFrog;
  delete part.userData.beforeFrog;
}

export function syncFrogBody(player) {
  const frog = player.alive && isFrog(player);
  if (!frog && !player.frogBody) return;
  if (!player.frogBody) {
    player.frogBody = buildFrog();
    player.meshGroup.add(player.frogBody);
  }
  player.frogBody.visible = frog;
  for (const part of player.meshGroup.children) {
    if (part === player.frogBody || part === player.nameTag) continue;
    if (frog) hide(part);
    else show(part);
  }
}
