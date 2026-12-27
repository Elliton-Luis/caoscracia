// Apoio de scope_aim.test.js: peer com mira, zoom e luneta reais.
import assert from 'node:assert/strict';
import { MSG } from '../src/network/protocol.js';
import { connect, deliver, match, place, player, run } from './fake_party_game.js';

export const near = (got, want, text) => assert.ok(Math.abs(got - want) < 1e-9, `${text ?? ''} ${got} != ${want}`);

// Liga no peer a mira, o zoom e a troca de arma reais.
export async function setup(t, { guest = false } = {}) {
  const roll = { value: 0.1 };
  t.mock.method(Math, 'random', () => roll.value);
  const host = await match(t, { ids: guest ? ['a', 'c'] : ['a', 'b'] });
  const peer = guest ? await connect(t, host, 'b') : host;
  if (guest) place(host, 'b', 27, -27);
  const { game } = peer;
  const me = peer.id;
  const foe = guest ? 'a' : 'b';
  delete game._updateLook;
  delete game._updateScopeFov;
  delete game._updateFirstPersonWeaponSprite;
  const look = { dx: 0 };
  game.input.consumeLookDelta = () => { const dx = look.dx; look.dx = 0; return { dx, dy: 0 }; };
  game._setupBindings();
  const local = player(peer, me);
  const wait = (ms) => run(peer, ms);
  const hold = (id) => { game._switchLocalWeapon(id); wait(600); };
  const aim = (clicks = 1) => { for (let i = 0; i < clicks; i++) { game.input.onScopeToggle(); wait(800); } };
  const fov = () => game.camera.fov;
  const scoped = () => peer.ui.findLast(([call]) => call === 'setScoped')?.[1] ?? false;
  const turn = () => { const yaw = local.yaw; look.dx = 100; wait(50); return yaw - local.yaw; };
  // Dano processado pelo host, com a mensagem real entregue ao convidado.
  const shot = ({ by = foe, to = me, damage = 10, weapon = 'ak47', self = false, name = null } = {}) => {
    host.game._hostProcessHit(by, to, damage, false, self, weapon, name);
    if (guest) deliver(host, peer);
  };
  // Quanto a mira andou depois de um dano, já terminado o movimento.
  const moved = (hit = {}) => { const yaw = local.yaw; shot(hit); wait(400); return local.yaw - yaw; };
  const message = (extra) => game._onEventMessage('a', {
    type: MSG.DAMAGE, attackerId: foe, victimId: me, damage: 10, health: 90, weaponId: 'ak47', ...extra,
  });
  return { host, peer, game, local, roll, wait, hold, aim, fov, scoped, turn, shot, moved, message };
}
