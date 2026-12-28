# Task 59: Raio do Caos mais forte

## Objetivo e porquê
O usuário (2026-12-28) disse "o raio tá péssimo" e marcou "empurra pouco" e "quase não dá dano". Medida: um pulso leva um rival parado a só 4,6 m, porque o freio do ar age logo depois. Dois pulsos: 6,9 m. O dano só existe em quem já está encostado, 9 por pulso.

## Decisões
Mudam o comportamento 5 e o 6 da task 58. O resto da task 58 continua.

## Comportamentos
1. **Voo:** cada pulso leva o rival a 55 m/s na direção do raio. Por 0,9 s depois do último pulso, o freio do ar e as teclas da vítima não mudam a velocidade horizontal dela. A gravidade continua. Depois disso, o controle normal volta.
2. **Distância:** com um único pulso na horizontal, um rival parado em campo aberto e plano vai a pelo menos 25 m, parado ou com a tecla contra o raio. Com cinco pulsos, a pelo menos 45 m. O levante do chão sobe para vencer o atrito, sem passar de 3 m de altura com a mira na horizontal.
3. O voo acaba antes do prazo quando a vítima bate em algo que não é o chão, morre, renasce, é teleportada ou o mapa troca. Tocar o chão durante o voo não a freia até o fim do prazo.
4. **Batida:** quem bate em parede, borda, caixa, teto, lateral de rampa ou Muro até 1,5 s depois de um pulso, e voou pelo menos 3 m desde o pulso, leva dano de batida: 40 com 3 m, até 80 com 20 m ou mais, antes da escala da task 57 (30 a 60 depois). Uma batida por voo. Um pulso novo com a pessoa livre começa outro voo.
5. **Prensado:** cada pulso em quem está encostado tira 24 antes da escala (18 depois), no lugar de 12.
6. O host decide a batida com as posições que tem, sem confiar em mensagem da vítima. A eliminação por batida conta para quem atirou, com o nome da arma.
7. O Escudo de frente ainda para o empurrão e o dano, e perde 12 por pulso. Objetos colocados e chefes continuam com 12 por pulso.
8. Quem só está no chão ou no ar, sem bater em nada, não leva dano.
9. O `summary` da arma mostra os números novos.
10. A batida mostra faíscas e um som de impacto em todas as telas, sem objeto gráfico novo por batida além do que o jogo já reaproveita.

## Nunca
- Nunca atravessar parede, rampa, Muro ou borda a 55 m/s, também com passo de 0,25 s.
- Nunca subir sem limite: com a mira para cima, no máximo 45 m de altura.
- Nunca mudar o movimento de quem o raio não empurrou.
- Nunca dano de batida duas vezes no mesmo voo, nem em aliado ou em quem tem proteção de respawn.

## Testes
- `tests/chaos_laser_slam.test.js` e `tests/chaos_laser_flight.test.js`, até 200 linhas cada, no jogo real, no host e no convidado. Ajustar os testes da task 58 que fixam 34 m/s, 9 por pulso e o freio do ar.
