# Task 70: explicação

## O problema, antes e agora
O usuário pediu mais utilitárias, no rumo de lutas divertidas. São quatro, todas sem dano: Casca de Banana, Ventilador, Granada Troca-Troca e Portal.

## O código
- `src/utility_items.js`: liga as quatro ao passo do jogo, às teclas e aos avisos do host. O que a pessoa deixou some quando ela morre ou sai.
- `src/banana_peel.js`: o host vê quem pisa. A máquina de quem pisou guarda o rumo e move o corpo a pelo menos 9 m/s por 1,5 s. `isSliding` impede o ataque (`src/stun.js`).
- `src/fan.js`: `windAt` dá a força do vento num corredor de 9 × 2,4 m, até 13 m/s, cheia até 6 m. Parede corta. Cada máquina empurra o que ela mesma move; a galinha é do host.
- `src/swap_grenade.js`: `findRival` escolhe o rival mais perto da explosão. `swapPlaces` confere os dois lugares antes: ou os dois trocam, ou ninguém sai.
- `src/portal.js`: a primeira porta é azul, a segunda é laranja. `isInside` vê quem encosta, e `sendThrough` põe a pessoa 0,9 m à frente da outra porta.
- `src/utility_warp.js`: `isSafeSpot` recusa parede, buraco e fora do mapa. `warpPlayer` numera cada teleporte, para o host recusar a posição antiga que ainda chega do convidado.

## Escolhas
- O vento empurra também o dono do Ventilador, para dar saltos.
- Pessoas de todos os times passam pelo Portal. Granadas, foguetes e bumerangues não passam.
- Troca-Troca sem rival gasta metade da recarga.

## Sobra algo solto? Abre brecha?
O host decide efeitos e lugares, e confere a recarga da Troca-Troca. Morte, saída e troca de mapa apagam portas, cascas e ventiladores.

## Provas
`tests/util70_*.test.js` usam o jogo real, no host e no convidado. As quatro foram vistas no navegador, só no host.

## Sem prova
Partida real pela internet e sons. O Aspirador, o Raio e a Bolha contra os objetos novos.
