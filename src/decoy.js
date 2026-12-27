// Boneco de Posto no host: quem pode feri-lo e a marca em quem cai na isca.
import { MSG } from './network/protocol.js';
import { areAllies } from './teams.js';

const MARK_MS = 5000;

export function isDecoyProtected(game, item, attackerId) {
  return attackerId === item.ownerId || areAllies(game.players.get(item.ownerId), game.players.get(attackerId));
}

// A marca da Pistola Carimbo, mostrada só na tela do dono.
export function markDecoyAttacker(game, item, attackerId) {
  const attacker = game.players.get(attackerId);
  if (!attacker?.alive || !game.players.has(item.ownerId)) return;
  attacker.weaponMark = { attackerId: item.ownerId, until: game._gameTimeMs + MARK_MS };
  const msg = {
    type: MSG.WEAPON_EFFECT, kind: 'mark', playerId: attacker.id, durationMs: MARK_MS,
    to: game._weaponEffectCenter(attacker),
  };
  if (item.ownerId === game.localPlayer?.id) game._applyWeaponEffect(msg);
  else game.net.sendEvent(item.ownerId, msg);
}
