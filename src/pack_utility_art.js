// Modelos das utilitárias da task 70, em caixas como as outras. A frente é -Z.
const part = (size, position, color, tilt = 0) => ({ size, position, color, tilt });

function bananaParts() {
  const yellow = 0xfacc15, pale = 0xfef08a, brown = 0x713f12;
  const parts = [part([0.16, 0.14, 0.16], [0, 0.09, 0], pale), part([0.07, 0.09, 0.07], [0, 0.19, 0], brown)];
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    parts.push(
      part([x ? 0.3 : 0.13, 0.035, z ? 0.3 : 0.13], [x * 0.2, 0.03, z * 0.2], yellow),
      part([x ? 0.08 : 0.09, 0.03, z ? 0.08 : 0.09], [x * 0.38, 0.02, z * 0.38], brown),
    );
  }
  return parts;
}

function fanParts() {
  const frame = 0x0e7490, blade = 0xe0f2fe, base = 0x334155;
  const parts = [
    part([0.7, 0.08, 0.5], [0, 0.04, 0], base), part([0.1, 0.5, 0.1], [0, 0.32, 0.08], base),
    part([0.3, 0.3, 0.22], [0, 0.75, 0.08], frame), part([0.12, 0.12, 0.06], [0, 0.75, -0.11], 0xf97316),
    part([0.14, 0.42, 0.03], [0, 0.98, -0.07], blade, 0.3), part([0.14, 0.42, 0.03], [0, 0.52, -0.07], blade, 0.3),
    part([0.42, 0.14, 0.03], [0.24, 0.75, -0.07], blade, 0.3), part([0.42, 0.14, 0.03], [-0.24, 0.75, -0.07], blade, 0.3),
    part([1.02, 0.05, 0.06], [0, 1.24, -0.06], frame), part([1.02, 0.05, 0.06], [0, 0.26, -0.06], frame),
    part([0.05, 1.02, 0.06], [-0.5, 0.75, -0.06], frame), part([0.05, 1.02, 0.06], [0.5, 0.75, -0.06], frame),
  ];
  return parts;
}

function portalParts(color, inner) {
  const parts = [part([0.78, 1.9, 0.04], [0, 1.1, 0], inner), part([1.02, 0.14, 0.12], [0, 2.1, 0], color),
    part([1.02, 0.12, 0.3], [0, 0.06, 0], color)];
  for (const side of [-1, 1]) parts.push(part([0.14, 2.06, 0.12], [side * 0.45, 1.09, 0], color));
  return parts;
}

export const UTILITY_MODELS = {
  banana_peel: bananaParts, fan: fanParts,
  portal_blue: () => portalParts(0x0ea5e9, 0x0c4a6e), portal_orange: () => portalParts(0xf97316, 0x7c2d12),
};
