# Task 57: menos dano das armas

## Objetivo e porquê
Pedido do usuário (2026-12-28): "reduza um pouco o dano das armas, atualmente vc morre mt rapido, perdeu um pouco a graça". Várias armas matam em 0,3 a 0,6 s.

## Decisões
- Dano de arma contra outro jogador vale 75% do que valia. Um número só, `PLAYER_DAMAGE_SCALE = 0.75`, em `src/config.js`.
- A escala entra em `_hostProcessHit` (`src/game.js`), depois das recusas e antes de `modifyChaosDamage`. Os dados das armas (`damage`, habilidades, multiplicadores) não mudam.
- O resultado é arredondado, com mínimo de 1.

## Comportamentos
1. Todo dano com `weaponId` de uma arma de `WEAPONS`, de um jogador contra outro, vale 75%: tiro, chumbo, cabeça, míssil, lança-granadas, Morteiro, golpe, habilidade, sangramento, disco, Bumerangue, investida e Loteria.
2. Não mudam: utilitárias (`GRENADES` e objetos colocados), dano em si mesmo, Bala Traiçoeira, Boleto de Sangue, Chão de Lava, Caçador, chefes e Cristal.
3. A bala mortal da Roleta-Russa continua a matar com qualquer vida.
4. O dano contra objetos colocados, utilitárias, bots alvo que não são jogadores, Caçador e chefes não muda. O Escudo de Choque continua a perder o dano cheio.
5. As regras de dano (dano dobrado, encolhido 1,5×, guarda) multiplicam o dano já reduzido. Os bônus fixos, como os +17 da Pistola Carimbo, não mudam.
6. O aviso de dano, o placar e o roubo de vida usam o dano novo.
7. O texto `summary` de cada arma no menu mostra o dano novo contra jogador, incluindo costas e habilidades. "Alavanca (executa <= 45 HP)" não muda. Os textos de utilitárias não mudam.
8. Host e convidado levam o mesmo dano.

9. Três acertos de habilidade continuam a matar com vida cheia, sem a escala: cabeça da Sniper, cabeça da Railgun e o acerto especial da Faca (costas ou cabeça). O dado `keepsLethalHit: true` marca essas armas, e a exceção só vale para acerto especial (`isHead`) com dano de 100 ou mais antes da escala. O tiro no corpo delas vale 75%.
10. A explosão do Lançador de Recursão vale 75%. A utilitária Bomba de Recursão não muda. O fogo que a Sinalizadora deixa no chão não muda, porque é o fogo do Molotov.
11. Os bonecos e bots do Mapa de Teste são jogadores e levam o dano novo.

## Nunca
- Nunca aplicar a escala duas vezes no mesmo dano.
- Nunca mudar cadência, alcance, munição, recarga, empurrão ou efeito.

## Testes
- Arquivo novo `tests/player_damage_scale.test.js`: comportamentos 1 a 8, no jogo real. Um caso em tabela confere cada `summary` com número de dano.
- Testes antigos com vida ou dano literal contra jogador: atualizar para o valor novo, sem tirar casos.
