// Cartões e campo de pesquisa dos dois menus de armas.
import { GRENADES, WEAPONS, WEAPON_CATEGORIES } from './config.js';
import { isTextField } from './input.js';
import { createPixelEmoji } from './pixel_emoji.js';
import { createWeaponIconDataURL } from './textures.js';
import { createGroupTitle } from './weapon_group_picker.js';
import { isSearching, listSlotWeapons, searchWeapons } from './weapon_search.js';

const UTILITY_KEYS = ['Q', 'Z'];
const SEARCH_KEY = '/';
const SEARCH_HINT = 'Pesquisar arma ou utilitária';
// Celular: sem teclado, o aviso da tecla só ocupa espaço.
const PHONE_QUERY = '(max-width: 640px), (pointer: coarse)';

// A primeira letra mostra quase todas as armas: desenhar as figuras na folga evita a tela parada.
function preloadIcons(weaponIds) {
  const [next, ...others] = weaponIds;
  if (!next) return;
  globalThis.requestIdleCallback?.(() => {
    createWeaponIconDataURL(next);
    preloadIcons(others);
  });
}

function createText(className, text) {
  const element = document.createElement('span');
  element.className = className;
  element.textContent = text;
  return element;
}

function createCard(isSelected, isSecret, parts) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = `hub-card${isSelected ? ' selected' : ''}${isSecret ? ' secret' : ''}`;
  card.append(...parts);
  return card;
}

function createUtilityCard(id, utilities) {
  const utility = GRENADES[id];
  const key = UTILITY_KEYS[utilities.indexOf(id)];
  return createCard(Boolean(key), false, [
    createPixelEmoji(utility.icon || '💣', 'util-card-icon'),
    createText('hub-name', key ? `[${key}] ${utility.name}` : utility.name),
    createText('hub-desc', utility.summary || `${utility.cooldown}s recarga`),
  ]);
}

function createWeaponCard(id, isSelected, isBanned) {
  const weapon = WEAPONS[id];
  const image = document.createElement('img');
  image.src = createWeaponIconDataURL(id);
  image.alt = weapon.name;
  const card = createCard(isSelected, weapon.secret, [
    image,
    createText('hub-name', weapon.name),
    createText('hub-desc', isBanned ? 'BANIDA NESTE MAPA' : weapon.summary || ''),
  ]);
  card.disabled = isBanned;
  return card;
}

function createEmptyMessage(query) {
  const message = document.createElement('p');
  message.className = 'hub-empty';
  message.setAttribute('role', 'status');
  message.textContent = `Nada encontrado para "${query.trim()}".`;
  return message;
}

// cardKey é o campo de dataset que leva o id da arma no cartão.
export function renderWeaponCards(grid, { slot, query, loadout, utilities, isShown, banned, cardKey }) {
  const searching = isSearching(query);
  const groups = searching ? searchWeapons(query, isShown) : listSlotWeapons(slot, isShown);
  const focusedId = document.activeElement?.dataset?.[cardKey];
  const { scrollTop } = grid;
  let focusedCard = null;
  grid.innerHTML = '';
  for (const group of groups) {
    if (group.title) grid.appendChild(createGroupTitle(group.title));
    for (const id of group.ids) {
      const card = group.slot === 'utility'
        ? createUtilityCard(id, utilities)
        : createWeaponCard(id, loadout[group.slot] === id, Boolean(banned?.has(id)));
      card.dataset[cardKey] = id;
      grid.appendChild(card);
      if (id === focusedId) focusedCard = card;
    }
  }
  if (searching && !groups.length) grid.appendChild(createEmptyMessage(query));
  grid.scrollTop = scrollTop;
  focusedCard?.focus({ preventScroll: true });
}

export function markActiveTab(tabs, tabKey, slot, query) {
  const active = isSearching(query) ? null : slot;
  for (const tab of tabs?.querySelectorAll('.hub-tab') ?? []) {
    tab.classList.toggle('active', tab.dataset[tabKey] === active);
  }
}

export class WeaponSearchField {
  constructor({ overlay, input, clearButton, grid, onChange }) {
    this.overlay = overlay;
    this.input = input;
    this.clearButton = clearButton;
    this.grid = grid;
    this.onChange = onChange;
    input?.addEventListener('focus', () => preloadIcons(Object.values(WEAPON_CATEGORIES).flat()), { once: true });
    input?.addEventListener('input', () => this._update());
    input?.addEventListener('keydown', (event) => this._handleKey(event));
    globalThis.window?.addEventListener?.('keydown', (event) => this._focusWithSearchKey(event));
    this._showKeyHint();
    clearButton?.addEventListener('click', () => {
      this.clear();
      input.focus();
    });
    // Escolher um resultado não tira o cursor do campo.
    grid?.addEventListener('mousedown', (event) => {
      if (isSearching(this.text) && document.activeElement === input) event.preventDefault();
    });
  }

  get text() {
    return this.input?.value || '';
  }

  clear() {
    if (!this.text) return;
    this.input.value = '';
    this._update();
  }

  _update() {
    this.clearButton?.classList.toggle('hidden', !this.text);
    this.grid.scrollTop = 0;
    this.onChange();
  }

  _showKeyHint() {
    if (!this.input) return;
    const onPhone = globalThis.matchMedia?.(PHONE_QUERY).matches;
    this.input.placeholder = onPhone ? SEARCH_HINT : `${SEARCH_HINT} ( ${SEARCH_KEY} )`;
  }

  _focusWithSearchKey(event) {
    if (event.key !== SEARCH_KEY || event.ctrlKey || event.altKey || event.metaKey) return;
    if (!this.input || !this.overlay || this.overlay.classList.contains('hidden') || isTextField(event.target)) return;
    event.preventDefault();
    this.input.focus();
  }

  _handleKey(event) {
    // A barra que pôs o cursor no campo, ainda apertada, não escreve nele.
    if (event.repeat && !this.text) event.preventDefault();
    if (event.key === 'Escape') {
      if (this.text) event.preventDefault();
      else this.input.blur();
      this.clear();
    }
    if (event.key === 'Enter' && !event.repeat && !event.isComposing && isSearching(this.text)) {
      event.preventDefault();
      this._pickFirst();
    }
  }

  _pickFirst() {
    const cards = Array.from(this.grid.querySelectorAll('.hub-card'));
    cards.find((card) => !card.disabled)?.click();
  }
}
