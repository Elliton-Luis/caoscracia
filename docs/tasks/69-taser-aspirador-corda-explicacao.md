# Task 69: explicação

## O problema, antes e agora
- O Taser só paralisava. Agora um acerto mata.
- O Aspirador puxa 50% mais rápido: objetos a 21 m/s e rivais a até 10,5 m/s.
- A corda tinha limite de 6 s, mas uma parede no meio a cortava depois de 1 s. Agora dura 5 s inteiros.

## O código
- `src/odd_weapons.js`: `lethal: true` no Taser. `src/game.js` usa `lethalDamage` para essa marca, como na Roleta-Russa, e passa o tiro por `admitHarpoonShot`, que recusa acerto além do alcance ou atrás de parede.
- `src/vacuum.js`: `OBJECT_SPEED` e `RIVAL_SPEED`.
- `src/bungee.js`: saiu `BLOCKED_MS`. A corda acaba com o tempo, a morte de quem atirou ou de quem está preso, a saída, a troca de mapa ou uma corda nova.

## Sobra algo solto? Abre brecha?
Escudo, Bolha, proteção de respawn e Segunda Chance ainda salvam do Taser. Com parede no meio, a colisão impede o puxão de atravessar.

## Provas
`tests/task69*.test.js` e os testes antigos do Taser, da corda e do Aspirador, no host e no convidado.

## Sem prova
Partida real pela internet.
