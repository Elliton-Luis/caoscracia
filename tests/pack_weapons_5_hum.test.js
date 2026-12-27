// Task 55, comportamento 7: o zumbido do Gauss na máquina de quem está perto.
import assert from 'node:assert/strict';
import test from 'node:test';
import { run } from './fake_party_game.js';
import { arena, ROLES } from './pack_weapons_5_range.js';

// O som sai do laço de desenho: cada quadro do estande leva também um quadro desse laço em quem escuta.
async function charging(t, id) {
  const game = await arena(t, id, 'gauss');
  const listener = game.peerOf(game.targetId);
  const step = (count, held = {}) => game.frames(count, held, () => run(listener, 16));
  step(20, { [id]: { fire: true } });
  return { game, step, heard: game.sound(listener) };
}

const sounding = (heard) => heard.oscillators.filter((osc) => !osc.stopped).length;

for (const [role, id] of ROLES) {
  test(`T-55 comp. 7: quem está perto ouve o zumbido do ${role}, vindo de quem carrega, e o tom sobe com a carga`, async (t) => {
    const { game, step, heard } = await charging(t, id);
    assert.equal(sounding(heard), 1, 'nenhum zumbido');
    const early = heard.oscillators[0].frequency.targets.at(-1);
    step(50, { [id]: { fire: true } });
    assert.ok(heard.oscillators[0].frequency.targets.at(-1) > early + 50, 'o tom não sobe');
    const { x, z } = game.body(id);
    assert.ok(heard.sources.some((s) => Math.abs(s.x - x) < 0.5 && Math.abs(s.z - z) < 0.5), 'o som não vem de quem carrega');
  });

  for (const [end, finish] of [
    ['solta o tiro', () => {}],
    ['troca de arma', (game) => game.equip('melee', 'knife')],
    ['morre', (game) => game.kill(id)],
    ['muda de mapa', (game) => game.changeMap()],
  ]) {
    test(`T-55 comp. 7 e Nunca: o zumbido para quando o ${role} ${end}`, async (t) => {
      const { game, step, heard } = await charging(t, id);
      assert.equal(sounding(heard), 1, 'nenhum zumbido');
      finish(game);
      step(20);
      assert.equal(sounding(heard), 0);
    });
  }
}
