# Task 65: explicação

## O problema, antes e agora
Quase toda arma nova só tirava vida. Estas quatro mudam a posição, o corpo ou os objetos da luta.

## O código
- `src/fight_effects.js`: o campo `fight` da arma escolhe a regra. `src/game.js` só chama estas funções.
- `src/fight_admit.js`: `canAffect` confere alcance, vista, Bolha, Escudo, aliado e proteção de respawn, no host.
- `src/frog_form.js`, `src/frog_body.js` e `src/shrink.js`: o sapo usa o tamanho do encolhido, e um não soma com o outro. O pulo sobe 2,5 vezes. Sem espaço para voltar, a pessoa continua sapo até caber. `handsBusy` em `src/stun.js` impede tiro, golpe e utilitária.
- `src/bungee.js`: o primeiro acerto marca, o segundo liga. Cada máquina puxa o próprio corpo: `(distância - 4) × 4` m/s, até 25. O host acha a superfície com raycast e não usa a normal que o convidado manda.
- `src/vacuum.js` e `src/vacuum_tank.js`: o host suga, guarda e cospe. O objeto sai do mundo quando entra no tanque, e volta com o prazo que faltava, no mínimo 0,6 s.
- `src/boxing_glove.js`: o soco arremessa a 32 m/s. O host acompanha o voo e confere a batida em alguém ou na parede.
- `src/reload_visual.js`: a peça que aparece na recarga de três delas; o Aspirador não recarrega.
- `src/rope_view.js`: a corda e a mola na tela. `src/pack_weapon_art_3.js`: os desenhos.

## Escolhas
- O objeto sugado já é de quem suga, para não explodir no caminho contra ele.
- A corda some se quem a atirou morre.
- O sopro alcança 8 m e empurra cerca de 6.

## Sobra algo solto? Abre brecha?
`clearFightWeapons` limpa tudo na troca de mapa. O convidado manda só a direção do Aspirador; o host confere arma permitida e um intervalo de 150 ms entre cuspes.

## Revisão
Uma normal forjada punha `NaN` na velocidade das vítimas da Corda, e um ponto forjado escolhia a direção do soco. Os dois foram corrigidos.

## Provas
`tests/fight_changers_*.test.js` usam o jogo real, no host e no convidado. As quatro foram vistas no navegador, em 1ª e 3ª pessoa.

## Sem prova
Partida real pela internet. Quem entra no meio não vê as cordas que já existem. Ninguém ouviu os sons.
