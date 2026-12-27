# Task 52: explicação

A Loteria é uma arma primária em arco-íris. Cada tiro sorteia um de 15 efeitos: tiro, míssil, vento, cola, utilitária ou confete.

## O problema, antes e agora
Cada arma tinha um efeito só. A Loteria reaproveita os efeitos das armas e das utilitárias que já existem, com os números delas. Se a Bazuca mudar, o míssil da Loteria muda junto.

## O código
`src/lottery_shot.js`: a tabela e o sorteio.
```js
let ticket = Math.random() * total;                                  // número entre 0 e a soma dos pesos (106)
return LOTTERY_EFFECTS.find((effect) => (ticket -= effect.weight) < 0) // desconta cada peso até passar de zero
```
Um peso maior ocupa um pedaço maior do total, por isso sai mais vezes.

`src/lottery_effects.js`: o convidado manda a mira. O host confere, sorteia, cria o efeito e avisa todos com uma mensagem única. Para bala, sniper e chumbo, o convidado manda os acertos dos três, sem saber qual sai, e o host usa só os do sorteado.
```js
// Números da arma de origem, crédito da Loteria.
{ ...WEAPONS[effect.source], id: LOTTERY_ID, name: LOTTERY_NAME }
```
Projéteis e granadas dela levam o id `lottery:...`. `creditDamage` lê esse prefixo para o aviso de eliminação dizer "Loteria".

`src/grenade_launch.js`: o cálculo do arremesso saiu de `game.js`, porque agora dois lugares usam o mesmo.
`src/game.js`: `_spawnWeaponRocket`, `_listShotTargetMeshes` e `_drawShotImpacts` são trechos que já existiam, agora com nome, para a Loteria usar.

## Escolhas
- As balas usam o espalhamento de mira da arma de origem. Sem isso, o tiro de sniper sairia torto.
- Se a origem que o convidado manda estiver longe ou atrás de uma parede, o host atira da posição que ele conhece.

## Sobra algo solto? Abre brecha?
O convidado não escolhe nem prevê o efeito. O host recusa projétil de fora com o prefixo `lottery:`, e recusa míssil ou granada criados direto com a Loteria na mão.

## Revisão
O host calculava os tiros do convidado sozinho, mas o corpo do próprio host não tem malha na tela dele. Por isso bala, sniper e chumbo de um convidado nunca feriam o host. Agora o convidado calcula os acertos, como em toda arma.
`_admitShotPellets` (`src/game.js`) confere a lista de acertos para todas as armas: bagos a mais saem, e uma lista malformada não vale nenhum acerto.

## Provas
Os testes `tests/lottery_gun*.test.js` (33) usam o jogo real, no host e no convidado. A suíte completa passou na versão deste commit. A arma, os efeitos e o confete foram conferidos em fotos.

## Sem prova
Ninguém jogou uma partida real com ela. Banir a Bazuca ou a Sniper não tira o efeito delas da Loteria.
