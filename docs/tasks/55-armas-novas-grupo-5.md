# Task 55: Lança-Serras, Arpão, Gancho e Canhão Gauss

## Objetivo e porquê
Grupo 5 do pacote pedido em 2026-12-27. Como na task 51, cada arma é um dado na lista, uma arte e um módulo de regra, sem `if` com o `id` em `src/game.js` ou `src/weapon.js`.

## Decisões
- Primárias em `src/base_weapons.js`, a secundária em `src/odd_weapons.js`, arte em `src/pack_weapon_art_2.js` (novo). Regras: `src/saw_disc.js`, `src/harpoon.js`, `src/wall_pierce.js`. O Gancho reaproveita o puxão da habilidade `grapple` do Desentupidor. O Gauss reaproveita `src/charge_shot.js`.
- O host decide dano, puxão e parede atravessada.

| id | nome | slot | tipo | dados |
|---|---|---|---|---|
| `saw_launcher` | Lança-Serras | 66 | primária | dano 45, disco a 32 m/s sem gravidade, 4 quiques, vida 3 s, rpm 70, pente 5, recarga 2,4 s |
| `harpoon` | Arpão | 67 | primária | dano 35, alcance 28, pente 1, recarga 2,2 s |
| `grapple_gun` | Gancho | 68 | secundária | sem dano, alcance 35, puxão a 26 m/s, pente 2, recarga 3 s |
| `gauss` | Canhão Gauss | 69 | primária | `charge: { time: 1.4, minDamage: 30, minRange: 140 }`, dano 115, alcance 140, HS 1,3×, pente 3, recarga 3 s, rpm 60 |

## Comportamentos
1. **Lança-Serras:** o disco atravessa jogadores e quica em paredes, chão e teto. Fere cada rival no máximo uma vez entre dois quiques. Não fere o dono nem companheiros. Some no 5º impacto ou depois de 3 s.
2. O disco fere utilitárias e pode ser destruído por tiro, como os outros projéteis.
3. **Arpão:** o tiro que acerta um rival à vista fere e o puxa até 2 m de quem atirou, em até 0,8 s. Parede, morte de um dos dois ou 0,8 s soltam. Uma corda liga os dois durante o puxão, em todas as telas.
4. O puxão não atravessa parede nem deixa o rival dentro dela. Rival com proteção de respawn não leva dano nem puxão. Errar só mostra a corda ir e voltar.
5. **Gancho:** acertar uma superfície puxa quem atirou até ela. Pular solta e mantém a velocidade. Solta ao chegar, bater ou morrer. Não puxa pessoas. Errar gasta a carga.
6. **Gauss:** segurar carrega e soltar atira, com as regras de carga do Arco. Com metade da carga ou mais, o tiro atravessa uma parede de até 1,2 m de espessura e fere quem está atrás com 60% do dano. Atravessa uma parede só, e no máximo uma pessoa por tiro.
7. Durante a carga, todos perto ouvem um zumbido que sobe, vindo de quem carrega. Ele para se a carga acaba ou é cancelada.
8. As quatro aparecem no menu, no Mapa de Teste e nas regras que sorteiam armas, com arte própria em 1ª e 3ª pessoa. Loteria e Gun Game não mudam.
9. Munição infinita, atordoamento, Balas Explosivas e Sinuca de Bala funcionam com as quatro.

## Nunca
- Nunca um convidado puxa alguém que o host não vê ao alcance e à vista.
- Nunca alguém fica preso em parede por Arpão ou Gancho.
- Nunca o Gauss atravessa o chão do mapa, o muro externo ou mais de uma parede.
- Nunca sobra corda, disco ou zumbido depois de morte, troca de arma ou troca de mapa.

## Testes
`tests/pack_weapons_5*.test.js`, com o `Game` real no host e no convidado.
