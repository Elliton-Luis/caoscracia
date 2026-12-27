# Task 53: explicação

Quatro utilitárias que ficam no mapa: Mina de Sapo, C4, Muro Instantâneo e Cama Elástica.

## O problema, antes e agora
Toda utilitária era arremessada e sumia ao agir. Agora estas quatro voam pelo mesmo caminho, assentam e viram um objeto com vida, dono e prazo.

## O código
`src/placed_items.js`: a lista de objetos. O host cria e remove, e cada mudança sai numa mensagem.
```js
settle(grenade, point) {                    // a utilitária tocou o piso (ou a parede, na C4)
  if (itemType !== 'instant_wall') this.create(item);
  else if (isSpotFree(...)) this.create(item);
  else this.pending.push({ item, wait: WALL_WAIT_SECONDS });  // alguém no lugar: o Muro espera até 2 s
}
```
`create` tira o objeto mais antigo da pessoa quando ela passa do limite. `remove` tira também o que estava apoiado no Muro, para nada ficar no ar.

`src/placed_items_host.js`: o passo do host. A Mina arma em 1 s, procura um rival a 2,2 m e à vista, pula e explode 0,35 s depois.

`src/placed_items_damage.js`: tiros, golpes, projéteis e explosões tiram vida. Quando a vida acaba:
```js
placed.remove(item.id, !blast);   // sai da lista antes de explodir: uma cadeia não a faz agir de novo
if (blast) explodeItem(placed, item, attackerId ?? item.ownerId, ...);  // só Mina e C4 explodem
```

`src/placed_items_bodies.js`: ninguém fica dentro do Muro. A pessoa sai pelo lado em que está, pelo outro ou por cima. Se nenhum lugar servir, o Muro some.
`src/placed_items_detonator.js`: com a C4 no mapa, a mesma tecla detona.
`src/placed_items_view.js`: um modelo por objeto, em uma chamada de desenho.
`src/game.js` e `src/world.js` ligam as regras às partes do jogo. O Muro entra nos colisores do mapa, por isso para jogadores, tiros, projéteis e o Caçador.

## Escolhas
- O Muro gira de 90 em 90 graus, porque as colisões do jogo não aceitam parede na diagonal.
- Mina e C4 ferem através de parede, como a Granada.
- O dono e os aliados também podem destruir os objetos.
- O limite do mapa com 40 objetos é de 240 chamadas de desenho e 28.000 triângulos. O mapa mais pesado sozinho já usa quase 200 e 20.000.

## Sobra algo solto? Abre brecha?
Troca de mapa, fim de partida e saída do dono removem tudo, com malha e colisor. A morte do dono remove a C4.
O host confere a recarga das quatro e recusa arremesso com o id de outra pessoa. Um convidado só detona a própria C4.

## Revisão
Estilingue e Sinalizadora feriam o objeto em dobro. A cabeça de alguém podia entrar no teto num corredor. A C4 no Muro ficava no ar. Um convidado podia reservar o id de outra pessoa. Os quatro foram corrigidos e têm teste.

## Provas
Os testes `tests/placed_items*.test.js` (120) usam o jogo real, no host e no convidado. A suíte completa passou na versão deste commit. Os quatro objetos foram conferidos em fotos.

## Sem prova
Ninguém jogou uma partida real com elas. Os bots do Mapa de Teste contra o Muro e o som não têm teste.
