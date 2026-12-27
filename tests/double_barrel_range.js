// Estande da task 49: Game real com host e convidado, quadro a quadro, e o instante de cada tiro aceito.
import assert from 'node:assert/strict';
import { WEAPON_CATEGORIES } from '../src/config.js';
import { MSG } from '../src/network/protocol.js';
import { connect, deliver, idleInput, match, place, sentOf } from './fake_party_game.js';

export const FRAME = 1 / 64;

export function relay(host, guest) {
  for (const { msg } of guest.outbox.splice(0)) host.game._onEventMessage(guest.id, msg);
  deliver(host, guest);
}

// O atirador equipa a arma. times() dá o instante de cada tiro que o host aceitou.
export async function armed(t, shooterId, weaponId = 'double_barrel') {
  t.mock.method(Math, 'random', () => 0.5);
  const host = await match(t, { ids: ['a', 'c'] });
  const guest = await connect(t, host, 'b');
  const shooter = shooterId === 'a' ? host : guest;
  const { input } = shooter.game;
  shooter.game._setupBindings();
  input.isLocked = true;
  const category = Object.keys(WEAPON_CATEGORIES).find((key) => WEAPON_CATEGORIES[key].includes(weaponId));
  const equip = (slot, id) => { shooter.game._requestWeaponSwitch(slot, id); relay(host, guest); };
  equip(category, weaponId);
  place(host, 'c', 30, 30);
  const times = [];
  const accepted = () => sentOf(host, MSG.SHOT).filter((msg) => msg.shooterId === shooterId).length;
  // Cada quadro anda o atirador; com alive, o host também roda os quadros dele (morte e renascimento).
  const play = (fire, frames, alive = false) => {
    input.getMoveInput = () => ({ ...idleInput(), fire: fire && input.isLocked });
    for (let i = 0; i < frames; i++) {
      if (shooter !== host) {
        if (alive) { host.game._fixedUpdate(FRAME); deliver(host, guest); } else host.game._gameTimeMs += FRAME * 1000;
      } else guest.game._gameTimeMs += FRAME * 1000;
      shooter.game._fixedUpdate(FRAME);
      relay(host, guest);
      while (times.length < accepted()) times.push(shooter.game._gameTimeMs);
    }
  };
  play(false, 20);
  host.outbox.length = 0;
  guest.read = 0;
  const click = () => { play(true, 1); play(false, 1); };
  // Dois cliques dentro de 0,2 s: o segundo fica guardado.
  const queue = () => { click(); play(false, 2); click(); assert.equal(times.length, 1); };
  const state = () => [times.length, shooter.game.weapon.ammo, shooter.game.weapon.reloading];
  return { host, guest, shooter, shooterId, input, equip, play, click, queue, state, times };
}
