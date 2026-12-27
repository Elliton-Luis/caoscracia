# Task 54: Boneco de Posto, Granada Cola-Tudo, Bolha e Galinha-Bomba

## Objetivo e porquê
Grupo 4 do pacote pedido em 2026-12-27. Usa os objetos da task 53 (`src/placed_items.js`, `MSG.PLACED_ADD`, `PLACED_HURT` e `PLACED_REMOVE`).

## Decisões
- Ids em `GRENADES` e `UTILITY_IDS`: `decoy`, `sticky_grenade`, `bubble`, `chicken_bomb`. As regras ficam em módulos próprios, com só a ligação em `game.js`.
- Host decide tudo. As regras gerais da task 53 valem (limite, limpeza, quem entra no meio, regras que proíbem utilitárias). A Cola-Tudo é uma granada comum, não um objeto fixo.

- `point` é o pé do Boneco e da Galinha, e o centro da Bolha no chão. A Cola-Tudo explode com `GRENADE_EXPLODE { grenadeType: 'sticky_grenade', point }`.
- Aviso da Cola-Tudo: `ui.setStickyCountdown(segundos)` na tela de quem a carrega, com `null` no fim. Cacarejo: `audio.playChickenCluck(...)`.
- A explosão da Galinha tem a queda da Granada. Como a Granada, fere o dono e não fere companheiros.

| id | nome | recarga | vida | dura | limite |
|---|---|---|---|---|---|
| `decoy` | Boneco de Posto | 30 s | 60 | 15 s | 1 |
| `sticky_grenade` | Cola-Tudo | 30 s | – | 2 s depois de grudar | – |
| `bubble` | Bolha | 40 s | – | 5 s | 1 |
| `chicken_bomb` | Galinha-Bomba | 35 s | 25 | 8 s | 1 |

## Comportamentos
1. **Boneco:** nasce em pé onde assenta, com a aparência e a arma do dono, e balança como boneco de posto. Não bloqueia passagem.
2. Rival que tira vida do Boneco com tiro, golpe ou projétil fica marcado por 5 s para o dono, com a marca da Pistola Carimbo. Dono e companheiros não o ferem. Sem vida, o Boneco murcha e some, sem explosão.
3. O Boneco não conta como jogador: não dá ponto, não aparece no placar e não é alvo do Caçador, dos bots, da Bomba, da bandeira ou da zona.
4. **Cola-Tudo:** gruda no primeiro jogador vivo ou superfície que toca. Não gruda no dono nem em companheiro. Presa a alguém, segue a pessoa. Explode 2 s depois de grudar: 90 de dano no centro, raio 4,5 m, com a queda da Granada. Sem grudar, explode 4 s depois do arremesso.
5. Quem está com a Cola-Tudo vê um aviso e uma contagem. Se morrer, ela fica no lugar. Quem está com ela pode correr até o dono, que também leva dano.
6. Tiros na Cola-Tudo presa a alguém ferem a pessoa, não a granada. Solta ou presa a uma superfície, ela reage como as outras utilitárias (task 50).
7. **Bolha:** cúpula de 3,5 m de raio, centrada onde assenta. Tiros, projéteis e utilitárias que cruzam a casca param nela, dos dois lados. Quem está dentro atira em quem está dentro. Pessoas e golpes passam. Explosão de um lado não fere quem está do outro.
8. **Galinha:** corre a 7 m/s até o rival vivo mais próximo, contorna paredes e troca de alvo se ele morrer. A até 1,3 m, explode: 75 de dano no centro, raio 3,5 m. No fim do tempo, explode onde está. Sem rival, anda em volta do ponto onde nasceu.
9. Galinha sem vida explode onde está, e a eliminação é de quem a matou. Ela cacareja, e o som fica mais rápido perto do alvo.
10. As telas do convidado mostram Boneco, granada presa, Bolha e Galinha no lugar certo.

## Nunca
- Nunca a Galinha atravessa parede, fica presa para sempre ou cai no vazio sem sumir.
- Nunca um tiro cruza a casca da Bolha, nem o do dono.
- Nunca um convidado escolhe em quem a Cola-Tudo gruda ou para onde a Galinha corre.
- Nunca sobra objeto, malha, som ou aviso depois que ela age ou o mapa muda.

## Testes
`tests/live_items*.test.js`, com o `Game` real no host e no convidado.

## Decisões da revisão
- Só tiro, golpe e projétil que toca o Boneco marcam quem atacou. Uma explosão perto dele não marca.
- A Cola-Tudo gruda na parede visível da borda da arena, e não no limite invisível acima dela.
- Ataques do Caçador e dos chefes passam pela Bolha.
- A Bolha para também o disco do Lança-Serras, o Arpão, o cabo do Gancho, o Canhão Gauss e o Bumerangue. A investida do Escudo é golpe.
- O que já voava quando a Bolha nasceu segue o caminho.
