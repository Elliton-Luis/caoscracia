# Task 72: explicação

## O problema, antes e agora
A Pistola Clarão só cegava se acertasse o corpo. Agora todo tiro explode em luz onde para e cega quem está em volta. O acerto direto cega por mais tempo.

## O código
- `src/odd_weapons.js`: `flashBurst` guarda os números: 7 m de raio, 1,5 s até 3,5 m, 0,8 s em 7 m e 0,4 s de costas.
- `src/flash_burst.js`:
  - `burstPoint` confere, no host, que cada trecho do tiro está livre e cabe no alcance. Ponto forjado devolve `null`, e nada explode.
  - `nearbySeconds` dá o tempo de quem está perto. Parede e Bolha no meio dão 0. Quem não olha para a explosão recebe o tempo curto.
  - `resolveFlashBurst` pula quem atirou, aliado, morto, protegido e quem segura o Escudo virado para a luz.
- `src/blind.js`: `whiteLeft` calcula quanto falta de tela branca. Um clarão mais curto que isso não faz nada.
- `src/game.js`: chama a regra antes do dano, para o acerto não tirar antes a proteção de respawn.

## Escolhas
- Quem atirou e o time não ficam cegos.
- O acerto direto num camuflado explode no corpo dele, então a luz mostra onde ele está naquele instante.

## Provas
`tests/flash_burst.test.js` e `tests/task67_flash.test.js`, no host e no convidado. No navegador: 2,97 s no acerto direto, 1,50 s perto e de frente, 0,42 s de costas.

## Sem prova
Partida real pela internet.
