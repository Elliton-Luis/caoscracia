# Task 73: explicação

## O problema, antes e agora
- Os bumerangues voltavam por dentro das paredes, e o Lança-Bumerangues parava 2,6 s para recarregar. Agora eles quicam até a mão, e cada um que volta entra no pente.
- A porta do Portal quicava na parede e caía antes de abrir, por até 0,6 s. Agora abre no primeiro contato. O par dura 34 s, e não 20 s.

## O código: bumerangues
- `src/flight_cast.js`: acha o primeiro contato do trecho com caixa, rampa ou chão.
- `src/bounce_flight.js`: anda na ida e na volta, reflete na superfície e solta faísca e som.
- `src/flight_path.js`: guarda o rastro da ida. Quando a mão não está à vista, o voo segue o rastro ou tenta um desvio por cima ou pelos lados.
- `src/flight_sync.js`: o host manda posição e direção a cada quicada e a cada 0,1 s, para as outras telas não se afastarem.
- `src/boomerang_gun.js` e `src/weapon.js`: `returnsAmmo` desliga a recarga, e cada volta põe 1 no pente, também com a arma guardada.
- `src/game.js`: o host recusa o tiro de quem já tem 6 no ar.

## O código: portais
- `src/config.js`: `settlesOnContact` marca o Portal, e `src/world.js` assenta a peça no primeiro contato.
- `src/placed_item_shapes.js`: a duração sai da recarga menos 1 s.
- `src/portal.js`: conta o tempo do segundo arremesso, vira a frente para o lado livre e tira a porta de dentro de objeto sólido.

## Escolhas
- Um bumerangue que não volta em 6 s some e conta como devolvido, para ninguém ficar sem munição.

## Sobra algo solto? Abre brecha?
O host conta os que estão no ar e decide voo, acerto e fim.

## Provas
`tests/boomerang_bounce*.test.js` e `tests/util70_portal*.test.js`, no host e no convidado. No navegador, no mapa do labirinto, 216 de 216 lançamentos voltaram, com média abaixo de 1 s.

## Sem prova
Partida real pela internet e sons. O Bumerangue de arremesso não foi medido no navegador.
