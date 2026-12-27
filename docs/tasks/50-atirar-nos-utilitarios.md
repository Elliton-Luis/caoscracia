# Task 50: atirar nos utilitários

## Objetivo e porquê
Pedido do usuário, 2026-12-27: "todas as ultilatiras devem interagir com armas, em que sentido, se eu atirar numa granada, dependendo do dano ela deve ir mais longe se afastar, ir para o lado, a de vento é inegavel que deveria fazer isso, agora se o dano for demais, um missel, uma 12, uma sniper, ela explode na hora, n só granada mas todas".

## Decisões
- "Utilitário" é todo item de `GRENADES` em voo ou parado no chão antes de agir: Granada, Flash, Recursão, Molotov, Fumaça, Impulso, Cura, Gravitacional e as granadas dos lançadores (MGL e Recursão).
- O dano do tiro é a soma dos projéteis do mesmo disparo que acertaram o mesmo utilitário, com o `damage` base de cada um, sem queda por distância. **40 ou mais: explode na hora. De 1 a 39: empurra.** Com isso explodem: Sniper (41), DMR, Revólver, Deagle, Railgun, Besta, e a 12 com 2 bagos ou mais. Empurram: AK-47, M4, SMG, P90, Minigun, Uzi, 9mm.
- O host decide tudo. Quem acertou por último passa a ser o dono do utilitário, e o dano e a eliminação contam para ele, como já acontece com o míssil estourado no ar.
- Arma branca não interage nesta task.

## Comportamentos
### Tiro direto
1. O tiro acerta o utilitário por uma esfera de 0,28 m de raio, invisível, que segue o objeto. O tiro para nele e solta faíscas. Parede na frente protege o utilitário.
2. Tiro de 40 ou mais: o utilitário age na hora, onde está, com o efeito normal dele: a Granada explode, o Flash cega, a Fumaça abre, a Cura cura, o Impulso arremessa, a Gravitacional puxa, a Recursão começa as 3 ondas. A Molotov no ar espalha fogo no chão abaixo dela.
3. Tiro de 1 a 39: o utilitário ganha velocidade de `0,35 × dano` m/s (AK-47: 11,9; SMG: 3,85). A direção é a do tiro, desviada para o lado oposto ao ponto acertado: tiro na borda esquerda manda para a direita. Há sempre um pouco de impulso para cima (pelo menos 20% da velocidade ganha).
4. Tiros seguidos somam. A velocidade total fica no máximo em 26 m/s.
5. O pavio não muda com o empurrão. A Molotov empurrada continua a quebrar no primeiro contato.
6. Nos primeiros 0,25 s de voo, o tiro atravessa o utilitário, para ninguém estourar na própria mão o que acabou de jogar.

### Projéteis, explosões e vento
7. Míssil, granada-foguete, faca, plasma e outros projéteis com dano que tocam o utilitário acertam nele, com o dano do projétil e a mesma regra dos 40. Projétil com área explode ali também.
8. Explosão com dano (bazuca, RPG, morteiros, Granada, MGL, Recursão) alcança os outros utilitários do raio que estão à vista dela. O dano cai com a distância como cai nos jogadores: 40 ou mais explode, menos empurra para longe do centro. Isso permite reação em cadeia, e cada utilitário age uma vez só.
9. O Lançador de Vento e a granada de Impulso empurram os utilitários do raio para longe do centro, com a mesma força que empurram jogadores, sem estourar.
10. O Lançador de Gravidade puxa os utilitários do raio para o centro, sem estourar.
11. Armas sem dano e sem vento ou puxão (cola, teleporte, café, laser de invisibilidade) não mexem com utilitário.

### Rede
12. O tiro do convidado leva o id do utilitário acertado. O host confere que o utilitário existe e que o ponto do acerto fica a até 3 m dele, e recusa o resto.
13. O empurrão vai do host para todos com posição e velocidade novas, e todas as telas mostram o mesmo caminho. O host ignora essa mensagem se vier de um convidado.

## Nunca
- Nunca um utilitário explode ou age duas vezes.
- Nunca um convidado estoura ou empurra um utilitário sem o host aceitar o tiro (munição, cadência e vida incluídas).
- Nunca um valor de posição ou velocidade que não é número finito entra no jogo.
- Nunca o dano, a cadência ou o efeito normal das armas nos jogadores muda.

## Reaproveitar
`_grenadeBlastImpulses` (já empurra outras granadas quando uma explode; leia antes de mudar e não some dois empurrões), `hitRocketId` (`src/weapon.js`, `src/network/protocol.js`, `_hostResolveShotDamage`), `redirectProjectile` (`src/world.js`), `_hostDetonateGrenade`, `_computeWindImpulses` (a fórmula de força), `hasLineOfSight`.

## Onde
`src/grenade_shots.js` (novo): as regras e as contas, sem depender de `Game`. `src/world.js`: a esfera invisível. `src/weapon.js`, `src/network/protocol.js` e `src/game.js`: só a ligação. `README.md`: uma frase.

## Testes
`tests/grenade_shots.test.js` (novo), com o `Game` real, no host e no convidado.
