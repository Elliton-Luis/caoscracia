# Task 62: explicação

A task 63 entra no mesmo commit e troca o dano desta: a batida tira 10 e o prensado tira 2. O empurrão e os alcances abaixo valem.

## O problema, antes e agora
O usuário pediu menos dano, mais alcance e mais empurrão. Só números mudaram.

## O código
- `src/chaos_laser.js`: `PUSH_SPEED` de 55 para 75 m/s. Um toque leva o rival a 74 m; antes eram 54.
- `src/chaos_laser_slam.js`: `TELEPORT_DISTANCE` passa de 20 para 28 m: a 75 m/s, uma rajada de pacotes atrasados movia o convidado mais de 20 m e apagava o voo.
- `src/chaos_laser_recoil.js`: alcance de 12 m, velocidade de 26 m/s e teto de 20 m. Um toque no chão sobe 15,5 m.
- `src/odd_weapons.js`: `damage` 8 e `maxRange` 250.

## Escolhas
"Alcance" vale para o raio e para o empurrão próprio. Os 200 m do raio já cobriam quase todo mapa, e a mudança que se sente é a de 8 para 12 m no empurrão próprio.

## Sobra algo solto? Abre brecha?
Não há estado novo nem mensagem de rede nova.

## Provas
Os testes `tests/chaos_laser*.test.js` usam o jogo real, no host e no convidado, com 150 ms de atraso em `tests/chaos_laser_lag.test.js`. A 75 m/s, o corpo não atravessou parede, teto, rampa nem borda, também com passo de 0,25 s.

## Sem prova
Partida real pela internet. O voo mais longo com a regra da luz vermelha não foi medido.
