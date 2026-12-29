# Task 73: bumerangues que voltam quicando e portais mais rápidos

## Objetivo e porquê
Pedido do usuário, 2026-12-29: "a arma de bumerangue recarrega sozinho quando eles voltam e os portais viram portais assim que batem no chão e duram até faltar 1s para poder usar outro, o boomerangue nao deve atravessar paredes, ele deve recochetear até conseguir voltar, ele é atraído de volta, mas ele tem que ir kikando, como o mjolnir".

## Parte A: bumerangues (`boomerang_gun` e `boomerang`)
1. Nenhum bumerangue atravessa parede, chão, teto, rampa ou objeto sólido, nem na ida nem na volta.
2. Na ida, ao bater, ele quica na superfície e começa a volta.
3. Na volta, ele é atraído para a mão de quem atirou, onde a pessoa estiver. Ao bater, reflete, perde no máximo 15% da velocidade e continua a ser atraído. A velocidade fica entre 18 e 30 m/s.
4. Ele não fica preso. Se bater 3 vezes sem chegar 1 m mais perto, procura um caminho: sobe, contorna ou usa um ponto de passagem livre, sempre sem atravessar nada.
5. Depois de 6 s no ar sem conseguir voltar, ele some onde está, com um brilho, e conta como devolvido. É a única exceção.
6. Cada quicada solta faísca e um som curto, com limite de um som a cada 80 ms por pessoa.
7. O dano continua: uma vez por pessoa na ida e uma na volta, com linha livre. Quicar não dá acerto extra.
8. A Bolha, o Escudo, a morte de quem atirou e a troca de mapa seguem as regras atuais. O que a Bolha para conta como devolvido.
9. O host decide o voo, os acertos e o fim. As outras telas mostram o mesmo caminho: a cada quicada o host manda ponto e direção, e a diferença entre as telas não passa de 0,5 m por mais de 0,2 s.

### Munição do Lança-Bumerangues
10. Cada bumerangue que volta à mão, ou que conta como devolvido, põe 1 no pente na hora, até 6. A arma nunca passa de 6 entre pente e ar.
11. Não há mais recarga: sem animação de recarga, nem automática nem pela tecla R. Com o pente vazio, o gatilho espera o primeiro voltar. O HUD mostra o número a subir.
12. Vale com a arma guardada: quem troca de arma encontra os que voltaram no pente. No renascimento, o pente volta cheio.
13. O host confere a munição do convidado com a mesma conta. Um convidado adulterado não atira com os 6 no ar. Munição infinita continua com até 12 no ar.
14. O `summary` diz que os bumerangues quicam e voltam para o pente.
15. O Bumerangue de arremesso (`boomerang`) continua sem espera: assim que volta, dá para arremessar de novo.

## Parte B: portais
16. A porta nasce no primeiro contato da peça com qualquer superfície, sem rolar nem esperar. Se bateu numa parede ou caixa, a porta nasce no chão logo abaixo do ponto de contato. No convidado, a espera visível é só a da rede.
17. Se a porta não cabe ali, vale a regra atual. A frente da porta nunca fica virada para uma parede a menos de 1 m; nesse caso, ela vira para o lado livre.
18. As duas portas ligadas duram até faltar 1 s para a pessoa poder usar o Portal de novo. Com a recarga de 35 s contada do segundo arremesso, são cerca de 34 s. O tempo sai da recarga, e não de um número solto. Com munição infinita, ficam 34 s ou até a pessoa criar portas novas.
19. A espera pela segunda porta continua em 15 s. O `summary` diz o tempo novo.

## Onde
Parte A: `src/boomerang_gun.js`, `src/boomerang.js`, um arquivo novo para o voo com quicadas (`src/bounce_flight.js`), `src/weapon.js` e `_hostAmmo` em `src/game.js`. Parte B: `src/portal.js`, `src/placed_items*.js`, `src/world.js`. Limites: 200 linhas por arquivo novo e 40 por função.

## Testes
Parte A: `tests/boomerang_bounce*.test.js`; atualize `boomerang_gun*`, `boomerang_no_cooldown` e `pack_weapons_6_boomerang`. Parte B: `tests/util70_portal*.test.js`. Use o jogo real no host e no convidado.

## Conferir no navegador
Atirar de trás de uma parede, dentro do labirinto e num canto fechado, e medir quantos voltam e em quanto tempo. Portal jogado no chão, na parede e em cima de caixa.
