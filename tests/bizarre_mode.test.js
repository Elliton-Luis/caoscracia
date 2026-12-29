// Task 64, comportamentos 10 a 15: o modo Só Bizarrice, no jogo real, no host e no convidado.
import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_UTILITIES, GRENADES, WEAPON_CATEGORIES } from '../src/config.js';
import { MATCH_OBJECTIVES, normalizeMatchObjective, rankMatchPlayers } from '../src/match_objectives.js';
import { NEXT_MATCH_OPTIONS } from '../src/next_match_vote.js';
import { BAN_WEAPON, CHAOS_RULES } from '../src/rule_vote.js';
import { normalizeTeamSettings } from '../src/teams.js';
import { WEIRD_UTILITIES } from '../src/weapon_groups.js';
import { click, finishedMatch, stateOf } from './next_match_room.js';
import { ask, GUEST, HOST, kill, SLOTS, started, TABLE } from './weapon_groups_range.js';

const bizarre = (t, options = {}) => started(t, { objective: 'bizarre', ...options });
const weirdIn = (slot) => WEAPON_CATEGORIES[slot].filter((id) => TABLE.weird.includes(id) && id !== 'chaos_laser');

// O que cada pessoa tem, igual no host e na própria tela.
function hand({ host, guest }, id) {
  const peer = id === HOST ? host : guest;
  const loadout = { ...peer.game.loadout };
  assert.deepEqual(host.game.players.get(id).loadout, loadout, `${id}: o host vê outro arsenal`);
  for (const slot of SLOTS) assert.ok(weirdIn(slot).includes(loadout[slot]), `${id}: ${slot} = ${loadout[slot]}`);
  const utilities = [...peer.game.equippedUtilities];
  assert.equal(new Set(utilities).size, 2, `${id}: ${utilities}`);
  assert.ok(utilities.every((item) => WEIRD_UTILITIES.includes(item) && GRENADES[item]), `${id}: ${utilities}`);
  for (const screen of [host, guest]) {
    const weapon = screen.game.players.get(id).weaponId;
    assert.ok(Object.values(loadout).includes(weapon), `${screen.id}: ${id} segura ${weapon}`);
  }
  assert.equal(peer.game.weapon.config.id, peer.game.players.get(id).weaponId);
  return { loadout, utilities };
}

test('T-64 comp. 10: o objetivo existe nos três modos, na votação e em times', () => {
  assert.equal(MATCH_OBJECTIVES.bizarre?.label, 'Só Bizarrice');
  for (const mode of ['normal', 'democracy', 'chaos']) assert.equal(normalizeMatchObjective(mode, 'bizarre'), 'bizarre', mode);
  assert.ok(NEXT_MATCH_OPTIONS.objective.includes('bizarre'));
  assert.ok(normalizeTeamSettings('bizarre', { size: 2 }), 'sem times');
});

test('T-64 comp. 10: vence quem elimina mais, como no Mata-mata', () => {
  const players = [{ id: 'a', kills: 1, deaths: 0, damageDealt: 900, objectiveScore: 9, flagPoints: 9 },
    { id: 'b', kills: 3, deaths: 5, damageDealt: 100, objectiveScore: 0, flagPoints: 0 }];
  assert.deepEqual(rankMatchPlayers(players, 'bizarre').map((p) => p.id), ['b', 'a']);
});

for (const mode of ['normal', 'democracy', 'chaos']) {
  test(`T-64 comp. 11: no modo ${mode} cada um nasce com três armas malucas e duas utilitárias`, async (t) => {
    const game = await bizarre(t, { mode });
    assert.equal(game.guest.game._matchObjective, 'bizarre');
    hand(game, HOST);
    hand(game, GUEST);
  });
}

test('T-64 comp. 11 e 12: a cada vida sorteia de novo, nunca repete a arma do espaço nem dá o Raio', async (t) => {
  const game = await bizarre(t);
  let seed = 0;
  t.mock.method(Math, 'random', () => ((seed += 0.07) % 1));
  let previous = { [HOST]: hand(game, HOST), [GUEST]: hand(game, GUEST) };
  const utilities = new Set();
  for (let life = 0; life < 12; life++) {
    for (const [victim, killer] of [[GUEST, HOST], [HOST, GUEST]]) {
      kill(game.room, game.host, victim, killer);
      game.room.advance(8);
      const now = hand(game, victim);
      for (const slot of SLOTS) {
        assert.notEqual(now.loadout[slot], previous[victim].loadout[slot], `vida ${life}: ${victim} repetiu ${slot}`);
      }
      now.utilities.forEach((item) => utilities.add(item));
      previous[victim] = now;
    }
  }
  assert.ok(utilities.size > 2, `as utilitárias não mudam: ${[...utilities]}`);
});

test('T-64 comp. 11: quem entra no meio da partida recebe o sorteio', async (t) => {
  const game = await bizarre(t);
  const late = await game.room.join('peer-caio');
  game.room.advance(0.5);
  hand({ host: game.host, guest: late }, 'peer-caio');
  hand(game, GUEST);
});

test('T-64 comp. 13 e Nunca: o convidado troca entre as três dele e não pega outra', async (t) => {
  const game = await bizarre(t);
  const { loadout } = hand(game, GUEST);
  const holder = game.host.game.players.get(GUEST);
  let request = 0;
  for (const slot of ['secondary', 'melee', 'primary', 'melee']) {
    ask(game.room, game.host, loadout[slot], ++request);
    assert.equal(holder.weaponId, loadout[slot], `não trocou para ${slot}`);
  }
  const others = ['ak47', 'pistol9mm', 'knife', 'chaos_laser',
    ...SLOTS.map((slot) => weirdIn(slot).find((id) => id !== loadout[slot]))];
  for (const weaponId of others) {
    ask(game.room, game.host, weaponId, ++request);
    assert.ok(Object.values(loadout).includes(holder.weaponId), `aceitou ${weaponId}`);
    assert.deepEqual(holder.loadout, loadout);
  }
});

test('T-64 comp. 13: o Hub não abre e a tela diz que as armas são sorteadas', async (t) => {
  const { room, host, guest } = await bizarre(t);
  for (const peer of [host, guest]) {
    peer.game.input.isLocked = true;
    room.as(peer, () => peer.game.input.onArsenalTogglePressed());
    assert.equal(Boolean(peer.game._arsenalOpen), false, peer.id);
    assert.match(peer.document.querySelector('body').textContent, /Armas sorteadas a cada vida/, peer.id);
  }
});

test('T-64 comp. 14: regras de arma ficam fora do sorteio e da votação', async (t) => {
  const { host } = await bizarre(t, { mode: 'democracy' });
  const excluded = host.game._ruleRound.excludedRules;
  const weaponRules = Object.keys(CHAOS_RULES).filter((id) => CHAOS_RULES[id].effects?.forcedWeapon);
  for (const id of [...weaponRules, 'random_weapon_kill', BAN_WEAPON]) assert.ok(excluded.has(id), id);
  const offered = host.game._ruleRound.effectCandidates();
  assert.deepEqual(offered.filter((id) => excluded.has(id)), []);
});

test('T-64 comp. 8: o Só Bizarrice ignora as categorias da sala', async (t) => {
  const game = await bizarre(t, { groups: ['snipers'] });
  hand(game, HOST);
  hand(game, GUEST);
});

test('T-64 comp. 10: a votação da próxima partida começa o Só Bizarrice', async (t) => {
  const { room, host, guests: [guest] } = await finishedMatch(t);
  click(room, guest, 'Só Bizarrice');
  click(room, host, 'Começar agora');
  assert.equal(stateOf(guest).objective, 'bizarre');
  room.advance(0.5);
  hand({ host, guest }, GUEST);
});

test('T-64 comp. 11: depois do Só Bizarrice, o Mata-mata volta ao arsenal da pessoa', async (t) => {
  // Só rifles: nenhuma arma maluca sorteada pode sobrar.
  const { room, host, guest } = await bizarre(t, { groups: ['rifles'] });
  await room.run(host, (game) => game._hostEndMatch());
  click(room, guest, 'Mata-mata');
  click(room, host, 'Começar agora');
  room.advance(0.5);
  assert.deepEqual(guest.game.loadout, guest.game.ui.selectedLoadout);
  assert.deepEqual(guest.game.equippedUtilities, DEFAULT_UTILITIES);
});
