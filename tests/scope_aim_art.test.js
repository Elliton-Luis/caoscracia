// Task 48: arte da Sniper parecida com a AWM, conferida nos pixels 64x36 e no ícone.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BASE_WEAPON_ART } from '../src/base_weapon_art.js';
import { createWeaponIconDataURL } from '../src/textures.js';

// Desenho: cada pixel 64x36 guarda a cor pintada.
function paint(draw) {
  const grid = Array.from({ length: 36 }, () => Array(64).fill(null));
  draw((x, y, w, h, color) => {
    for (let row = Math.max(0, y); row < Math.min(36, y + h); row++) {
      for (let col = Math.max(0, x); col < Math.min(64, x + w); col++) grid[row][col] = color;
    }
  });
  return grid;
}
const isOlive = (color) => {
  if (!color) return false;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return g >= r * 0.85 && g <= r * 1.5 && g > b * 1.25 && r > b * 1.05 && g >= 40 && g <= 190;
};
const around = ([x, y]) => [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].filter(([a, b]) => a >= 0 && a < 64 && b >= 0 && b < 36);
// Regiões transparentes que não alcançam a borda do desenho.
function holes(grid) {
  const seen = new Set();
  const found = [];
  for (let start = 0; start < 64 * 36; start++) {
    const first = [start % 64, Math.floor(start / 64)];
    if (seen.has(start) || grid[first[1]][first[0]]) continue;
    const region = [first];
    const rim = [];
    seen.add(start);
    for (const cell of region) {
      for (const [x, y] of around(cell)) {
        if (grid[y][x]) rim.push(grid[y][x]);
        else if (!seen.has(y * 64 + x)) { seen.add(y * 64 + x); region.push([x, y]); }
      }
    }
    if (region.every(([x, y]) => x > 0 && x < 63 && y > 0 && y < 35)) found.push({ region, rim });
  }
  return found;
}

test('T-48 comp. 1: a Sniper tem arte própria, verde-oliva, com furo do polegar na coronha', () => {
  const grid = paint(BASE_WEAPON_ART.sniper);
  assert.ok(grid.flat().filter(isOlive).length >= 60, 'pouco verde-oliva');
  assert.ok(holes(grid).some(({ region, rim }) => region.length >= 4 && region.every(([x]) => x < 28)
    && rim.filter(isOlive).length >= rim.length / 2), 'sem furo cercado de coronha');
});

test('T-48 comp. 2: a boca do cano é o ponto mais à direita, ligada por um cano contínuo', () => {
  const grid = paint(BASE_WEAPON_ART.sniper);
  const right = Math.max(...grid.map((row) => row.findLastIndex(Boolean)));
  const muzzle = grid.filter((row) => row[right]);
  assert.ok(right >= 60, `boca em x=${right}`);
  assert.equal(muzzle.some((row) => isOlive(row[right])), false);
  assert.ok(muzzle.some((row) => row.slice(32, right + 1).every(Boolean)), 'cano interrompido');
});

test('T-48 comp. 2 e 3: o ícone sai da arte de BASE_WEAPON_ART.sniper', (t) => {
  const previous = globalThis.document;
  t.after(() => { globalThis.document = previous; });
  let grid;
  globalThis.document = { createElement: () => ({
    getContext() { const context = { fillRect: (x, y, w, h) => grid.slice(y, y + h).forEach((row) => row.fill(context.fillStyle, x, x + w)) }; return context; },
    toDataURL: () => JSON.stringify(grid),
  }) };
  grid = Array.from({ length: 36 }, () => Array(64).fill(null));
  const icon = createWeaponIconDataURL('sniper');
  assert.equal(icon, JSON.stringify(paint(BASE_WEAPON_ART.sniper)));
});
