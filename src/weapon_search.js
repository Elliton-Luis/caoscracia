// Regra da pesquisa e da lista de armas dos menus. Não conhece DOM.
import { GRENADES, UTILITY_IDS, WEAPONS, WEAPON_CATEGORIES } from './config.js';
import { groupOf, splitByGroup, WEAPON_GROUPS } from './weapon_groups.js';

const SLOTS = [
  { slot: 'primary', title: 'Grande', ids: WEAPON_CATEGORIES.primary },
  { slot: 'secondary', title: 'Pequena', ids: WEAPON_CATEGORIES.secondary },
  { slot: 'melee', title: 'Branca', ids: WEAPON_CATEGORIES.melee },
  { slot: 'utility', title: 'Utilitária', ids: UTILITY_IDS },
];

// Sem o hífen, "ak47" e "ak-47" acham a mesma arma.
const simplify = (text) => (text ?? '').normalize('NFD').replace(/[\u0300-\u036f-]/g, '').toLowerCase();

const splitWords = (query) => simplify(query).split(/\s+/).filter(Boolean);

const hasAllWords = (text, words) => words.every((word) => text.includes(word));

export const isSearching = (query) => splitWords(query).length > 0;

export const slotOf = (id) => SLOTS.find(({ ids }) => ids.includes(id))?.slot ?? null;

function describeForSearch(id, slotTitle) {
  const item = WEAPONS[id] ?? GRENADES[id];
  const name = simplify(`${item.name} ${item.shortName ?? ''}`);
  const category = WEAPON_GROUPS[groupOf(id)]?.label ?? '';
  return { name, all: `${name} ${simplify(`${item.summary ?? ''} ${category} ${slotTitle}`)}` };
}

// Devolve [{ slot, title, ids }] só com os espaços que têm resultado.
export function searchWeapons(query, isShown = () => true) {
  const words = splitWords(query);
  if (!words.length) return [];
  return SLOTS.map(({ slot, title, ids }) => {
    const found = ids.filter(isShown)
      .map((id) => ({ id, ...describeForSearch(id, title) }))
      .filter(({ all }) => hasAllWords(all, words));
    const byName = found.filter(({ name }) => hasAllWords(name, words));
    const byOtherText = found.filter((item) => !byName.includes(item));
    return { slot, title, ids: [...byName, ...byOtherText].map(({ id }) => id) };
  }).filter(({ ids }) => ids.length > 0);
}

// Mesma forma da pesquisa, para uma aba: um grupo por categoria de arma.
export function listSlotWeapons(slot, isShown = () => true) {
  const ids = SLOTS.find((entry) => entry.slot === slot).ids.filter(isShown);
  if (slot === 'utility') return [{ slot, title: '', ids }];
  return splitByGroup(ids).map(({ label, weapons }) => ({ slot, title: label, ids: weapons }));
}
