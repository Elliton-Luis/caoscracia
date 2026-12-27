# Task 50: explicação

Os utilitários em voo ou no chão reagem a tiros, mísseis, explosões e vento. Dano alto estoura na hora, e dano baixo empurra.

## O problema, antes e agora
Antes, um tiro atravessava a granada. Só a explosão de outra granada e a Pistola Magnética mexiam com ela. Agora um disparo de 40 de dano ou mais faz o utilitário agir na hora. De 1 a 39, ele ganha velocidade na direção do tiro.

## O código
`src/grenade_shots.js` (novo) tem todas as regras:
```js
export function resolveReactions(reactions, ownerId, grenades, { push, detonate }) {
  const isHot = (reaction) => reaction.damage >= EXPLODE_DAMAGE;       // 40 ou mais estoura
  const pushes = [];
  for (const reaction of reactions.filter((r) => !isHot(r))) {
    reaction.grenade.shooterId = ownerId;                             // quem empurrou vira o dono
    pushes.push(computePushedState(reaction.grenade, reaction.gain)); // soma a velocidade, com teto de 26 m/s
  }
  if (pushes.length) push(pushes);                                    // aplica no host e manda a todos
  for (const { grenade } of reactions.filter(isHot)) {
    if (grenades.get(grenade.id) !== grenade) continue;               // a cadeia já a removeu: não age de novo
    grenade.shooterId = ownerId;                                      // quem estourou leva o dano e a eliminação
    detonate(grenade);                                                // efeito normal do utilitário, onde ele está
  }
}
```
```js
const side = /* do ponto acertado até o centro, sem a parte que segue o tiro */;
const aim = direction + side;            // acertar na borda esquerda manda para a direita
return liftPush(aim, damage * PUSH_PER_DAMAGE); // 0,35 m/s por ponto de dano, com pelo menos 20% para cima
```
`src/world.js`: cada utilitário tem uma esfera invisível de 0,28 m. `getGrenadeHitMeshes` só devolve as que têm 0,25 s de voo ou mais.
`src/weapon.js` e `src/network/protocol.js`: o acerto leva `hitGrenadeId`, ao lado do `hitRocketId` que já existia.
`src/game.js`: só o host decide. A mensagem `GRENADE_PUSH` leva posição e velocidade, e o host a ignora se vier de um convidado.

## Escolhas
- Os projéteis do mesmo disparo somam antes da decisão. Por isso a 12 estoura de perto e empurra com 1 bago só.
- O dano usado é o de base, sem queda por distância. A Sniper estoura a qualquer distância.
- As fórmulas de dano e de vento viraram funções que jogadores e utilitários usam. O dano nos jogadores não mudou.
- `_grenadeBlastImpulses` saiu, porque o empurrão novo cobre o caso e os dois somariam.
- O host aceita um acerto a até 3 m do utilitário, por causa do atraso da rede.

## Sobra algo solto? Abre brecha?
Uma granada removida por uma cadeia não age de novo. Posição ou velocidade que não é número finito é recusada, também no lançamento vindo de um convidado, que antes não era conferido.
Arma branca, a Gravitacional e explosões de evento não mexem com utilitários.

## Revisão
- No convidado, a Recursão estourada antes do pavio continuava a voar. A onda agora leva `grenadeId`, e o convidado remove a original.
- Um tiro forjado com dano 0 trocava o dono do utilitário. Agora ele é ignorado.
- O utilitário reagia antes do dano do míssil e podia levar a eliminação. Agora reage depois.
- O dano e o empurrão nos jogadores são iguais aos de antes, conferidos por script.

## Provas
Os testes `tests/grenade_shots*.test.js` usam o jogo real, no host e no convidado. No código antigo, falham 60 de 84. A suíte completa passou.

## Sem prova
Ninguém jogou uma partida real com isto. Não há teste de utilitário atingido durante o furacão.
