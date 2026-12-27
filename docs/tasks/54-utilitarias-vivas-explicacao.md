# Task 54: explicação

Quatro utilitárias que agem sozinhas: Boneco de Posto, Granada Cola-Tudo, Bolha e Galinha-Bomba.

## O problema, antes e agora
As utilitárias de colocar ficavam paradas à espera de alguém. Agora uma engana, uma gruda, uma protege e uma persegue. Elas usam a mesma lista de objetos da task 53.

## O código
`src/bubble_shell.js`: a casca da Bolha. O tiro para onde cruza a casca, nos dois sentidos. A granada quica, e o míssil explode nela. O que já voava quando a Bolha nasceu segue o caminho.

`src/sticky.js`: a Cola-Tudo. O host escolhe onde ela gruda, em pessoa ou superfície, e avisa a todos. Ela explode 2 s depois. Se o Muro em que grudou sumir, ela cai.

`src/chicken.js`: a Galinha. Usa a mesma busca de rota do Caçador. Com várias no mapa, só uma busca avança por passo, em rodízio.

`src/decoy.js`: o Boneco. Quem o acerta com tiro, golpe ou projétil fica marcado na tela do dono por 5 s.

`src/live_item_view.js`: os modelos. O Boneco é um corpo só de desenho, fora da lista de jogadores.
`src/hunter_search.js`: a montagem do mapa de rotas agora pausa em mais um ponto, para não travar um passo.

## Encontro com os grupos anteriores
A Bolha para também o disco do Lança-Serras, o Arpão, o cabo do Gancho, o Gauss e o Bumerangue. No host, o corte na casca vem antes das regras do Gauss e do Arpão. O Bumerangue que encontra a casca na volta reaparece na mão.

## Escolhas
- Ataques do Caçador e dos chefes passam pela Bolha.
- Uma explosão perto do Boneco não marca ninguém.
- Quem entra no meio da partida não vê uma Cola-Tudo já grudada.

## Sobra algo solto? Abre brecha?
Troca de mapa, fim de partida e saída do dono removem tudo. O host ignora de um convidado a posição da Galinha e o lugar em que a Cola-Tudo gruda.
Um limite fica: nas armas comuns de bala, o host não confere se um jogo modificado mentiu sobre a casca. Só Gauss e Arpão têm essa conferência.

## Revisão
Uma Bolha que nascia no caminho puxava de volta uma granada em voo. Um míssil podia explodir dentro da Bolha ao tocar um objeto junto da casca. Oito Galinhas travavam um passo no labirinto. Os três foram corrigidos.

## Provas
Os testes `tests/live_items*.test.js` usam o jogo real, no host e no convidado. A suíte completa passou na versão deste commit. As quatro foram conferidas em fotos.

## Sem prova
Ninguém jogou uma partida real com elas.
Com 8 Galinhas no labirinto e o PC cheio, o pior passo caiu de 110–574 ms para 44–83 ms. Ainda passa dos 16 ms, e um engasgo curto pode aparecer nesse caso.
