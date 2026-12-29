# Task 62: Raio do Caos com menos dano, mais alcance e mais empurrão

## Objetivo e porquê
O usuário (2026-12-28) pediu: "reduza o dano do laser, aumente um pouco o seu alcance mas aumente a sua potencia de empurrar". Só números mudam. As regras das tasks 58, 59 e 60 continuam.

## Comportamentos
O dano abaixo é o que o jogador perde, já com a escala de 75%.

| Item | Hoje | Novo |
|---|---|---|
| Prensado, por pulso | 18 | 12 (`pinnedDamage` 16) |
| Batida, 3 m a 20 m de voo | 30 a 60 | 18 a 39 (24 a 52 antes da escala) |
| Objeto colocado, chefe e Escudo, por pulso | 12 | 8 |
| Alcance do raio | 200 m | 250 m |
| Velocidade do rival empurrado | 55 m/s | 75 m/s |
| Alcance do empurrão próprio | 8 m | 12 m |
| Velocidade do empurrão próprio, a distância zero | 20 m/s | 26 m/s |
| Teto do empurrão próprio, acima do ponto atingido | 12 m | 20 m |

1. Um toque na horizontal leva um rival parado em campo aberto a pelo menos 65 m, no host e no convidado. O pico do voo fica em até 3 m.
2. Um toque reto para o chão sobe quem atira de 12 a 18 m. Com o gatilho preso, nunca passa de 20 m.
3. A altura máxima do rival empurrado continua em 45 m.
4. O `summary` mostra os números novos.

## Nunca
- Nunca atravessar parede, rampa, teto, Muro ou borda a 75 m/s, também com passo de 0,25 s.
- Nunca tratar o voo mais rápido como teleporte: a batida do convidado com 150 ms de atraso continua a ferir. Confira os limites `TELEPORT_DISTANCE` de `src/laser_flight.js` e `src/chaos_laser_slam.js`, e a tolerância de posição do host.
- Nunca mudar outra arma nem o Bumerangue (task 61, pronta e sem commit).

## Testes
Ajustar os números nos testes `tests/chaos_laser*` e nos outros que os fixam. Nenhuma verificação perde força. Acrescentar o caso do convidado a 75 m/s com 150 ms de atraso, se não existir.
