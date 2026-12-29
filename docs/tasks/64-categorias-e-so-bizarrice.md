# Task 64: categorias de armas e modo Só Bizarrice

## Objetivo e porquê
O usuário (2026-12-29) disse que "a galera só quer saber de dps e sniper e ak" e que quer "um pvp interessante". Ele pediu: "vamos add o só bizarrice", "vamos fazer uma separação das armas por categoria, ai podemos escolher se elas aparecem no menu dentro do jogo".

## Interface fixa
```js
// src/weapon_groups.js, sem DOM, rede nem Three.js
WEAPON_GROUPS // { id: { label, weapons: [...] } }, na ordem da tela
groupOf(weaponId)                 // id da categoria
normalizeWeaponGroups(list)       // lista válida de categorias ligadas
listHiddenWeapons(groups)         // Set com os ids que não aparecem
WEIRD_UTILITIES                   // utilitárias do modo Só Bizarrice
```
| id | nome | armas |
|---|---|---|
| `rifles` | Rifles e metralhadoras | Metralhadora, AK, M4 (as duas), P90, LMG, FAMAS, Minigun, Uzi |
| `snipers` | Precisão | Sniper, DMR, Rifle de Alavanca, Besta, Arco, Railgun, Gauss |
| `shotguns` | Escopetas | Escopeta, Escopeta Automática, Dois Canos, Shorty |
| `pistols` | Pistolas | Revólver, Desert Eagle, 9mm, Rajada 3x, Plasma, Facas Arremessáveis |
| `explosives` | Explosivas e fogo | Bazuca, RPG, MGL, Recursão, Morteiro Pesado, Pistola Morteiro, Sinalizadora, Lança-Chamas |
| `melee` | Brancas comuns | todas as brancas que não estão em Malucas |
| `weird` | Malucas | todo o resto, também o Raio do Caos e as armas da task 65: `frog_pistol`, `bungee_gun`, `vacuum_gun`, `boxing_glove`. Brancas: Bastão de Mola, Bumerangue, Escudo de Choque, Placa PARE, Guarda-Chuva, Frigideira, Desentupidor, Cortador de Pizza, Teclado |

Os espaços Grande, Pequena e Branca continuam. A categoria é outra divisão, por cima deles.

## Comportamentos: categorias
1. No passo "Modo" do menu, quem cria a sala liga e desliga cada categoria num cartão. Todas começam ligadas. A escolha fica salva no navegador.
2. Categoria desligada: as armas dela não aparecem no Hub de armas da partida, para ninguém, e ninguém pode usá-las. O host recusa a troca de um convidado para uma arma desligada.
3. A tela mostra, no lobby e no Hub, quais categorias valem na sala.
4. O Hub e a escolha de armas do menu agrupam as armas por categoria, com o nome dela como título, dentro de cada aba.
5. A 9mm e a Faca valem sempre: elas preenchem os espaços Pequena e Branca que ficam sem arma. Pelo menos uma categoria com arma Grande fica ligada; a tela não deixa desligar a última.
6. Quem chega com uma arma desligada recebe a primeira arma ligada do mesmo espaço. A escolha salva da pessoa não muda.
7. As regras e os sorteios que dão arma (arma imposta, arma aleatória, banimento) nunca sorteiam arma desligada. As vagas de banimento só mostram armas ligadas.
8. O Gun Game e o Só Bizarrice ignoram as categorias. O menu esconde os cartões nesses dois modos.
9. A escolha vale nas partidas seguintes da mesma sala. Quem entra no meio recebe as categorias antes de escolher arma. O Mapa de Teste mostra tudo.

## Comportamentos: Só Bizarrice
10. É um objetivo novo, `bizarre`, "Só Bizarrice", no menu e na votação da próxima partida. Existe com FPS, Democracia e Caos, individual e em times. Vence quem elimina mais, como no Mata-mata.
11. A cada vida, cada pessoa recebe sorteadas: uma Grande, uma Pequena e uma Branca de `weird`, e duas utilitárias diferentes de `WEIRD_UTILITIES`: Mina de Sapo, Cama Elástica, Boneco de Posto, Cola-Tudo, Bolha, Galinha-Bomba, Impulso, Gravitacional e, quando existir, `cow_drop`.
12. O host sorteia e avisa todos. A arma nova é sempre diferente da última no mesmo espaço. O Raio do Caos nunca é sorteado.
13. O Hub não abre nesse modo; a tela diz "Armas sorteadas a cada vida". A pessoa troca livre entre as três armas dela.
14. Regras que impõem arma, dão arma aleatória ou banem arma ficam fora do sorteio e da votação, como no Gun Game.
15. O modo tem ícone próprio no estilo dos outros. O cartão diz "Armas malucas sorteadas a cada vida".

## Nunca
- Nunca um espaço sem arma, nem jogador com arma invisível ou que não atira.
- Nunca um convidado escolhe arma desligada ou não sorteada para ele.
- Nunca o voto de banimento apaga as categorias, nem o contrário.
- Nunca lista malformada da rede ou do navegador derruba a partida: vale "todas ligadas".

## Onde
`src/weapon_groups.js`, `src/weapon_group_picker.js` (cartões do menu), `src/bizarre_mode.js`. Em `src/game.js`, `src/ui.js`, `src/objective_controller.js`, `src/match_objectives.js`, `index.html`, CSS e `menu-icons.svg`, só o necessário. Limites: 200 linhas por arquivo novo e 40 por função.

## Testes
`tests/weapon_groups.test.js`, `tests/weapon_groups_match.test.js` e `tests/bizarre_mode.test.js`, com o jogo real no host e no convidado.
