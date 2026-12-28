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

## Defeitos conhecidos neste commit
O usuário pediu o push antes do fim dos testes.
1. O host não conta as rampas na linha de visão: um jogo modificado pode empurrar alguém atrás de uma rampa.
2. O raio mantido em quem está no ar pode jogar a pessoa por cima da borda do mapa. A morte no vazio não conta para quem atirou.
3. Parte dos testes novos falha, e ainda não se sabe quais falhas são do teste. Os testes ficam fora deste commit até isso.

## Provas
O build passou. No navegador, só com o host e bonecos, o feixe, o empurrão, o dano em quem está prensado e o código foram conferidos em fotos.
