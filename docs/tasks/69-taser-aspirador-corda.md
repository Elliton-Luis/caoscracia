# Task 69: Taser mortal, Aspirador mais forte e corda mais longa

## Objetivo e porquê
Pedidos do usuário, 2026-12-29: "aumente o poder de sucção do aspirador em 50%", "aumente o dano do taser, ele tem que ser hitkill, afinal é mt ruim" e "aumente a duração da corda para 5s".

## Comportamentos
### Taser
1. Um acerto do Taser mata, com qualquer vida, tamanho ou bônus de vida. Use `lethalDamage`, como a Roleta Russa. A eliminação conta para quem atirou.
2. Alcance de 9 m, 1 carga e recarga de 3 s não mudam. Não há acerto além de 9 m.
3. Escudo de Choque, Bolha, proteção de respawn, aliado e Segunda Chance valem como valem hoje. Quem sobrevive por uma dessas regras segue a regra atual do atordoamento.
4. O dano contra objetos colocados, foguetes e granadas não muda.
5. O host decide. O convidado não consegue matar além do alcance nem mais rápido que a recarga.
6. O `summary` diz que mata com um tiro, o alcance curto e a carga única.

### Aspirador
7. A velocidade com que ele puxa sobe 50%: objetos de 14 para 21 m/s e rivais de 7 para 10,5 m/s. Alcance, cone, tanque, cuspe e sopro não mudam.
8. O objeto a 21 m/s ainda entra no tanque: nunca passa direto por quem suga.

### Corda Elástica
9. A corda ligada dura 5 s inteiros. Hoje o limite é 6 s, mas uma parede no meio por mais de 1 s a corta antes, e o usuário a sentiu curta. A parede no meio não corta mais a corda: retire `BLOCKED_MS` e o que só serve a ele. A corda acaba antes só com a morte de quem atirou ou de quem está preso, com a saída, com a troca de mapa ou com uma corda nova na mesma pessoa. O prazo da marca e a força não mudam. Com parede no meio, o puxão nunca atravessa nem prende ninguém nela. O `summary` diz 5 s.

## Onde
`src/odd_weapons.js`, `src/game.js` (`lethalDamage` no acerto), `src/vacuum.js`, `src/bungee.js`.

## Testes
Atualize os antigos que fixam os valores: `pack_weapons_1_arsenal`, `pack_weapons_1_taser*`, `player_damage_scale_rules`, `fight_changers_bungee*`, `fight_changers_vacuum*`.
