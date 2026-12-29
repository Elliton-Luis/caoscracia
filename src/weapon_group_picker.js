// Cartões das categorias no menu e títulos delas nas grades de armas.
import { hasPrimaryWeapon, normalizeWeaponGroups, WEAPON_GROUPS } from './weapon_groups.js';

export function createGroupTitle(label) {
  const title = document.createElement('h3');
  title.className = 'hub-group-title';
  title.textContent = label;
  return title;
}

export class WeaponGroupPicker {
  constructor({ field, options, saved, onChange }) {
    this.field = field;
    const enabled = normalizeWeaponGroups(saved);
    this.cards = Object.entries(WEAPON_GROUPS).map(([id, { label }]) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'weapon-group-card';
      card.dataset.weaponGroup = id;
      card.textContent = label;
      this._setPressed(card, enabled.includes(id));
      options?.appendChild(card);
      card.addEventListener('click', () => {
        if (card.disabled) return;
        this._setPressed(card, !this._isPressed(card));
        this._lockLastPrimary();
        onChange(this.groups);
      });
      return card;
    });
    this._lockLastPrimary();
  }

  get groups() {
    return this.cards.filter((card) => this._isPressed(card)).map((card) => card.dataset.weaponGroup);
  }

  setVisible(visible) {
    this.field?.classList.toggle('hidden', !visible);
  }

  _isPressed(card) {
    return card.getAttribute('aria-pressed') === 'true';
  }

  _setPressed(card, pressed) {
    card.setAttribute('aria-pressed', String(pressed));
  }

  // A sala precisa de arma Grande: a última categoria que tem uma não desliga.
  _lockLastPrimary() {
    const withPrimary = this.cards.filter((card) => this._isPressed(card) && hasPrimaryWeapon(card.dataset.weaponGroup));
    for (const card of this.cards) card.disabled = withPrimary.length === 1 && withPrimary[0] === card;
  }
}
