# Task 67: explicação

## O problema, antes e agora
- O Arco Composto exigia mira exata. Agora acerta de raspão a até 0,5 m, como a Besta.
- A tela de quem levava a Pistola Clarão começava a clarear no quadro seguinte. Agora fica branca por 3 s e volta em 0,8 s.
- A Camuflagem escondia o corpo, mas faíscas, fumaça, bandeira, cordas e marcadores entregavam o lugar. Agora tudo some.

## O código
- `src/base_weapons.js`: `nearMissRadius: 0.5` no arco. `src/near_miss.js` recebe `maxRange`, para o raspão não passar do alcance que a carga dá.
- `src/blind.js`: `blindByPistol` põe a tela em branco e guarda o tempo em `_flashHold`. `stepBlind` só começa a clarear quando esse tempo acaba. `clearPistolBlind` limpa na morte e no renascimento. `clearBlind` limpa no fim da partida, inclusive o clarão da granada, porque o laço para de contar o tempo ali.
- `src/cloak.js`: `isCloakedFromView` responde se a pessoa está camuflada para quem olha. Os módulos que desenham algo no corpo dela fazem essa pergunta antes.
- `src/player.js`: a pessoa camuflada não vê a própria arma.
- `src/rope_view.js`: a corda escondida continua viva e volta a aparecer depois.

## Escolhas
- Quem atira num camuflado não vê faíscas no corpo, mas vê a marca de acerto na mira.
- O marcador de líder também some, embora a regra antiga o mostrasse sempre.
- Os monstros continuam a perseguir quem está camuflado. Rastros de tiro, explosões e sons continuam.

## Sobra algo solto? Abre brecha?
Trocar de arma, morrer ou acabar o tempo devolve o que estava visível. Um cliente modificado ainda pode ver a pessoa, porque a posição dela continua a ser enviada.

## Provas
`tests/task67_*.test.js` usam o jogo real, no host e no convidado. No navegador, o clarão mediu opacidade 1 em 0,1 s e 2,9 s, e 0 em 4,1 s. A pessoa camuflada correu, pulou, agachou e levou tiro por 234 quadros sem aparecer.

## Sem prova
Partida real pela internet. A visão do aliado e o raspão do arco não foram vistos no navegador.

## Flecha guiada do Arco (pedido posterior)
- O Arco passou de 0,5 m para 1,2 m (`nearMissRadius`) e ganhou `arrowGuide`. A Besta ficou igual.
- `src/near_miss.js`: com `guided`, `isBetter` escolhe o corpo mais perto do caminho da flecha. Sem ele, vale o primeiro rival do caminho, como na Besta. Quem está invisível não atrai a flecha.
- `aimPoint` guarda onde a flecha ia parar. `src/network/protocol.js` manda esse ponto às outras telas.
- `src/arrow_curve.js` desenha a curva em 10 pedaços. O dano sai na hora do tiro; a curva é só desenho.
