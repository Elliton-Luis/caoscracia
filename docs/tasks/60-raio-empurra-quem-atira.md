# Task 60: o Raio do Caos empurra quem atira

## Objetivo e porquê
O usuário (2026-12-28) disse: "a arma n me empurra se eu atirar no chão". Hoje o raio só empurra o rival. Atirar no chão tem de jogar quem atira para cima, como um salto de foguete.

## Comportamentos
1. Quando um pulso do jogador local acerta uma superfície do mapa (chão, parede, caixa, teto, rampa) a até 8 m do olho, ele recebe um empurrão na direção contrária à mira. O empurrão é maior perto e cai até zero em 8 m.
2. **Chão, reto para baixo:** um toque, parado em pé, sobe os pés de 6 a 10 m.
3. **Chão, a 45°:** um toque, sem teclas, leva a pelo menos 8 m na horizontal e tira do chão. Na parede, com a mira na horizontal a 1,5 m dela, um toque leva a pelo menos 5 m para trás.
4. **Segurar o gatilho** com a mira no chão mantém quem atira no ar, sem passar de 12 m acima da superfície atingida. As teclas de movimento funcionam durante todo o empurrão próprio.
5. Quem atira nunca leva dano do próprio empurrão, nem de batida nem de prensado. O voo próprio não apaga o voo que um rival causou.
6. Pulso que acerta jogador, chefe ou objeto colocado, ou que não acerta nada, não empurra quem atira. Um pulso que a cadência ou o estado do jogo não deixa sair também não empurra.
7. Vale igual para o host e para o convidado: cada máquina move o próprio corpo. Nenhuma mensagem de rede nova. O host não pode puxar de volta o convidado que subiu: ele renova a tolerância do convidado pelo caminho que já existe para o recuo (`_forgiveRecoil` e `party.shoved`), só com um pulso que o host aceitou.
8. O `summary` da arma diz que atirar no chão faz subir. O texto cabe no cartão atual.

## Nunca
- Nunca atravessar parede, rampa, teto, Muro ou borda, também com passo de 0,25 s.
- Nunca mudar o empurrão, a batida e o dano que o rival recebe (tasks 58 e 59).
- Nunca mudar outra arma.

## Onde
Módulo novo `src/chaos_laser_recoil.js`, com a chamada mínima no disparo local em `src/game.js`. Texto em `src/odd_weapons.js`.

## Testes
`tests/chaos_laser_recoil.test.js`, até 200 linhas, no jogo real, no host e no convidado, com o estande `tests/chaos_laser_range.js`. Ajuste só os testes antigos que fixam o texto do `summary`.
