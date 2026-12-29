// As armas que mudam a luta. O jogo chama estas funções e a arma se escolhe pelo dado `fight`.
import { clearBoomerangGun, endHostFlight, followFlight, launchBoomerang, resolveBoomerangShot, stepBoomerangGun } from './boomerang_gun.js';
import { applyPunch, resolvePunch, stepPunches } from './boxing_glove.js';
import { applyBungeeEffect, clearBungees, pullByRope, resolveBungeeShot, stepBungees } from './bungee.js';
import { applyUtilityInput, clearUtilities, stepUtilities, UTILITY_EFFECTS } from './utility_items.js';
import { resolveFrogShot, showFrog, updateFrogHud } from './frog_form.js';
import { hostSpit, hostSuck, markPull, pullByVacuum, showSuck, spitVacuum, stepSucking, useVacuum } from './vacuum.js';
import { clearTanks, spawnStored, stepTanks, TANK_LIMIT } from './vacuum_tank.js';

// Sem tiro próprio, o acerto forjado pelo convidado não vale nada.
const SHOTS = { frog: resolveFrogShot, rope: resolveBungeeShot, punch: resolvePunch, vacuum: () => [],
  boomerangs: resolveBoomerangShot };
const TRIGGERS = { vacuum: useVacuum };
const ALT_FIRES = { vacuum: spitVacuum };
const REQUESTS = { fight_suck_request: hostSuck, fight_spit_request: hostSpit };

const setTank = (game, { targetId, count }) => {
  const player = game.players.get(targetId);
  if (player) player.oddStatus.tank = count;
};

const EFFECTS = {
  fight_frog: showFrog,
  fight_mark: applyBungeeEffect,
  fight_rope: applyBungeeEffect,
  fight_rope_end: applyBungeeEffect,
  fight_punch: applyPunch,
  fight_suck: (game, effect) => showSuck(game, effect),
  fight_puff: (game, effect) => showSuck(game, effect, true),
  fight_pull: markPull,
  fight_tank: setTank,
  fight_spit: spawnStored,
  ...UTILITY_EFFECTS,
  fight_boomerang: launchBoomerang,
  fight_flight: followFlight,
  fight_flight_end: endHostFlight,
};

export const resolveFightShot = (game, shooterId, config, pellets) =>
  SHOTS[config.fight](game, shooterId, config, pellets);

export function useFightTrigger(game, config) {
  const use = TRIGGERS[config.fight];
  use?.(game);
  return Boolean(use);
}

export const useFightAltFire = (game, config) => ALT_FIRES[config.fight]?.(game);

export const applyFightEffect = (game, effect) => EFFECTS[effect.kind]?.(game, effect);

export const handleFightRequest = (game, peerId, msg) => REQUESTS[msg.kind]?.(game, peerId, msg.direction);

// O boneco parado só entra na física quando tem velocidade.
function wakeDummies(game) {
  for (const player of game.players.values()) {
    if (!player.isDummy || !player.alive || Math.hypot(player.vx, player.vz) > 0.02) continue;
    const input = {};
    applyFightInput(game, player, input, 0);
    const pull = input.pullX || input.pullZ;
    if (pull) player.vx += Math.sign(pull) * 0.05;
  }
}

// Antes dos foguetes e das granadas: o que chegou ao Aspirador não explode nele.
export function stepFightWeapons(game, dt) {
  if (game.isHost) {
    stepSucking(game);
    stepTanks(game);
    stepPunches(game);
    wakeDummies(game);
  }
  stepBungees(game);
  stepBoomerangGun(game, dt);
  stepUtilities(game, dt);
  updateFrogHud(game);
}

// Puxões da corda e do Aspirador, na máquina que move o corpo.
export function applyFightInput(game, body, input, dt) {
  pullByRope(game, body, input, dt);
  pullByVacuum(game, body, input);
  applyUtilityInput(game, body, input, dt);
}

// Devolve falso para a arma que usa o mostrador de munição comum.
export function showFightHud(game, config) {
  if (config.fight !== 'vacuum') return false;
  game.ui.updateWeapon(`${game.localPlayer.oddStatus.tank ?? 0}/${TANK_LIMIT}`, false, 0, 'TANQUE');
  return true;
}

export function clearFightWeapons(game) {
  clearBungees(game);
  clearBoomerangGun(game);
  clearUtilities(game);
  clearTanks(game);
  game._punches?.clear();
  game._vacuumSucking?.clear();
  game._puffReadyAt?.clear();
  game._suckSentAt = undefined;
  game.ui.setFrog?.(null);
}
