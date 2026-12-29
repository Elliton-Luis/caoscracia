# Task 63: explicação

## O problema, antes e agora
O raio matava em meio segundo quem estava prensado. O usuário quer uma arma dinâmica, como o raio do Ciclope. Agora ele tira pouca vida, quica, desvia o que voa e tem uma rajada larga no botão direito.

## O código
- `src/chaos_laser_slam.js`: `SLAM_DAMAGE = 13`, que vira 10 com a escala de 75%. `src/odd_weapons.js`: `pinnedDamage: 3` vira 2.
- `src/chaos_laser_bounce.js`: `ricochetBounces: 3` liga a quicada que `performHitscan` já fazia. No host, `traceBounces` refaz cada trecho com raycast nas próprias malhas. Ele confere o ponto (0,25 m), o ângulo (0,06 rad) e o comprimento total. O pulso forjado sai da lista. O pulso aceito ganha `beamFrom`, o início do último trecho.
- `src/chaos_laser.js`: a direção do empurrão, a linha de visão e o Escudo contam a partir de `beamFrom`.
- `src/chaos_laser_deflect.js`: `deflect` manda a velocidade nova (35 m/s ou mais) e o dono novo para todas as máquinas. O pavio e a idade não mudam. Faca e disco de serra ficam fora.
- `src/chaos_laser_blast.js`: `tryLaserBlast` aplica o coice e o desenho na hora. `hostLaserBlast` escolhe os alvos no cone e confere a espera de 1,5 s, com 0,1 s de folga para a rede.
- `src/chaos_laser_recoil.js`: `findFirstSurface` usa a primeira quicada, para o tiro no chão continuar a empurrar quem atira.
- `src/chaos_laser_view.js`: um par de malhas por trecho e um brilho por quicada, reaproveitados. O cone da rajada é uma malha por jogador.
- `src/laser_hum.js`: `playBlast`, o som da rajada. `src/ui.js`: `updateSkillHud` mostra a espera.
- `src/game.js`: só as chamadas. O raio não passa mais pelo código que explode foguetes e granadas.

## Escolhas
- O usuário escolheu "pouco dano, mas pode matar".
- O Muro Instantâneo faz o raio quicar, mas não empurra quem atira.
- Chefes e Caçador não são alvo da rajada.

## Sobra algo solto? Abre brecha?
O convidado manda só a direção da rajada. O host recusa direção inválida, espera não cumprida e quem está atordoado. Se o host recusar a rajada, o coice do convidado fica. A troca de mapa remove os feixes e os cones.

## Provas
Os testes `tests/chaos_laser*.test.js` usam o jogo real, no host e no convidado, com quicadas e rajadas forjadas. No navegador, no host: o feixe quicado aparece, e a rajada empurra a 70 m/s de perto e a 45 m/s em 14 m.

## Sem prova
Partida real pela internet. Perto de uma quina, o host pode recusar uma quicada honesta de um convidado. Ninguém ouviu o som da rajada. O contrato fala de toque na tela, mas o jogo não tem controle de toque.
