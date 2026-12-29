// Silhuetas 64×36 das armas que mudam a luta: a boca aponta para a direita.
export const PACK_WEAPON_ART_3 = {
  frog_pistol: (p) => {
    // Pistola verde com a cara do sapo no cano
    p(14, 16, 28, 8, '#15803d'); p(16, 17, 24, 2, '#4ade80'); p(17, 24, 9, 10, '#14532d'); p(27, 24, 6, 4, '#166534');
    p(40, 12, 18, 15, '#22c55e'); p(42, 23, 16, 3, '#bef264'); p(56, 19, 6, 3, '#b91c1c');
    p(41, 5, 8, 8, '#f8fafc'); p(51, 5, 8, 8, '#f8fafc'); p(45, 7, 3, 4, '#111827'); p(55, 7, 3, 4, '#111827');
  },
  bungee_gun: (p) => {
    // Carretel de corda atrás, cano duplo e ventosa na ponta
    p(2, 17, 12, 9, '#1f2937'); p(12, 14, 34, 10, '#c2410c'); p(14, 15, 30, 2, '#fb923c'); p(20, 24, 8, 10, '#431407');
    p(15, 5, 15, 10, '#a16207'); p(17, 6, 11, 8, '#fde047');
    for (let x = 18; x < 28; x += 3) p(x, 6, 1, 8, '#a16207');
    p(30, 8, 18, 2, '#fde68a'); p(46, 9, 2, 6, '#fde68a');
    p(46, 15, 10, 8, '#374151'); p(56, 12, 3, 14, '#dc2626'); p(59, 10, 3, 18, '#7f1d1d');
  },
  vacuum_gun: (p) => {
    // Tanque nas costas, mangueira sanfonada e bocal largo
    p(3, 9, 18, 21, '#1d4ed8'); p(5, 11, 14, 4, '#93c5fd'); p(6, 17, 12, 10, '#bfdbfe'); p(9, 20, 5, 4, '#f97316');
    p(21, 15, 22, 9, '#64748b');
    for (let x = 23; x < 42; x += 4) p(x, 14, 2, 11, '#334155');
    p(27, 25, 8, 9, '#1f2937'); p(43, 13, 8, 13, '#1d4ed8'); p(51, 10, 6, 19, '#475569'); p(57, 6, 5, 27, '#94a3b8');
  },
  boxing_glove: (p) => {
    // Cabo, mola em ziguezague e a luva vermelha
    p(4, 16, 14, 8, '#374151'); p(8, 23, 7, 10, '#111827');
    for (let x = 18; x < 34; x += 6) {
      p(x, 14, 3, 3, '#e2e8f0'); p(x + 1, 17, 3, 6, '#94a3b8'); p(x + 3, 23, 3, 3, '#e2e8f0');
    }
    p(34, 15, 7, 11, '#f8fafc'); p(40, 8, 19, 22, '#dc2626'); p(59, 11, 3, 16, '#b91c1c');
    p(43, 10, 13, 4, '#f87171'); p(44, 27, 12, 5, '#991b1b'); p(46, 18, 8, 2, '#7f1d1d');
  },
  boomerang_gun: (p) => {
    // Coronha, tambor com bumerangues em pé e boca larga
    p(2, 16, 14, 9, '#7c2d12'); p(14, 14, 30, 12, '#334155'); p(16, 15, 26, 3, '#64748b'); p(22, 26, 8, 9, '#1f2937');
    for (let x = 17; x < 38; x += 7) {
      p(x, 4, 3, 10, '#f59e0b'); p(x + 2, 4, 4, 3, '#fbbf24');
    }
    p(44, 11, 14, 18, '#b45309'); p(46, 13, 10, 3, '#fbbf24'); p(58, 9, 5, 22, '#475569'); p(60, 14, 3, 12, '#111827');
  },
};
