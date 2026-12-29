// Estande da task 64: a tabela do contrato e uma sala com Game e UI reais (a de next_match_room.js).
// Suposições (o contrato não fixa): o cartão do menu tem data-weapon-group="<id>". Uma lista válida entra
// pelos cliques nos cartões; uma lista malformada entra como weaponGroups em _createRoom.
import { WEAPON_CATEGORIES, WEAPONS } from '../src/config.js';
import { createRoom, HOST, MSG, playMatch } from './next_match_room.js';

export { createRoom, HOST, MSG, playMatch };
export const GUEST = 'peer-bia';
export const SLOTS = ['primary', 'secondary', 'melee'];
const words = (text) => text.split(' ');

export const LABELS = { rifles: 'Rifles e metralhadoras', snipers: 'Precisão', shotguns: 'Escopetas', pistols: 'Pistolas',
  explosives: 'Explosivas e fogo', melee: 'Brancas comuns', weird: 'Malucas' };
export const IDS = Object.keys(LABELS);
const LISTED = {
  rifles: words('smg ak47 m4a1 m4 p90 lmg famas minigun uzi'),
  snipers: words('sniper dmr lever_rifle crossbow compound_bow railgun gauss'),
  shotguns: words('shotgun auto_shotgun double_barrel shorty'),
  pistols: words('revolver deagle pistol9mm burst_pistol plasma_pistol throwing_knives'),
  explosives: words('bazooka rpg grenade_launcher recursion_launcher heavy_mortar mortar_pistol flare_pistol flamethrower'),
  melee: words('knife chainsaw katana axe sledgehammer golden_sword scythe spear machete baseball_bat crowbar brass_knuckles'),
};
const common = new Set(Object.values(LISTED).flat());
// Malucas: todo o resto do jogo.
export const TABLE = { ...LISTED, weird: Object.keys(WEAPONS).filter((id) => !common.has(id)) };
export const ALWAYS = ['pistol9mm', 'knife'];
export const groupOfId = (weaponId) => IDS.find((group) => TABLE[group].includes(weaponId));
export const allowedIn = (groups, weaponId) => ALWAYS.includes(weaponId) || groups.includes(groupOfId(weaponId));
export const firstAllowed = (groups, slot) => WEAPON_CATEGORIES[slot].find((id) => allowedIn(groups, id) && !WEAPONS[id].secret);
export const slotOf = (weaponId) => SLOTS.find((slot) => WEAPON_CATEGORIES[slot].includes(weaponId));

// O host desliga os cartões na tela real e manda para a sala o que o botão de criar envia.
export const pickInMenu = (groups) => (peer) => {
  if (!Array.isArray(groups) || !groups.every((id) => IDS.includes(id))) return {};
  const press = (selector) => peer.document.querySelector(selector).click();
  for (const group of IDS.filter((id) => !groups.includes(id))) press(`[data-weapon-group="${group}"]`);
  let sent = {};
  const real = peer.game._createRoom;
  peer.game._createRoom = async (params) => { sent = params; };
  press('#btn-create');
  peer.game._createRoom = real;
  const { name, mode, objective, teams, matchMinutes, ...extra } = sent;
  return extra;
};

// Host e convidado numa partida já começada.
export async function started(t, { groups, mode = 'normal', objective = 'deathmatch', teams = null, loadout } = {}) {
  const room = createRoom(t);
  const host = await room.host({ mode, objective, teams, weaponGroups: groups, prepare: groups && pickInMenu(groups) });
  const guest = await room.join(GUEST, undefined, { loadout });
  await playMatch(room, host);
  room.advance(0.5);
  return { room, host, guest };
}

// O convidado pede a arma pela rede, como um cliente modificado faria.
export function ask(room, host, weaponId, requestId = 1) {
  const slot = slotOf(weaponId);
  const current = host.game.players.get(GUEST).loadout;
  room.as(host, () => host.game._onEventMessage(GUEST, {
    type: MSG.WEAPON_CHANGE, weaponId, requestId, loadout: { ...current, [slot]: weaponId },
  }));
  room.flush();
}

export function kill(room, host, victim = GUEST, killer = HOST) {
  host.game.players.get(victim).spawnProtectionTimer = 0;
  room.as(host, () => host.game._hostProcessHit(killer, victim, 999, false, false, 'ak47'));
  room.flush();
}
