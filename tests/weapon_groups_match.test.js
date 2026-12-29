// Task 64, categorias na partida: Game e UI reais no host e no convidado.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPON_CATEGORIES, WEAPONS } from '../src/config.js';
import { CHAOS_RULES } from '../src/rule_vote.js';
import { isVisible } from './fake_menu_dom.js';
import { click } from './next_match_room.js';
import { allowedIn, ask, createRoom, firstAllowed, GUEST, HOST, IDS, kill, LABELS, pickInMenu, playMatch, SLOTS, started,
} from './weapon_groups_range.js';

const ON = ['snipers', 'weird'];
const PICKED = { primary: 'ak47', secondary: 'revolver', melee: 'katana' };

// Ninguém tem, em nenhuma tela, arma de categoria desligada nem espaço vazio.
function onlyAllowed(peers, groups) {
  for (const peer of peers) {
    for (const player of peer.game.players.values()) {
      assert.ok(allowedIn(groups, player.weaponId), `${peer.id}: ${player.id} com ${player.weaponId}`);
    }
    for (const slot of SLOTS) {
      const id = peer.game.loadout[slot];
      assert.ok(WEAPON_CATEGORIES[slot].includes(id) && allowedIn(groups, id), `${peer.id}: ${slot} = ${id}`);
    }
  }
}

test('T-64 comp. 6 e 8: quem chega com arma desligada recebe a primeira ligada do espaço', async (t) => {
  const { host, guest } = await started(t, { groups: ON, loadout: PICKED });
  const expected = Object.fromEntries(SLOTS.map((slot) => [slot, firstAllowed(ON, slot)]));
  assert.deepEqual(expected, { primary: 'sniper', secondary: 'pistol9mm', melee: 'knife' });
  assert.deepEqual(guest.game.loadout, expected);
  assert.deepEqual(host.game.players.get(GUEST).loadout, expected);
  assert.deepEqual(guest.game.ui.selectedLoadout, PICKED, 'a escolha da pessoa mudou');
  onlyAllowed([host, guest], ON);
});

for (const weaponId of ['ak47', 'bazooka', 'revolver', 'shorty', 'katana']) {
  test(`T-64 comp. 2 e Nunca: o host recusa o convidado que pede ${weaponId}, desligada`, async (t) => {
    const { room, host, guest } = await started(t, { groups: ON });
    const before = { ...host.game.players.get(GUEST).loadout };
    ask(room, host, weaponId);
    assert.deepEqual(host.game.players.get(GUEST).loadout, before);
    assert.notEqual(host.game.players.get(GUEST).weaponId, weaponId);
    onlyAllowed([host, guest], ON);
  });
}

test('T-64 comp. 2: a arma de categoria ligada o host aceita nas duas telas', async (t) => {
  const { room, host, guest } = await started(t, { groups: ON });
  ask(room, host, 'railgun');
  assert.equal(host.game.players.get(GUEST).weaponId, 'railgun');
  assert.equal(guest.game.weapon.config.id, 'railgun');
});

test('T-64 comp. 2 e 4: o Hub só mostra as armas ligadas, com o título da categoria', async (t) => {
  const { room, host, guest } = await started(t, { groups: ON });
  for (const peer of [host, guest]) {
    for (const slot of SLOTS) {
      room.as(peer, () => {
        peer.game._setArsenalOpen(true);
        peer.game.ui._hubCategory = slot;
        peer.game.ui.renderHubWeapons();
      });
      const grid = peer.document.querySelector('#hub-weapons-grid');
      const shown = grid.querySelectorAll('[data-hub-weapon]').map((node) => node.dataset.hubWeapon);
      assert.ok(shown.length > 0, `${slot} vazio`);
      assert.deepEqual(shown.filter((id) => !allowedIn(ON, id)), [], `${peer.id} ${slot}`);
      const titled = slot === 'primary' ? ['snipers', 'weird'] : ['weird'];
      for (const group of titled) assert.ok(grid.textContent.includes(LABELS[group]), `${slot}: ${group}`);
    }
  }
});

test('T-64 comp. 3: o lobby do host e o do convidado dizem as categorias da sala', async (t) => {
  const room = createRoom(t);
  const groups = ['pistols', 'shotguns'];
  const host = await room.host({ weaponGroups: groups, prepare: pickInMenu(groups) });
  const guest = await room.join(GUEST);
  for (const peer of [host, guest]) {
    const text = peer.document.querySelector('#lobby-overlay').textContent;
    for (const [group, label] of Object.entries(LABELS)) {
      assert.equal(text.includes(label), ['pistols', 'shotguns'].includes(group), `${peer.id}: ${label}`);
    }
  }
});

test('T-64 comp. 9: quem entra no meio da partida recebe as categorias antes de ter arma', async (t) => {
  const { room, host } = await started(t, { groups: ON });
  const late = await room.join('peer-caio', undefined, { loadout: PICKED });
  room.advance(0.5);
  assert.ok(late.game.inMatch);
  onlyAllowed([late], ON);
  for (const slot of SLOTS) assert.ok(allowedIn(ON, host.game.players.get('peer-caio').loadout[slot]), slot);
});

test('T-64 comp. 9: a escolha vale na partida seguinte da mesma sala', async (t) => {
  const { room, host, guest } = await started(t, { groups: ON });
  await room.run(host, (game) => game._hostEndMatch());
  click(room, host, 'Começar agora');
  room.advance(0.5);
  assert.ok(host.game.players.has(GUEST) && guest.game.inMatch);
  ask(room, host, 'ak47');
  onlyAllowed([host, guest], ON);
});

test('T-64 comp. 7: banimento e regra de arma imposta nunca sorteiam arma desligada', async (t) => {
  const { host } = await started(t, { groups: ON, mode: 'democracy' });
  const round = host.game._ruleRound;
  const candidates = round.banCandidates();
  assert.ok(candidates.length > 0);
  assert.deepEqual(candidates.filter((id) => !allowedIn(ON, id)), []);
  const forced = round.effectCandidates().map((id) => CHAOS_RULES[id].effects.forcedWeapon).filter(Boolean);
  assert.deepEqual(forced.filter((id) => !allowedIn(ON, id)), []);
});

test('T-64 comp. 7: a Roleta de Armas só sorteia arma ligada', async (t) => {
  const { room, host, guest } = await started(t, { groups: ON });
  let seed = 0;
  t.mock.method(Math, 'random', () => ((seed += 0.137) % 1));
  room.as(host, () => host.game._applyChaosEffects(['random_weapon_kill']));
  for (let i = 0; i < 25; i++) {
    kill(room, host);
    room.advance(0.2);
    const id = host.game.weapon.config.id;
    assert.ok(allowedIn(ON, id) && !WEAPONS[id].secret, id);
    room.advance(6);
  }
  onlyAllowed([host, guest], ON);
});

test('T-64 Nunca: o banimento e as categorias valem juntos, um não apaga o outro', async (t) => {
  const { room, host, guest } = await started(t, { groups: ON, mode: 'democracy' });
  for (const peer of [host, guest]) room.as(peer, () => peer.game._applyChaosEffects([], ['sniper']));
  room.flush();
  onlyAllowed([host, guest], ON);
  assert.notEqual(host.game.loadout.primary, 'sniper');
  ask(room, host, 'sniper', 2);
  ask(room, host, 'ak47', 3);
  assert.ok(!['sniper', 'ak47'].includes(host.game.players.get(GUEST).weaponId));
  for (const peer of [host, guest]) room.as(peer, () => peer.game._applyChaosEffects([], []));
  ask(room, host, 'ak47', 4);
  assert.notEqual(host.game.players.get(GUEST).weaponId, 'ak47', 'acabar o banimento religou a categoria');
});

test('T-64 comp. 8: o Gun Game ignora as categorias', async (t) => {
  const { host } = await started(t, { groups: ['snipers'], objective: 'gungame' });
  const first = host.game.players.get(HOST).weaponId;
  const normal = await import('../src/gun_game.js');
  assert.equal(first, normal.gunGameWeaponAt(0));
});

for (const bad of ['lixo', 7, { rifles: false }, [null, 'nada']]) {
  test(`T-64 Nunca: categorias ${JSON.stringify(bad)} na criação ou na rede não derrubam a partida`, async (t) => {
    const { room, host, guest } = await started(t, { groups: bad });
    for (const entry of room.sent.filter((item) => item.from === HOST && 'weaponGroups' in item.msg)) {
      room.as(guest, () => guest.game._onEventMessage(HOST, { ...entry.msg, weaponGroups: bad }));
    }
    room.advance(0.5);
    ask(room, host, 'bazooka');
    assert.equal(host.game.players.get(GUEST).weaponId, 'bazooka');
    onlyAllowed([host, guest], IDS);
  });
}

test('T-64 comp. 9: o Mapa de Teste mostra tudo', (t) => {
  const room = createRoom(t);
  const solo = room.open(HOST);
  solo.game.ui.weaponGroups = ['snipers'];
  room.as(solo, () => solo.game._startTestRange({ name: 'x', weaponId: 'ak47' }));
  room.as(solo, () => {
    solo.game._setArsenalOpen(true);
    solo.game.ui._hubCategory = 'primary';
    solo.game.ui.renderHubWeapons();
  });
  const shown = solo.document.querySelector('#hub-weapons-grid').querySelectorAll('[data-hub-weapon]')
    .map((node) => node.dataset.hubWeapon);
  assert.deepEqual(WEAPON_CATEGORIES.primary.filter((id) => !WEAPONS[id].secret && !shown.includes(id)), []);
  assert.equal(solo.game.weapon.config.id, 'ak47');
  assert.equal(isVisible(solo.document.querySelector('#hub-weapons-grid')), true);
});
