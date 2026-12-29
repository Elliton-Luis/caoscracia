# Task 68: Lança-Bumerangues

## Objetivo e porquê
Pedido do usuário, 2026-12-29: "seria bom add uma arma de boomerangue, ela atira 6 boomerangues bem rapido ai tem que recarregar". O usuário prefere armas divertidas e dinâmicas, com pouco dano.

## Comportamentos
1. `boomerang_gun`, "Lança-Bumerangues", arma Grande, slot 78, na categoria Malucas. Pente de 6, automática, 480 tiros por minuto: os 6 saem em menos de 0,8 s. Recarga de 2,6 s. A arma recarrega com bumerangues no ar.
2. Cada tiro solta um bumerangue que voa a 26 m/s até 20 m e volta para a mão de quem atirou, onde a pessoa estiver. Até 6 da mesma pessoa voam ao mesmo tempo; com munição infinita, no máximo 12, e o mais antigo some.
3. O voo faz uma curva: um sai pela direita, o seguinte pela esquerda. No meio da ida, ele passa a até 2 m da linha da mira; no fim da ida, cruza o ponto mirado. A curva é a mesma em todas as telas, sem sorteio.
4. O dano final é 12 na ida e 12 na volta, uma vez por pessoa em cada sentido. Não há tiro na cabeça. O bumerangue atravessa a pessoa e segue.
5. Ao bater na parede, no chão, no Escudo ou na Bolha, ele começa a volta. Na volta, ele passa pelas paredes, mas não fere através delas, como o Bumerangue atual. A Bolha corta a volta.
6. Aliado, dono e protegido de respawn não levam dano. O bumerangue fere objetos colocados com a mesma regra do Bumerangue.
7. Quem atirou e morre perde os que estão no ar. Troca de arma não os apaga. Troca de mapa apaga tudo.
8. Só o host decide o dano. O convidado manda a direção no tiro; o host confere munição, ritmo e arma permitida, e vê a mesma alternância de lado.
9. Bumerangue pego de volta não devolve munição.
10. Modelo próprio na mão e em 3ª pessoa, recarga visual, som de arremesso leve por tiro, ícone no Hub. Entra no Gun Game, no Só Bizarrice e na votação como as outras malucas.
11. O Bumerangue atual (`boomerang`) continua igual.

## Onde
Voo novo em `src/boomerang_gun.js`. Aproveite de `src/boomerang.js` o que serve aos dois (malha, acerto, volta), sem copiar. Dados em `src/odd_weapons.js`, desenho em `src/pack_weapon_art_3.js` ou arquivo novo, recarga em `src/reload_visual.js`. Em `src/game.js`, só as chamadas. Limites: 200 linhas por arquivo novo e 40 por função.

## Nunca
- Nunca dois acertos do mesmo bumerangue na mesma pessoa no mesmo sentido.
- Nunca sobra malha na cena depois da morte ou da troca de mapa.
- Nunca o Raio do Caos deixa de ser a última das primárias.

## Testes
`tests/boomerang_gun*.test.js`, com o jogo real no host e no convidado. No navegador: a rajada em 1ª e 3ª pessoa, e o tempo dos 6 tiros.
