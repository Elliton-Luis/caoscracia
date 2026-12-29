// Task 65, Aspirador: rivais, sopro, tanque, morte, saída, troca de mapa e dois Aspiradores (comp. 7 a 9 e 13).
import assert from 'node:assert/strict';
import test from 'node:test';
import { drop } from './fake_party_game.js';
import { grenade } from './chaos_laser_range.js';
import { capture, equip, face, peak, putItem, ready, ROLES, seconds, setAll, skill } from './fight_changers_range.js';
import { out, spit, suck, vac } from './fight_changers_vacuum_range.js';

const ID = 'vacuum_gun';
const SPOT = { x: 0, y: 1.2, z: -5 };

async function facing(t, id, meters = 7) {
  const game = await ready(t, id, ID, meters);
  const pulled = () => peak(game, game.targetId, 0.8, { [id]: { fire: true } });
  const pushed = () => { skill(game, id); return peak(game, game.targetId, 0.4); };
  return { ...game, pulled, pushed };
}

async function loaded(t, id) {
  const game = await vac(t, id);
  const bomb = grenade(game, SPOT);
  suck(game, 1.5);
  assert.equal(bomb.get(), undefined, 'controle: a granada não entrou');
  return game;
}

const refusals = [
  ['o companheiro', (game, id) => { setAll(game, id, { teamId: 'blue' }); setAll(game, game.targetId, { teamId: 'blue' }); }],
  ['o protegido do respawn', (game) => setAll(game, game.targetId, { spawnProtectionTimer: 9, hasMovedSinceSpawn: false })],
  ['o rival na Bolha', (game) => { putItem(game, 'bubble', 0, -7); game.frames(10); }],
  ['o rival com o Escudo de frente', (game) => {
    equip(game, game.targetId, 'melee', 'riot_shield');
    face(game, game.targetId, Math.PI);
    game.frames(2);
  }],
  ['o rival atrás da parede', (game) => game.wall({ z: [-4, -3] })],
];

for (const [role, id] of ROLES) {
  test(`T-65 comp. 7: o ${role} puxa o rival do cone devagar, até 10,5 m/s, sem dano`, async (t) => {
    const game = await facing(t, id);
    const top = game.pulled();
    assert.ok(top.vz > 1 && top.h <= 11, `puxão ${top.vz}, ${top.h}`);
    assert.equal(game.health(), 100);
  });

  test(`T-65 comp. 8: com o tanque vazio o ${role} sopra quem está a até 8 m, com espera de 1,5 s`, async (t) => {
    const game = await facing(t, id);
    assert.ok(game.pushed().vz < -3, 'sem sopro');
    assert.equal(game.peerOf(id).game._isAiming, false);
    const again = (wait) => {
      game.frames(seconds(wait));
      game.put(game.targetId, 0, -7);
      game.frames(2);
      return game.pushed().h;
    };
    assert.ok(again(0.4) < 0.5, 'soprou antes de 1,5 s');
    assert.ok(again(1) > 3, 'não voltou a soprar');
  });

  test(`T-65 comp. 8: o sopro do ${role} não chega a 9,5 m`, async (t) => {
    const game = await facing(t, id, 9.5);
    assert.ok(game.pushed().h < 0.5);
  });

  // Controle das recusas: os comp. 7 e 8 acima, o mesmo cenário sem o impedimento.
  for (const [name, build] of refusals) {
    test(`T-65 comp. 13: o ${role} não puxa nem sopra ${name}`, async (t) => {
      const game = await facing(t, id);
      build(game, id);
      assert.ok(game.pulled().h < 0.5, 'puxou');
      // Volta ao lugar sem game.put, que tiraria a proteção do respawn.
      setAll(game, game.targetId, { x: 0, y: 0, z: -7, vx: 0, vy: 0, vz: 0 });
      game.frames(5);
      assert.ok(game.pushed().h < 0.5, 'soprou');
    });
  }

  test(`T-65 comp. 9: a tela do ${role} mostra quantos objetos há no tanque`, async (t) => {
    const game = await vac(t, id);
    const log = game.peerOf(id).ui;
    for (let count = 1; count <= 3; count++) {
      grenade(game, SPOT, { id: `g${count}`, wait: 2 });
      suck(game, 1.5);
      const told = () => log.slice(-60).some(([name, ...args]) => args.some((arg) => arg === count
        || new RegExp(`(^|\\D)${count}\\s*(/\\s*5)?($|\\D)`).test(String(arg))) && /tank|tanque|vacuum|weapon|gauge|skill/i.test(name));
      assert.ok(told(), `não mostra ${count}: ${JSON.stringify(log.slice(-3))}`);
    }
  });

  test(`T-65 comp. 9: trocar de arma guarda os objetos do ${role}`, async (t) => {
    const game = await loaded(t, id);
    for (const [category, weapon] of [['primary', 'ak47'], ['primary', ID]]) {
      setAll(game, id, { weaponSwitchReadyAt: 0 });
      equip(game, id, category, weapon);
    }
    game.aim(0, 1.2, -6);
    spit(game);
    assert.equal(out(game).length, 1);
  });

  test(`T-65 comp. 9: se o ${role} morre, os objetos caem ali`, async (t) => {
    const game = await loaded(t, id);
    const spot = { ...game.body(id) };
    game.kill(id);
    game.frames(3);
    const [item] = out(game);
    assert.ok(item, 'o objeto sumiu');
    assert.ok(Math.hypot(item.x - spot.x, item.z - spot.z) < 2, `caiu longe: ${item.x}, ${item.z}`);
  });

  test(`T-65 Nunca: a troca de mapa esvazia o tanque do ${role}`, async (t) => {
    const game = await loaded(t, id);
    game.changeMap();
    game.frames(30);
    game.put(id, 0, 0);
    game.aim(0, 1.2, -6);
    spit(game);
    assert.equal(out(game).length, 0);
  });
}

test('T-65 Nunca: o convidado que sai não deixa objeto guardado nem no ar', async (t) => {
  const game = await loaded(t, 'b');
  drop(game.host, 'b');
  for (let i = 0; i < 30; i++) game.host.game._fixedUpdate(1 / 64);
  assert.ok(out(game).every((item) => item.fuseTimer !== Infinity && !item.stored), 'objeto preso no tanque de quem saiu');
});

test('T-65 Nunca: repetir o cuspe do convidado não duplica o objeto', async (t) => {
  const game = await loaded(t, 'b');
  const { log, replay } = capture(game);
  game.frames(20);
  const usual = new Set(log.map((msg) => msg.type));
  log.length = 0;
  spit(game);
  const message = log.find((msg) => !usual.has(msg.type));
  assert.ok(message, 'o botão direito não mandou mensagem');
  assert.equal(out(game).length, 1, 'controle: não cuspiu');
  for (let i = 0; i < 5; i++) replay(message);
  game.frames(3);
  assert.equal(out(game).length, 1);
});

test('T-65 Nunca: o convidado vê a granada perto e o host longe: o host não entrega', async (t) => {
  const game = await vac(t, 'b');
  const bomb = grenade(game, SPOT);
  const [host, guest] = game.peers;
  const place = () => {
    Object.assign(bomb.get(host) ?? {}, { x: 0, y: 1.2, z: -20, vx: 0, vy: 0, vz: 0 });
    Object.assign(bomb.get(guest) ?? {}, { ...SPOT, vx: 0, vy: 0, vz: 0 });
  };
  place();
  game.frames(seconds(1.5), { b: { fire: true } }, place);
  assert.ok(bomb.get(host), 'o host entregou uma granada a 20 m');
});

test('T-65 Nunca: dois Aspiradores no mesmo objeto: só um fica com ele', async (t) => {
  const game = await vac(t, 'a');
  equip(game, 'b', 'primary', ID);
  game.put('a', 0, 0);
  game.put('b', 0, -10);
  const bomb = grenade(game, SPOT);
  game.aim(0, 1.2, -10, 'a');
  game.aim(0, 1.2, 0, 'b');
  game.frames(seconds(1.5), { a: { fire: true }, b: { fire: true } });
  game.frames(3);
  assert.equal(bomb.get(), undefined, 'controle: ninguém sugou');
  game.aim(10, 1.2, 0, 'a');
  game.aim(10, 1.2, -10, 'b');
  game.frames(3);
  spit(game, 'a');
  spit(game, 'b');
  assert.equal(out(game).length, 1);
});
