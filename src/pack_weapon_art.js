import { PACK_WEAPON_ART_2 } from './pack_weapon_art_2.js';

// Silhuetas 64×36 das armas dos pacotes: a boca aponta para a direita.
export const PACK_WEAPON_ART = {
  ...PACK_WEAPON_ART_2,
  famas: (p) => {
    // Corpo bullpup: soleira atrás, carregador atrás do punho
    p(3, 14, 4, 15, '#111827'); p(7, 15, 33, 9, '#4b5320'); p(9, 15, 29, 2, '#6b7532');
    p(10, 24, 9, 9, '#27272a'); p(11, 25, 2, 7, '#52525b');
    p(25, 24, 5, 9, '#1f2937'); p(30, 24, 8, 2, '#1f2937'); p(36, 24, 2, 5, '#1f2937');
    // Alça de transporte comprida, a marca da FAMAS
    p(13, 6, 36, 3, '#1f2937'); p(14, 6, 34, 1, '#6b7280'); p(13, 9, 4, 6, '#1f2937'); p(45, 9, 4, 8, '#1f2937');
    p(28, 9, 3, 3, '#111827');
    // Guarda-mão, bipé recolhido e cano
    p(38, 17, 12, 7, '#3f4a22'); p(40, 14, 16, 2, '#9ca3af');
    p(50, 18, 9, 3, '#6b7280'); p(59, 16, 4, 6, '#111827');
  },
  lever_rifle: (p) => {
    // Coronha de madeira caída
    p(1, 17, 3, 13, '#52525b'); p(4, 17, 10, 11, '#8a4a22'); p(12, 16, 9, 7, '#9c5a2a'); p(6, 19, 9, 2, '#c27a3e');
    // Caixa de latão e cão
    p(21, 14, 13, 9, '#c69a3a'); p(22, 15, 11, 2, '#f1d27a'); p(21, 11, 3, 3, '#3f3f46');
    // Alavanca em laço sob o gatilho
    p(19, 23, 2, 8, '#71717a'); p(19, 31, 13, 2, '#a1a1aa'); p(30, 23, 2, 8, '#71717a'); p(25, 23, 1, 4, '#27272a');
    // Cano longo sobre o tubo de cartuchos
    p(34, 14, 28, 3, '#3f3f46'); p(34, 14, 28, 1, '#9ca3af'); p(34, 19, 25, 3, '#52525b');
    p(34, 17, 14, 5, '#8a4a22'); p(35, 18, 12, 1, '#c27a3e'); p(52, 17, 2, 5, '#c69a3a');
    p(60, 11, 2, 3, '#111827'); p(28, 12, 3, 2, '#27272a'); p(61, 14, 2, 3, '#111827');
  },
  compound_bow: (p) => {
    // Lâminas curvas e roldanas nas pontas
    p(30, 6, 6, 3, '#374151'); p(36, 8, 5, 4, '#374151'); p(40, 11, 4, 4, '#374151');
    p(30, 29, 6, 3, '#374151'); p(36, 26, 5, 4, '#374151'); p(40, 23, 4, 4, '#374151');
    p(27, 3, 6, 6, '#94a3b8'); p(29, 5, 2, 2, '#111827');
    p(27, 28, 6, 6, '#94a3b8'); p(29, 30, 2, 2, '#111827');
    // Punho central
    p(42, 14, 4, 10, '#4d7c0f'); p(41, 20, 3, 7, '#1f2937');
    // Corda puxada em V até a mão
    for (let i = 0; i < 10; i++) {
      p(28 - i * 2, 6 + i, 2, 2, '#e2e8f0'); p(28 - i * 2, 29 - i, 2, 2, '#e2e8f0');
    }
    // Flecha com penas e ponta
    p(9, 17, 49, 2, '#d6a760');
    p(9, 14, 7, 3, '#ef4444'); p(9, 19, 7, 3, '#ef4444');
    p(56, 15, 3, 6, '#cbd5e1'); p(59, 16, 3, 4, '#e2e8f0'); p(62, 17, 2, 2, '#ffffff');
  },
  russian_roulette: (p) => {
    // Cabo de madeira curvo
    p(12, 20, 9, 7, '#8a4a22'); p(9, 25, 10, 9, '#8a4a22'); p(11, 28, 5, 3, '#c27a3e');
    // Armação, cão e gatilho
    p(17, 13, 25, 4, '#9ca3af'); p(15, 10, 4, 6, '#52525b'); p(19, 17, 4, 8, '#6b7280');
    p(23, 26, 13, 2, '#6b7280'); p(34, 22, 2, 5, '#6b7280'); p(27, 24, 2, 3, '#27272a');
    // Tambor grande com as câmaras
    p(22, 14, 18, 12, '#52525b'); p(24, 13, 14, 14, '#71717a');
    p(26, 15, 3, 3, '#111827'); p(33, 15, 3, 3, '#111827'); p(26, 22, 3, 3, '#111827'); p(33, 22, 3, 3, '#111827');
    p(30, 18, 3, 4, '#ef4444');
    // Cano pesado com massa de mira
    p(40, 13, 20, 7, '#9ca3af'); p(40, 13, 20, 2, '#e2e8f0'); p(40, 20, 15, 2, '#52525b');
    p(56, 10, 3, 3, '#27272a'); p(60, 14, 2, 5, '#111827');
  },
  lottery_gun: (p) => {
    const rainbow = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7'];
    // Coronha e punho
    p(2, 15, 14, 7, '#ef4444'); p(1, 18, 7, 11, '#f97316'); p(3, 27, 6, 3, '#facc15');
    p(16, 22, 8, 6, '#a855f7'); p(14, 27, 8, 7, '#3b82f6'); p(25, 26, 7, 2, '#22c55e'); p(30, 22, 2, 5, '#facc15');
    // Corpo e cano em seis faixas de arco-íris
    rainbow.forEach((color, i) => {
      const x = 14 + i * 7;
      p(x, 13, 7, 10, color); p(x, 13, 7, 2, '#ffffff66'); p(x, 21, 7, 2, '#00000055');
    });
    // Tambor de sorteio: uma cor em cada gomo
    [[27, 7, 5], [32, 7, 0], [36, 12, 1], [32, 20, 2], [27, 20, 3], [23, 12, 4]]
      .forEach(([x, y, i]) => p(x, y, 5, 8, rainbow[(i + 3) % 6]));
    p(28, 13, 8, 8, '#1f2937'); p(30, 15, 4, 4, '#f8fafc');
    // Boca em funil que solta confete
    p(56, 11, 4, 13, '#facc15'); p(60, 9, 4, 17, '#ec4899');
    p(55, 5, 2, 2, '#22c55e'); p(61, 3, 2, 2, '#3b82f6'); p(58, 29, 2, 2, '#ef4444');
  },
  taser: (p) => {
    // Cabo preto
    p(17, 21, 9, 13, '#1f2937'); p(19, 24, 3, 8, '#4b5563'); p(26, 23, 8, 2, '#111827'); p(32, 21, 2, 4, '#111827');
    // Corpo amarelo
    p(12, 12, 36, 10, '#facc15'); p(14, 12, 32, 2, '#fef08a'); p(12, 19, 36, 3, '#ca8a04');
    p(17, 15, 12, 3, '#111827'); p(31, 15, 3, 3, '#22c55e');
    // Cartucho e os dois eletrodos com o arco
    p(48, 11, 9, 12, '#27272a'); p(50, 13, 2, 8, '#facc15');
    p(57, 12, 5, 2, '#cbd5e1'); p(57, 20, 5, 2, '#cbd5e1');
    p(61, 14, 2, 2, '#7dd3fc'); p(59, 16, 2, 2, '#e0f2fe'); p(61, 18, 2, 2, '#7dd3fc');
  },
  shrink_pistol: (p) => {
    // Punho e gatilho
    p(16, 21, 10, 13, '#581c87'); p(18, 24, 3, 8, '#a855f7'); p(26, 23, 8, 2, '#111827'); p(32, 21, 2, 4, '#111827');
    // Corpo verde com a bolha de raio
    p(12, 12, 28, 10, '#84cc16'); p(14, 12, 24, 2, '#d9f99d'); p(12, 19, 28, 3, '#4d7c0f');
    p(17, 7, 16, 7, '#c084fc'); p(19, 6, 12, 2, '#f3e8ff'); p(21, 9, 4, 3, '#ffffff');
    // Anéis que diminuem até a ponta
    p(40, 8, 5, 18, '#a855f7'); p(47, 10, 4, 14, '#c084fc'); p(53, 12, 3, 10, '#d8b4fe');
    p(45, 15, 13, 4, '#e2e8f0'); p(58, 14, 5, 6, '#bef264'); p(60, 16, 2, 2, '#ffffff');
  },
  boomerang: (p) => {
    // Dois braços em V com as pontas pintadas
    for (let i = 0; i < 10; i++) {
      p(12 + i * 4, 24 - i * 2, 8, 7, '#b45309'); p(12 + i * 4, 24 - i * 2, 8, 2, '#f59e0b');
    }
    for (let i = 0; i < 6; i++) {
      p(48 + i, 6 + i * 4, 9, 6, '#b45309'); p(48 + i, 6 + i * 4, 3, 6, '#f59e0b');
    }
    p(12, 24, 8, 7, '#dc2626'); p(20, 20, 5, 7, '#f8fafc'); p(53, 26, 9, 6, '#dc2626'); p(51, 21, 9, 4, '#f8fafc');
  },
  riot_shield: (p) => {
    // Placa alta com moldura, visor, faixa e raio
    p(19, 1, 26, 34, '#64748b'); p(21, 3, 22, 30, '#1e293b');
    p(24, 6, 16, 7, '#7dd3fc'); p(25, 7, 8, 2, '#e0f2fe'); p(21, 16, 22, 4, '#facc15');
    p(33, 21, 5, 5, '#38bdf8'); p(29, 25, 9, 3, '#e0f2fe'); p(27, 27, 5, 5, '#38bdf8');
  },
};
