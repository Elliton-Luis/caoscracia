# Task 66: explicação

## O problema, antes e agora
O usuário queria uma utilitária engraçada que mudasse o terreno. Agora uma vaca cai de paraquedas no ponto do marcador e vira proteção por 20 s.

## O código
- `src/config.js`: a utilitária `cow_drop`, com 35 s de recarga, entra em `UTILITY_IDS`.
- `src/placed_item_shapes.js`: `cow_fall` é a queda de 2,5 s, sem vida e sem corpo sólido. `cow_drop` é a vaca pousada: 250 de vida, 20 s, uma por pessoa.
- `src/cow_drop.js`:
  - `findSurface` acha o topo mais alto que o corpo da vaca toca. Sobre um buraco sem apoio, devolve `null`.
  - `findLanding` usa o ponto do marcador. Se ele tapa um respawn, a bandeira, um local do golpe ou o dispositivo caído ou armado, tenta 2, 3,5 e 5 m ao lado.
  - `landCow` quebra o Muro ou a vaca que estiver embaixo, tira 60 de vida de quem estiver embaixo, cria a vaca sólida e empurra as pessoas para o lado.
  - `mooOnShot` faz a vaca mugir em todas as máquinas, no máximo a cada 0,8 s.
- `src/placed_items.js`, `placed_items_host.js` e `placed_items_damage.js`: chamam essas funções nos momentos de criar, vencer o prazo e levar tiro.
- `src/cow_model.js`, `live_item_view.js` e `placed_items_view.js`: a vaca, o paraquedas e o círculo. `src/audio.js`: o mugido.

## Escolhas
- Se não há ponto livre, a vaca não vem e a recarga é gasta.
- O aliado embaixo é empurrado, mas não perde vida.
- O dano é 60, então a vaca sozinha não mata quem está com a vida cheia.

## Sobra algo solto? Abre brecha?
A troca de mapa apaga a vaca, o paraquedas e o círculo. O host escolhe o ponto, o pouso e o dano.

## Revisão
Um teste mostrou que a vaca podia cobrir o dispositivo armado e impedir o desarme. `protectedPoints` passou a olhar `armedAt`.

## Provas
`tests/cow_drop*.test.js` usam o jogo real, no host e no convidado. A queda, o pouso em cima de teto e a subida na vaca foram vistos no navegador.

## Sem prova
Partida real pela internet. Ninguém ouviu o mugido. O ícone no menu não foi visto na tela.
