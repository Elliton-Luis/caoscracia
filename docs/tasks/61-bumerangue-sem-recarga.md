# Task 61: Bumerangue sem recarga

## Objetivo e porquê
O usuário (2026-12-28) pediu: "tire o cooldown do boomerangue". Hoje o arremesso espera 4 s. Muda a recarga da task 56; o resto dela continua.

## Comportamentos
1. `skill.cooldown` do `boomerang` é 0. Assim que ele chega à mão, a pessoa pode arremessar de novo.
2. Continua um Bumerangue no ar por pessoa. Com ele no ar, o botão direito não faz nada: sem gesto, som, mensagem de rede nem recarga.
3. Se ele some sem chegar à mão (3 s, Bolha), a pessoa pode arremessar logo depois.
4. **Convidado:** ele pega o Bumerangue um pouco antes de o host ver a volta acabar. O arremesso seguinte tem de valer no host e ferir na ida e na volta, também com 150 ms de atraso.
5. O host continua a decidir os acertos. Um convidado modificado que manda arremessos sem parar não tem mais de um Bumerangue no ar, não reinicia o voo no meio e não fere mais vezes do que com arremessos seguidos legítimos.
6. Objetos colocados levam dano uma vez por voo, sem dano extra pelo pedido de arremesso.
7. O indicador da habilidade mostra "pronta" com o Bumerangue na mão, sem `NaN` nem divisão por zero.

## Nunca
- Nunca mudar dano, alcance, velocidade do voo, golpe de perto ou outra arma.

## Onde
`src/odd_weapons.js`, `src/boomerang.js` e as guardas mínimas em `src/game.js`. Confira os outros usos de `skill.cooldown` (`src/ui.js`, `src/placed_items_damage.js`).

## Testes
`tests/boomerang_no_cooldown.test.js`, até 200 linhas, no jogo real, no host e no convidado, com o estande `tests/pack_weapons_6_range.js`. Ajuste os testes antigos que fixam 4 s.
