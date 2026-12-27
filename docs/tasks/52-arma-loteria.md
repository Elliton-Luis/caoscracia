# Task 52: Loteria, a arma de efeito aleatório

## Objetivo e porquê
Pedido do usuário, 2026-12-27: "adicione uma arma random, ela vai ter o efeito de alguma utilizaria ou arma, seja tiro, missel, molotov, flash, ela é uma arma media de carregamento e sem dano garantido, faça ela toda colorida".

## Decisões
- `lottery_gun`, nome `Loteria`, slot 65, primária, em `src/base_weapons.js`: pente 4, recarga 2 s, rpm 70, semiautomática. `summary`: `Cada tiro sai um efeito: bala, míssil, molotov, flash... · 4`.
- Regras em `src/lottery_shot.js` (novo): tabela de efeitos com pesos, e sorteio. `src/game.js` só liga.
- O host sorteia. O convidado manda origem, direção e, em `shots`, os acertos já calculados dos três efeitos de tiro direto (`bullet`, `sniper_shot`, `buckshot`), sem saber qual sai. É a mesma confiança das outras armas, e o tiro acerta o que o convidado via. O host usa só os acertos do efeito sorteado. O host valida vida, arma, munição e cadência, sorteia e cria o efeito pelos caminhos que já existem, com o convidado como dono.
- Cada efeito usa os dados da arma ou da utilitária original, sem cópia de números.

| Efeito | Peso | Origem |
|---|---|---|
| Bala | 14 | `ak47` |
| Tiro de sniper | 6 | `sniper` |
| Chumbo de 12 | 10 | `shotgun` |
| Míssil | 8 | `bazooka` |
| Vento | 8 | `wind_launcher` |
| Cola | 7 | `glue_launcher` |
| Granada, Molotov, Flash, Fumaça, Impulso, Cura, Gravitacional | 6 cada | `GRENADES` |
| Recursão | 3 | `GRENADES` |
| Confete (nada) | 8 | só efeito visual e som |

## Comportamentos
1. Cada tiro gasta 1 munição e produz exatamente um efeito da tabela, na direção da mira.
2. Quem atira vê o nome do efeito na tela por 1 s. Os outros veem só o efeito.
3. O clarão da arma sai na hora do clique, também no convidado. O efeito aparece quando o host responde.
4. O dano e a eliminação contam para quem atirou, com a Loteria como arma.
5. As utilitárias sorteadas não gastam a recarga das utilitárias do jogador, e reagem a tiros como as outras.
6. A Loteria aparece no menu, no Mapa de Teste e nas regras que sorteiam armas. O Gun Game não muda.
7. **Visual:** arte 64×36 toda colorida em 1ª e 3ª pessoa, em faixas de arco-íris (vermelho, laranja, amarelo, verde, azul, roxo), com um tambor de sorteio. Cada tiro solta confete colorido do cano.
8. Munição infinita e Acumular Regras funcionam. Com Balas Explosivas, só os efeitos de tiro direto mudam.

## Nunca
- Nunca um convidado escolhe ou prevê o efeito.
- Nunca um clique produz dois efeitos ou nenhum.
- Nunca um efeito nasce a mais de 3 m do convidado: se a origem estiver longe ou atrás de uma parede, o host usa a posição que ele conhece. Número não finito recusa o tiro.
- Nunca bala, sniper ou chumbo de um convidado deixam de acertar o host.

## Testes
`tests/lottery_gun*.test.js`, com o `Game` real no host e no convidado: cada efeito forçado por `Math.random`, a proporção dos pesos, o dono do dano e os "Nunca".
