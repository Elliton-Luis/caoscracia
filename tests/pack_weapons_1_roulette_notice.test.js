// Task 51, comportamentos 7 a 10 com gatilho real: o atirador vê aviso e ouve som, no host e no convidado.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../src/seeded_random.js';
import { duel, recorded, ROLES } from './pack_weapons_1_range.js';
import { player } from './fake_party_game.js';

const words = (call) => call.slice(1).filter((arg) => typeof arg === 'string' && /\p{L}{4}/u.test(arg));
const uiKeys = (log) => log.map((call) => `${String(call[0])} ${words(call).join('|')}`);
const soundKeys = (log) => log.map((call) => String(call[0]));

for (const [role, id] of ROLES) {
  test(`T-51 comp. 10: o ${role} recebe aviso e som na mortal que acerta e na traiçoeira`, async (t) => {
    const game = await duel(t, id, 'russian_roulette');
    Math.random.mock.mockImplementation(mulberry32(3));
    game.shooter.game.weapon.config = { ...game.shooter.game.weapon.config, spread: 0, adsSpread: 0 };
    const ui = [];
    const sound = [];
    game.shooter.game.ui = recorded(game.shooter.game.ui, ui);
    game.shooter.game.audio = recorded(game.shooter.game.audio, sound);
    const step = (action) => {
      ui.length = 0;
      sound.length = 0;
      action();
      game.play(false, 50);
      return { ui: uiKeys(ui), sound: soundKeys(sound) };
    };
    // Base do que um tiro e um dano comuns já mostram e tocam.
    const hurt = step(() => { game.host.game._hostProcessHit(id, id, 50, false, true, 'ak47'); });
    const results = [];
    for (let i = 0; i < 6; i++) {
      game.heal(100);
      game.heal(100, id);
      game.render();
      const seen = step(() => game.click());
      const kind = !player(game.host, game.targetId).alive ? 'deadly' : game.health(id) === 50 ? 'treacherous' : 'normal';
      results.push({ kind, ...seen });
    }
    assert.deepEqual(results.map((r) => r.kind).sort(),
      ['deadly', 'normal', 'normal', 'normal', 'normal', 'treacherous']);
    game.play(false, 200);
    game.heal(10);
    const kill = step(() => game.host.game._hostProcessHit(id, game.targetId, 40, false, false, 'russian_roulette'));
    const usual = [hurt, kill, ...results.filter((r) => r.kind === 'normal')];
    for (const channel of ['ui', 'sound']) {
      const base = new Set(usual.flatMap((r) => r[channel]));
      for (const result of results.filter((r) => r.kind !== 'normal')) {
        assert.ok(result[channel].some((key) => !base.has(key)), `${result.kind} sem ${channel}: ${result[channel]}`);
      }
    }
  });
}
