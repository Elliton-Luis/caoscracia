# Task 65: Pistola Sapo, Corda Elástica, Aspirador e Luva de Boxe

## Objetivo e porquê
O usuário (2026-12-29) quer armas que mudam a luta, e não mais dano. Como nas tasks 51 a 56, cada arma é um dado na lista, uma arte própria e um módulo de regra, sem `if` com o `id` em `src/game.js` ou `src/weapon.js`. O host decide tudo o que afeta outra pessoa.

## Armas
| id | nome | slot | tipo | dados |
|---|---|---|---|---|
| `frog_pistol` | Pistola Sapo | 74 | secundária | sem dano, alcance 40 m, pente 2, recarga 3 s |
| `bungee_gun` | Corda Elástica | 75 | primária | sem dano, alcance 35 m, pente 2, recarga 3 s |
| `vacuum_gun` | Aspirador | 76 | primária | sem munição nem recarga |
| `boxing_glove` | Luva de Boxe de Mola | 77 | secundária | dano 10 antes da escala, alcance 6 m, pente 1, recarga 1,2 s |

O Raio do Caos continua a ser a última arma da lista.

## Comportamentos
**Pistola Sapo**
1. O acerto transforma o rival em sapo por 4 s, em todas as telas: corpo de sapo visível, metade do tamanho, e o alvo do tiro acompanha o tamanho.
2. O sapo não atira, não golpeia e não usa utilitária. Ele pula 2,5 vezes mais alto e anda na velocidade normal. A tela dele mostra que é sapo e quanto falta.
3. Depois de voltar, a pessoa fica 3 s sem poder virar sapo. Ela volta sem ficar presa em teto ou parede. Bandeira e dispositivo que ela carrega seguem a regra do atordoamento.

**Corda Elástica**
4. O primeiro acerto marca um rival por 5 s. O segundo acerto, em outro rival ou numa superfície do mapa, liga os dois pontos por 6 s com uma corda visível em todas as telas. Se o primeiro acerto é numa superfície, o segundo tem de ser num rival.
5. Até 4 m a corda é frouxa. Acima disso puxa como elástico, mais forte com a distância, sem passar de 25 m/s. Entre dois rivais, os dois são puxados. Uma pessoa tem no máximo uma corda.
6. A corda some com morte, 6 s, parede no meio por mais de 1 s, saída ou troca de mapa.

**Aspirador**
7. Segurar o gatilho suga, num cone de 10 m e 25° para cada lado, à vista: granadas, foguetes, utilitárias vivas ou soltas. O que chega a 1 m entra no tanque, até 5 objetos. Rivais no cone são puxados devagar, até 7 m/s, sem dano.
8. O botão direito cospe o último objeto na mira a 30 m/s, com o prazo de explosão que faltava, nunca menos de 0,6 s. Ele passa a ser de quem cuspiu. Com o tanque vazio, cospe um sopro que empurra rivais a até 8 m, com espera de 1,5 s. O botão direito não aproxima a mira.
9. A tela mostra quantos objetos há no tanque. Se a pessoa morre, os objetos caem ali com o prazo que faltava. Se ela troca de arma, eles continuam guardados.

**Luva de Boxe**
10. O punho sai numa mola, vai até 6 m e volta. O rival atingido voa a 32 m/s na direção do soco, com levante para sair do chão.
11. Se quem voa bate em outra pessoa em até 1,5 s, os dois caem: atordoados por 0,8 s e com 10 de dano cada um, antes da escala. Se bate numa parede, fica atordoado por 0,5 s, sem dano extra. Uma batida por voo. Companheiro de quem bateu não é ferido.

**Todas**
12. Aparecem no menu, no Mapa de Teste e nas regras que sorteiam armas, com arte própria em 1ª e 3ª pessoa e som próprio com o que `src/audio.js` já oferece. Loteria e Gun Game não mudam.
13. Escudo de Choque de frente para os quatro efeitos. A Bolha para os quatro. Aliado e quem tem proteção de respawn não são afetados.

## Nunca
- Nunca puxão, soco ou volta do sapo deixa alguém dentro de parede ou fora do mapa.
- Nunca um convidado afeta alguém que o host não vê ao alcance e à vista.
- Nunca sobra corpo de sapo, corda, punho, objeto guardado ou som depois de morte, saída ou troca de mapa.
- Nunca dois Aspiradores ficam com o mesmo objeto.

## Onde
Dados em `src/odd_weapons.js`, arte em `src/pack_weapon_art_3.js`, regras em `src/frog_form.js`, `src/bungee.js`, `src/vacuum.js` e `src/boxing_glove.js`. Reaproveite `src/stun.js`, `src/shrink.js`, `src/rope_view.js`, `src/laser_flight.js` e o desvio de `src/chaos_laser_deflect.js`. Limites: 200 linhas por arquivo novo e 40 por função.

## Testes
`tests/fight_changers_*.test.js`, um arquivo por arma, com o jogo real no host e no convidado.
