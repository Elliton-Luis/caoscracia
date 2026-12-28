# Task 58: explicação

Arma secreta: Raio do Caos.

## O problema, antes e agora
Não havia arma secreta nem raio contínuo. Quem digita `LASERCAOS` em "Entrar por código" libera a arma, e o navegador guarda isso.

## O código
- `src/secret_weapon.js`: a palavra secreta e o filtro que esconde a arma de quem não a tem.
- `src/chaos_laser.js`: as regras do host. Ele aceita até 10 pulsos por segundo, confere a vista, manda o empurrão e só fere quem está encostado em algo que não é o chão.
- `applyBeamPush` leva a vítima a 36 m/s na direção do raio. A máquina da vítima move o próprio corpo. O levante de 3 m/s só vale no chão, para quem está prensado não subir pela parede.
- `src/chaos_laser_view.js` e `src/laser_hum.js`: o feixe, reaproveitado a cada pulso, e o som.
- `src/physics.js`: passos curtos para quem o raio empurrou, para não atravessar parede.

## Escolhas
- A arma não entra em sorteio nem em votação de banimento, para não revelar o segredo.
- O Escudo de Choque, o Muro e a Bolha param o raio.
- A palavra está no JavaScript do site. Quem ler o código a encontra.

## Correções depois da primeira publicação
A arma saiu com dois defeitos conhecidos. Os dois foram corrigidos:
- **Rampa:** `seesVictim` agora testa também `doesSegmentCrossRamp`. O host recusa um empurrão através de rampa.
- **Borda e vazio:** `keepInsideArena`, em `src/physics.js`, prende quem o raio empurrou no limite do mapa, em qualquer altura. `findFallCredit` dá a eliminação ao último que empurrou, até 5 s antes da queda.
- **Direção forjada:** `beamDirection` traz o ponto do acerto para dentro do corpo da vítima. Um ponto inventado não muda o empurrão.
- **Pulsos juntos:** só o limite de 10 por segundo vale. Pulsos que o atraso da rede juntou não se perdem.

## Provas
Os testes `tests/chaos_laser*.test.js` usam o jogo real, no host e no convidado. As 44 falhas da primeira rodada eram do cenário de teste, e não da arma. A suíte completa passou na versão deste commit.

## Sem prova
Ninguém jogou uma partida real com ela, nem com atraso de rede. Com a mira para cima, o raio pode levar a vítima a mais de 50 m, e ela demora até 10 s para voltar ao chão.
