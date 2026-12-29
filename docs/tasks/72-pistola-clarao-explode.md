# Task 72: o tiro da Pistola Clarão explode em luz

## Objetivo e porquê
Pedido do usuário, 2026-12-29: "a pistola de clarão nem precisa acertar, ela ao atirar explode e cega, mas se acertar cega por mais tempo, eu queria isso, um combate dinamico, interessante".

## Comportamentos
1. Todo tiro da `flash_pistol` explode em luz onde para: parede, chão, objeto, corpo ou o fim do alcance no ar. Todas as telas veem um clarão branco e ouvem o som ali.
2. A explosão cega os rivais a até 7 m do ponto, com linha de visão livre entre o ponto e os olhos. Paredes, Bolha e objetos sólidos protegem.
3. Tempo de tela toda branca, e depois a visão volta em 0,8 s como hoje:
   - acerto direto no corpo: 3 s, para onde quer que a pessoa olhe;
   - perto da explosão e com ela no campo de visão (até 60° para cada lado do olhar): 1,5 s até 3,5 m, caindo por igual até 0,8 s em 7 m;
   - de costas ou de lado: 0,4 s.
4. Vale o maior tempo que resta. Um clarão curto nunca encurta um longo, e os tempos não somam.
5. Quem atirou, os aliados, os mortos e quem tem proteção de respawn não ficam cegos. O Escudo de Choque protege quem o segura virado para a explosão.
6. O dano do acerto direto não muda. A explosão não fere, não empurra e não detona objetos.
7. O host decide quem fica cego e por quanto tempo. O convidado manda só o tiro; o host confere alcance e ponto como nos outros tiros. Ponto forjado não cega.
8. O `summary` diz que o tiro explode, que cega em volta e que o acerto direto cega por mais tempo.
9. A explosão perto de quem está camuflado não mostra onde a pessoa está. A arma aleatória, que copia efeitos, e a granada de clarão continuam iguais.

## Onde
Regra em `src/flash_burst.js` (novo). `src/blind.js` recebe o tempo e escolhe o maior. `src/odd_weapons.js` e as chamadas em `src/game.js`. Limites: 200 linhas por arquivo e 40 por função.

## Testes
`tests/flash_burst.test.js`, com o jogo real no host e no convidado. Atualize `tests/task67_flash.test.js` onde o contrato novo contradiz: um tiro que erra agora cega quem está perto.
