# Task 63: Raio do Caos como o raio do Ciclope

## Objetivo e porquê
O usuário (2026-12-29) disse: "eu não quero que o raio seja uma arma de matar, ela deve ser uma arma muito dinamica, tipo os raios do ciclope". Ele escolheu: ricochete, empurrar tudo, rajada larga, e "pouco dano, mas pode matar".
O empurrão e os alcances da task 62 ficam. O dano da task 62 muda aqui. As regras de voo, borda, batida, crédito de queda e empurrão próprio (tasks 58 a 60) continuam.

## Comportamentos
**Dano (o que o jogador perde, já com a escala de 75%)**
1. Batida: 10, igual para qualquer voo de 3 m ou mais. Prensado: 2 por pulso. O raio pode matar quem já está quase sem vida. Objeto colocado, chefe e Escudo: 8 por pulso, como na task 62.

**Ricochete**
2. O raio quica em superfície do mapa até 3 vezes, com o ângulo de reflexão, dentro do alcance total de 250 m. Quem é atingido depois da quicada é empurrado na direção do último trecho.
3. O feixe aparece com todos os trechos, na tela de quem atira e nas outras, com um brilho em cada quicada.
4. O host confere cada quicada de um convidado: ponto encostado numa superfície, trechos sem parede no meio, ângulo coerente e comprimento total no alcance. Quicada forjada não empurra nem fere. A Bolha e o Escudo param o raio também depois da quicada.
5. O empurrão próprio usa a primeira superfície atingida, também quando o raio quica nela e segue. Quem atira nunca é atingido pelo próprio ricochete.

**Empurra tudo**
6. O raio e a rajada não explodem granada, foguete nem utilitária: jogam na direção do raio, a 35 m/s ou mais. Um foguete segue reto na direção nova.
7. O que o raio desvia passa a ser de quem desviou: pode ferir quem jogou, e a eliminação conta para quem desviou. O prazo de explosão não reinicia.
8. Utilitária viva ou solta, com corpo que anda ou cai, também é empurrada. Objeto preso ao chão ou à parede não se move e leva o dano de objeto.

**Rajada larga (botão direito)**
9. O botão direito não aproxima a mira com esta arma: solta uma rajada na frente de quem atira, num cone de 14 m e 35° para cada lado. Espera de 1,5 s, mostrada na tela pelo indicador de habilidade que já existe. Funciona no toque pelo botão de mirar.
10. Cada rival à vista no cone é empurrado na direção de quem atira para ele, a 75 m/s de perto até 45 m/s em 14 m, com um levante para sair do chão. Só a batida fere. Granadas, foguetes e utilitárias no cone também são empurrados.
11. A rajada também empurra quem atira, na direção contrária à mira, se há superfície a até 12 m: 1,3 vez a força do raio, com o mesmo teto de 20 m.
12. O host escolhe os alvos com as posições que tem e confere a espera de 1,5 s. A mensagem do convidado só traz a direção da mira.
13. A rajada tem um cone de luz curto e um som próprio em todas as telas.

**Texto**
14. O `summary` diz o que a arma faz: empurra, quica, desvia, e rajada no botão direito. Cabe no cartão.

## Nunca
- Nunca empurrar através de parede, aliado, morto ou quem tem proteção de respawn. Nunca agir com a partida encerrada ou com `cannotAttack`.
- Nunca mais de uma batida ferida por voo, também com raio e rajada juntos.
- Nunca mudar outra arma, nem a regra de outras armas contra granada e foguete.
- Nunca objeto gráfico novo a cada quadro ou pulso: reaproveitar.
- Nunca dado malformado da rede derruba o host.

## Onde
`src/chaos_laser_bounce.js` (quicadas e conferência no host), `src/chaos_laser_deflect.js` (desvio), `src/chaos_laser_blast.js` (rajada), `src/chaos_laser_view.js` (desenho). Em `src/game.js`, só as chamadas. Arquivo novo em até 200 linhas, função em até 40. Reaproveite `performHitscan` e `bouncePoints`, `src/grenade_shots.js`, `hasLineOfSight` e `applyBeamPush`.

## Testes
`tests/chaos_laser_bounce.test.js`, `tests/chaos_laser_deflect.test.js` e `tests/chaos_laser_blast.test.js`, até 200 linhas cada, no jogo real, no host e no convidado. Ajustar os números de dano nos testes antigos do raio.
