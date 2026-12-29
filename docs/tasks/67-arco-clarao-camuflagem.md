# Task 67: arco de raspão, clarão que cega e camuflagem completa

## Objetivo e porquê
Pedido do usuário, 2026-12-29: "faça o arco composto ter o mesmo efeito de proximidade do crossbow, garanta que a arma de flash deixa a pessoa cega e a arma ótica deixa o player 100% invisivel, incluindo armas e tudo mais".

## Comportamentos
### Arco Composto (`compound_bow`)
1. O arco acerta de raspão com a regra de `src/near_miss.js` e o mesmo `nearMissRadius: 0.5` da Besta. O `summary` diz "acerta de raspão".
2. O dano do raspão é o do corpo, com a carga do tiro. O raspão nunca vale além do alcance que a carga dá. O host aceita o acerto do convidado.
3. Esta task troca a regra "Nunca outra arma ganha acerto de raspão" da task 27: agora valem a Besta e o Arco, e nenhuma outra.

### Flecha guiada do Arco (pedido de 2026-12-29)
Pedido do usuário: "o arco composto ao atirar a flecha se estiver perto o suficiente ela é guia para a pessoa mais proxima de onde ela iria acertar, tipo um aim assist". Vale mais que os itens 1 e 3 onde houver diferença.
- A. No Arco, a distância é 1,2 m do corpo (`nearMissRadius: 1.2`). A Besta continua com 0,5 m e com a regra dela.
- B. Com mais de um rival ao alcance, a flecha vai para quem tem o corpo mais perto do caminho da flecha, e não para quem está mais perto de quem atira. Empate: o mais perto do ponto onde a flecha pararia.
- C. A flecha que ia parar no chão ou na parede a até 1,2 m de um rival também é guiada. A parede continua a proteger: sem linha de visão livre até o corpo, não há guia.
- D. A flecha guiada acerta o corpo, nunca a cabeça. Quem mira certo na cabeça continua a acertar a cabeça.
- E. Na tela, a flecha guiada segue a mira no começo e curva até o corpo. Todas as máquinas veem a curva. O dano continua na hora do tiro.
- F. Aliado, morto, camuflado e protegido: a flecha não guia para aliado, morto nem camuflado, para não entregar quem está invisível. O tiro certeiro no camuflado continua a acertar. Quem tem proteção de respawn segue a regra atual do raspão.
- G. O `summary` do Arco diz "flecha guiada" no lugar de "acerta de raspão".

### Pistola Clarão (`flash_pistol`)
4. Causa do defeito: `_applyOddWeaponEffect` põe `_flashBlind` em 1, e ele começa a cair no quadro seguinte.
5. Quem leva o tiro fica com a tela toda branca (opacidade 1) por 3 s (`blindDuration`). Depois a visão volta em até 1 s.
6. Vale no host e no convidado, em qualquer direção do olhar. Outro acerto recomeça os 3 s e não soma tempo.
7. O branco cobre o mundo, a arma na mão, os nomes e os marcadores. Morte, renascimento e troca de partida limpam a tela.
8. A granada de clarão continua igual. Quem não foi atingido não fica cego. Bolha, Escudo, aliado e proteção de respawn continuam a valer.

### Camuflagem Óptica (`cloak_device`)
9. Durante os 10 s, os outros não veem nada da pessoa: corpo, cabelo, roupa, arma na mão, sombra, lanterna, brilho, nome, marcador, poeira, escudo de respawn, bandeira ou dispositivo que ela carrega, objeto grudado nela, marca, efeitos presos ao corpo.
10. O efeito não pisca: nenhum quadro mostra o corpo, inclusive quando a pessoa pula, agacha, corre, leva tiro ou muda de tamanho.
11. O aviso de fumaça da ativação não aparece para os outros. Quem se camufla continua a ver o próprio aviso.
12. A pessoa camuflada não vê a própria arma nem as próprias mãos. O tempo no HUD continua.
13. O aliado continua a ver só o marcador de time.
14. Trocar de arma, morrer ou acabar o tempo devolve tudo o que estava visível antes, sem sobra.
15. Os tiros continuam a acertar quem está camuflado. O som dos passos não muda.
16. A bandeira solta no chão volta a aparecer. Só some enquanto a pessoa camuflada a carrega.

## Onde
`src/base_weapons.js`, `src/odd_weapons.js`, `src/game.js`, `src/player.js` e os módulos que desenham algo preso ao jogador. Procure cada um: `flag*`, `coup*`, `rope_view.js`, `shield*`, `placed_items_view.js`, `player_shadows.js`, `lanterns.js`, `team_markers.js`. Se vários precisarem da mesma pergunta, use uma função só.

## Nunca
- Nunca mude `src/cow_drop.js`, `src/cow_model.js`, `src/config.js`, `src/placed_items*.js` além do que a camuflagem exigir: a task 66 usa esses arquivos.
- Nunca o clarão usa `Math.random` nem muda a granada.

## Como conferir
Teste da regra no host e no convidado. No navegador: tela de quem levou o clarão em 0,1 s, 2,9 s e 4,1 s; pessoa camuflada vista de fora parada, correndo e com a bandeira; arma da própria pessoa.
