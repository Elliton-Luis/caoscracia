# Task 51: explicação

Cinco armas novas: FAMAS, Rifle de Alavanca, Arco Composto, Roleta-Russa e Taser.

## O problema, antes e agora
Todas as armas atiravam ao apertar, com dano e cadência fixos. Agora uma arma pode carregar, acelerar com acertos, sortear a bala ou travar o rival. Cada regra é um dado da arma, por isso tirar uma arma é apagar o dado e a arte dela.

## O código
`src/charge_shot.js` (Arco, e o Gauss depois):
```js
// O dano e o alcance vão do mínimo ao cheio, conforme a carga de 0 a 1.
damage: mix(config.charge.minDamage, config.damage, amount),

// O host não acredita na carga que o convidado manda: ela não passa do tempo desde o último tiro, com 25% de folga.
const allowed = Math.min(1, (elapsedMs * CHARGE_SLACK) / (config.charge.time * 1000));
return Math.min(clampCharge(claimed), allowed);   // valor que não é número vira 0
```
`Weapon._followCharge` (`src/weapon.js`): segurar começa a carga, e soltar chama `_spendShot()`, o mesmo gasto de munição das outras armas.

`src/hit_streak.js` (Alavanca): cada acerto num rival soma 1, até 3, e a cadência fica `1 + 0,15 × acertos`. Errar ou esperar 2,5 s zera.

`src/roulette.js` (Roleta): só o host tem o tambor.
```js
const CHAMBERS = ['lethal', 'treacherous', 'normal', 'normal', 'normal', 'normal'];
```
O host embaralha as seis e tira uma por tiro. A traiçoeira tira 50 de quem atirou e para ali. A mortal elimina quem ela acertar. O aviso vai só para quem atirou.

`src/stun.js` (Taser): 1 s sem andar, atirar, golpear ou arremessar. `admitStun` recusa outro choque durante os 2 s seguintes.

`src/bow_model.js`: o Arco na mão tem modelo próprio, porque o desenho comum virava uma escada que cobria a tela.
`src/pack_weapon_art.js`: os cinco desenhos. `src/game.js` só liga as regras.

## Escolhas
- O host aceita a Alavanca sempre até a cadência máxima, sem contar os acertos dele.
- Um tambor novo começa após 6 tiros, ou após 2,16 s sem atirar, que é a regra de recarga do host para toda arma.
- A bala traiçoeira ignora as regras do caos que mudam dano: sempre 50.
- A Frigideira anula a bala mortal, como anula qualquer tiro.

## Sobra algo solto? Abre brecha?
Sair da sala, morrer, trocar de mapa e começar partida limpam o tambor, a carga, a sequência e o choque.
O host passou a aceitar a lista de atravessados (`piercedPlayers`) só de armas que atravessam. Antes, um convidado podia forjá-la com qualquer arma.
Um convidado que trapaceia ainda pode carregar o Arco no primeiro tiro da partida sem esperar, e atirar a FAMAS sem pausa entre rajadas, como já podia com a Pistola Rajada.

## Provas
Os testes `tests/pack_weapons_1*.test.js` (153) usam o jogo real, no host e no convidado. A suíte completa passou na versão deste commit. As cinco armas e o HUD foram conferidos em fotos do jogo.

## Sem prova
Ninguém jogou uma partida real com elas. Não há teste para a Frigideira contra a bala mortal nem para o tempo exato do tambor novo.
