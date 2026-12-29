# Task 64: explicação

## O problema, antes e agora
Todas as armas apareciam misturadas, e a sala não escolhia o que valia. Agora há sete categorias, que quem cria a sala liga e desliga, e o modo Só Bizarrice, que sorteia armas malucas a cada vida.

## O código
- `src/weapon_groups.js`: a tabela das categorias. O que não está numa lista é "Malucas". `listHiddenWeapons` devolve as armas desligadas, menos a 9mm e a Faca. `normalizeWeaponGroups` transforma lista estranha em "todas ligadas".
- `src/weapon_group_picker.js`: os cartões do menu. O último com arma Grande não desliga.
- `src/game.js`: `_isWeaponOff` junta o banimento (`_bannedWeapons`) e as categorias (`_hiddenWeapons`), guardados em separado. `_allowsChaosWeapon` e `_replaceBannedWeapon` usam essa função, no host e no convidado. As mensagens de sala, entrada e começo de partida levam `weaponGroups`.
- `src/rule_vote.js`: arma desligada não entra na imposição nem no banimento.
- `src/bizarre_mode.js`: `drawBizarreKit` sorteia três armas de "Malucas" e duas utilitárias. `BizarreRound` guarda o sorteio no host. `equipBizarreKit` troca as armas e guarda a escolha da pessoa em `ownLoadout`.
- `src/objective_controller.js`: `renewKit` sorteia no renascimento. `allowsWeapon` e `allowsUtility` recusam o que não foi sorteado.
- `src/teams.js` e `src/team_controller.js`: o modo vale em times, com pontos por eliminação.

## Escolhas
- A Camuflagem Óptica e o Gancho entram no sorteio, embora não firam. A arma branca sorteada sempre fere.
- Só quem cria a sala escolhe as categorias, e a escolha vale até a sala fechar.

## Sobra algo solto? Abre brecha?
A partida seguinte em outro modo devolve as armas e as utilitárias da pessoa. O host recusa arma desligada ou não sorteada.

## Provas
`tests/weapon_groups*.test.js` e `tests/bizarre_mode.test.js` usam o jogo real, no host e no convidado. O menu, o Hub e duas vidas do modo foram vistos no navegador.

## Sem prova
Partida real pela internet. A votação da próxima partida e o modo em times não foram vistos na tela.
