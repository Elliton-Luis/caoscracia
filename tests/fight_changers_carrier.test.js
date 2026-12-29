// Task 65, comportamento 3: quem vira sapo com a bandeira ou o dispositivo fica igual a quem é atordoado.
// O efeito é o mesmo aviso que o host emite depois do acerto.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { match } from './fake_party_game.js';
import { player, ready, ROLES, seconds } from './fight_changers_range.js';

const EFFECTS = {
  nada: null,
  atordoado: { kind: 'stun', weaponId: 'taser', durationMs: 2000 },
  sapo: { kind: 'fight_frog', durationMs: 4000 },
};
const apply = (host, targetId, name) => {
  if (EFFECTS[name]) host.game._emitOddWeaponEffect({ ...EFFECTS[name], targetId });
};
const affected = (body, name) => (name === 'sapo' ? Boolean(body.oddStatus.frog)
  : name === 'nada' || body.oddStatus.stun > 0);

// Bandeira na mão do rival: quem a leva e quantos pontos ganha em 3 s.
async function flag(t, id, name) {
  const game = await ready(t, id, 'frog_pistol');
  const [host] = game.peers;
  host.game.mapData.flagTower = { x: 0, y: 0, z: -6 };
  host.game._resetFlagRound();
  game.frames(5);
  assert.equal(host.game.flagRound.carrierId, game.targetId, 'controle: não pegou a bandeira');
  apply(host, game.targetId, name);
  assert.ok(affected(player(host, game.targetId), name), `sem o efeito ${name}`);
  game.frames(seconds(3));
  const { carrierId, scores, dropped } = host.game.flagRound.snapshot();
  return { carrier: carrierId === game.targetId, dropped, points: new Map(scores).get(game.targetId) ?? 0 };
}

for (const [role, id] of ROLES) {
  test(`T-65 comp. 3: a bandeira do rival do ${role} segue a regra do atordoamento`, async (t) => {
    const [normal, stunned, frog] = [await flag(t, id, 'nada'), await flag(t, id, 'atordoado'), await flag(t, id, 'sapo')];
    assert.ok(normal.carrier && normal.points >= 2, `controle: ${JSON.stringify(normal)}`);
    assert.deepEqual(frog, stunned);
  });
}

// Golpe de Estado: "c" leva o dispositivo, está na Seção e segura a tecla de usar.
async function device(t, name, { holding }) {
  t.mock.method(Math, 'random', () => 0.999);
  const host = await match(t, { objective: 'coup' });
  const step = (ms) => {
    host.game._gameTimeMs += ms;
    host.game._fixedUpdate(1 / 64);
  };
  host.game.coup.view.update = () => {}; // o estande não desenha as Seções
  step(0);
  step(10_000);
  const { round } = host.game.coup;
  assert.equal(round?.phase, 'live', 'controle: a rodada não começou');
  const carrierId = round.carrierId;
  assert.notEqual(carrierId, 'a', 'controle: o portador é o host');
  const [site] = round.sites;
  const hold = () => {
    Object.assign(player(host, carrierId), { x: site.x, y: site.y ?? 0, z: site.z, vx: 0, vy: 0, vz: 0,
      grounded: true, spawnProtectionTimer: 0 });
    host.game._onEventMessage(carrierId, { type: MSG.COUP_USE, holding: true });
  };
  if (holding === 'antes') { hold(); step(500); assert.ok(round.action, 'controle: não começou a instalar'); }
  apply(host, carrierId, name);
  assert.ok(affected(player(host, carrierId), name), `sem o efeito ${name}`);
  hold();
  step(100);
  const early = { carrier: round.carrierId === carrierId, dropped: Boolean(round.dropped), planting: Boolean(round.action) };
  for (let i = 0; i < 40; i++) step(100);
  return { ...early, phase: round.phase };
}

for (const holding of ['antes', 'depois']) {
  test(`T-65 comp. 3: tecla ${holding}: controle, sem efeito o portador instala`, async (t) => {
    const normal = await device(t, 'nada', { holding });
    assert.equal(normal.phase, 'armed', `controle: ${JSON.stringify(normal)}`);
  });

  test(`T-65 comp. 3: o dispositivo do sapo segue a regra do atordoamento (tecla ${holding} do efeito)`, async (t) => {
    const stunned = await device(t, 'atordoado', { holding });
    t.mock.restoreAll();
    const frog = await device(t, 'sapo', { holding });
    assert.deepEqual(frog, stunned);
  });
}
