# Task 56: Pistola Encolhedora, Bumerangue e Escudo de Choque

## Objetivo e porquê
Grupo 6, o último do pacote pedido em 2026-12-27. Como na task 51: cada arma é um dado, uma arte e um módulo de regra, sem `if` com o `id` em `src/game.js` ou `src/weapon.js`.

## Decisões
- Dados em `src/odd_weapons.js` (`sidearm(...)` e `melee(...)`), arte em `src/pack_weapon_art_3.js` (novo). Regras: `src/shrink.js`, `src/boomerang.js`, `src/riot_shield.js`.

| id | nome | slot | tipo | dados |
|---|---|---|---|---|
| `shrink_pistol` | Pistola Encolhedora | 70 | secundária | dano 10, alcance 60, pente 2, recarga 2,4 s, rpm 48, `hitEffect: 'shrink'`, `shrinkDuration: 5` |
| `boomerang` | Bumerangue | 71 | arma branca | golpe 34, alcance 2,3 m; habilidade: arremesso, 45 por acerto, vai a 22 m, recarga 4 s |
| `riot_shield` | Escudo de Choque | 72 | arma branca | golpe 30, alcance 2,2 m, velocidade 0,85×; habilidade: investida de 7 m em 0,35 s, 40 de dano e empurrão, recarga 6 s |

## Comportamentos
1. **Encolhedora:** o rival fica com 50% do tamanho por 5 s: corpo, área de acerto e altura dos olhos. Os tiros nele tiram 1,5× o dano. Outro acerto recomeça os 5 s, sem encolher mais.
2. Ao voltar ao tamanho normal sob um teto baixo, a pessoa continua pequena até ter espaço. Morrer, trocar de mapa ou começar partida volta ao tamanho normal.
3. O tamanho aparece igual em todas as telas, também para quem entra no meio. Combina com Cabeção de Balão e agachamento.
4. **Bumerangue, golpe:** golpe comum de arma branca. **Arremesso (botão direito):** vai até 22 m ou até a primeira parede e volta para a mão de quem o jogou, mesmo que a pessoa ande. Fere cada rival no máximo uma vez na ida e uma na volta, à vista.
5. Enquanto o Bumerangue está no ar, a pessoa não golpeia com ele, mas pode trocar de arma. Se ele não chega à mão em 3 s, some e a habilidade continua na recarga normal.
6. **Escudo:** com ele na mão, tiros e projéteis que chegam pela frente (cone de 120°) não ferem o corpo e soltam faíscas. Explosões, fogo, costas, lados e golpes ferem normalmente. A cabeça também está protegida pela frente.
7. O Escudo aguenta 200 de dano. Quebrado, não protege por 8 s e o HUD mostra isso. A vida dele volta cheia depois desses 8 s ou ao renascer. Trocar de arma não o conserta.
8. A investida para na primeira parede ou rival. Fere e empurra só o primeiro rival.
9. As três aparecem no menu, no Mapa de Teste e nas regras que sorteiam armas, com arte própria em 1ª e 3ª pessoa. O Escudo aparece grande na frente do corpo em 3ª pessoa, e em 1ª pessoa deixa ver o centro da tela.
10. Na regra Só na Faca valem como as outras armas brancas. Atordoamento, munição infinita e a bala mortal da Roleta funcionam: o Escudo para a bala mortal e quebra.
11. O tiro que quebra o Escudo não fere: o excesso de dano não passa. O 1,5× no encolhido não vale para arma branca. O Escudo para o Bumerangue, mas não a investida.
12. O host só usa um quique mandado por um convidado como origem do tiro depois de o conferir.

## Nunca
- Nunca um convidado decide que encolheu alguém, que o Escudo parou um tiro ou que o Bumerangue acertou.
- Nunca a pessoa encolhida passa por parede ou fica presa ao crescer.
- Nunca o mesmo rival leva mais de dois acertos por arremesso.
- Nunca sobra Bumerangue no ar, tamanho errado ou escudo invisível depois de morte ou troca de mapa.

## Testes
`tests/pack_weapons_6*.test.js`, com o `Game` real no host e no convidado.
