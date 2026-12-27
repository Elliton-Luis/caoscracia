# Task 56: explicação

Três armas: Pistola Encolhedora, Bumerangue e Escudo de Choque.

## O problema, antes e agora
Nenhuma arma mudava o tamanho de um rival, nenhuma branca voltava para a mão e nenhuma protegia quem a segura. Agora há uma regra para cada caso.

## O código
`src/shrink.js`: o tamanho do corpo. `bodyScaleOf(player)` devolve 0,5 para quem está encolhido e 1 para os outros. A altura, o raio, a câmera e a área de acerto usam esse número. Depois de 5 s, a pessoa só cresce se houver espaço. Se houver parede ou teto, ela espera.

`src/boomerang.js`: o Bumerangue vai até 22 m ou até uma parede, e volta para o dono, mesmo que ele ande. Fere cada rival uma vez na ida e uma na volta, só se estiver à vista.

`src/riot_shield.js`: o Escudo tem 200 de vida e cobre a frente de quem o segura.
- O host decide chumbo por chumbo e soma o dano no Escudo uma vez por tiro.
- O tiro que quebra o Escudo não fere. Ele volta depois de 8 s.
- O host só aceita como origem um quique que encosta numa superfície e tem caminho livre.

`src/riot_shield_model.js`: o modelo. Os desenhos estão em `src/pack_weapon_art.js`.

## Encontro com os grupos anteriores
O Muro e a Mina usam o tamanho do encolhido. O Bumerangue fere cada objeto colocado uma vez por arremesso. O Escudo para o disco do Lança-Serras, o Arpão e o Gauss.

## Escolhas
- O encolhido leva 1,5× de dano, menos de arma branca.
- O Escudo não para explosão, fogo, vento, chefe nem Caçador.
- A investida é um golpe, por isso o Escudo não a para.

## Sobra algo solto? Abre brecha?
Morte e troca de mapa limpam o tamanho, o Bumerangue e o Escudo. Ninguém conserta o Escudo nem encolhe alguém pela rede: o host decide os dois.
Um limite fica: com a regra de ricochete, um jogo modificado pode inventar um quique possível no chão atrás de alguém e furar o Escudo. Fechar isso exige conferir o ângulo, com risco de recusar tiros honestos.

## Revisão
Um quique forjado furava o Escudo de qualquer lugar. A escopeta com ricochete decidia o Escudo pelo primeiro chumbo. Quem encolhia num canto não voltava ao tamanho normal. Os três foram corrigidos e têm teste.

## Provas
Os testes `tests/pack_weapons_6*.test.js` usam o jogo real, no host e no convidado. A suíte completa passou na versão deste commit. As três armas foram conferidas em fotos.

## Sem prova
Ninguém jogou uma partida real com elas, nem com atraso de rede.
