# Task 68: explicação

## O problema, antes e agora
Só havia um Bumerangue, arremessado um de cada vez. O Lança-Bumerangues solta 6 em 0,67 s, em curva para os dois lados, e depois recarrega.

## O código
- `src/odd_weapons.js`: a ficha da arma. O `damage: 16` vira 12 com a escala de dano.
- `src/boomerang_gun.js`: `resolveBoomerangShot` roda no host e transforma o tiro em um voo, com o lado alternado por pessoa. `launchBoomerang` cria o mesmo voo em todas as máquinas. `curvePoint` calcula a curva, que volta à linha da mira no ponto mirado. `stepFlight` anda, começa a volta na parede ou no chão e, no host, confere os acertos.
- `src/boomerang.js`: exporta a malha, a volta e o acerto, que as duas armas usam.
- `src/gun_game.js`: a arma vem antes da faca.

## Escolhas
- O bumerangue pego de volta não devolve munição: a pessoa precisa recarregar.
- Até 6 no ar por pessoa, ou 12 com munição infinita.

## Sobra algo solto? Abre brecha?
Morte e troca de mapa apagam os voos. O host decide munição, ritmo, direção e dano.

## Provas
`tests/boomerang_gun*.test.js` usam o jogo real, no host e no convidado. No navegador, os seis acertos da ida tiraram 72 de vida a 10 m.

## Sem prova
Partida real pela internet. Ninguém ouviu o som.
