# Task 61: explicação

## O problema, antes e agora
O arremesso do Bumerangue esperava 4 s. Agora a pessoa arremessa de novo assim que ele volta à mão. Continua um no ar por pessoa.

## O código
- `src/odd_weapons.js`: `cooldown: 0` na habilidade.
- `src/game.js`, `_performLocalMelee`: com o Bumerangue no ar, nenhum botão faz nada. Antes a guarda valia só para o golpe.
- `src/boomerang.js`, `throwBoomerang`: se o voo anterior já está na volta, o pedido fica em `queued`. Se ele está na ida, o pedido é ignorado.
- `armBoomerang`: arma o pedido em espera, e não o voo antigo.
- `finishFlight`: quando o voo acaba com o dono vivo, o pedido em espera sai por `launch`.

## Escolhas
O convidado pega o Bumerangue antes de o host ver a volta acabar. Por isso o host guarda um pedido, em vez de o perder. O host nunca encurta nem reinicia um voo.

## Sobra algo solto? Abre brecha?
Um convidado modificado só consegue voos em sequência, como quem arremessa sem pausa. Com cinco pedidos juntos, ele dá até 4 acertos em dois voos; antes eram 2. A morte e a troca de mapa apagam o voo e o pedido.

## Provas
`tests/boomerang_no_cooldown.test.js` usa o jogo real, no host e no convidado, com 150 ms de atraso.

## Sem prova
Partida real pela internet. Com arremessos sem pausa e atraso que varia, o host pode ignorar um arremesso. A Bolha foi simulada no teste.
