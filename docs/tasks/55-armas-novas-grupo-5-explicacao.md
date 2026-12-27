# Task 55: explicação

Quatro armas: Lança-Serras, Arpão, Gancho e Canhão Gauss.

## O problema, antes e agora
Nenhuma arma puxava um rival, atravessava parede ou cortava várias pessoas com o mesmo projétil. Agora há uma regra para cada caso, ligada por um dado da arma.

## O código
`src/saw_disc.js`: o disco é um projétil comum com `disc`. Ele guarda quem já cortou, e cada quique limpa essa lista. Por isso fere cada rival uma vez entre dois quiques.

`src/harpoon.js`: o puxão do Arpão e do Gancho. O host confere alcance, vista e proteção de respawn, e avisa a máquina da pessoa puxada, que move o próprio corpo. Parede, morte ou 0,8 s soltam.

`src/wall_pierce.js`: o Gauss atrás de uma parede.
- O host não acredita no ponto que o convidado manda. Ele só aceita o ponto se houver vista livre dele até o peito da vítima.
- Ele procura as paredes entre os dois. Passa uma só, de até 1,2 m entre as faces, com metade da carga ou mais, e o dano cai para 60%.
- Chão, teto, rampa e muro externo nunca passam.

`src/charge_shot.js`: o Gauss usa a carga do Arco. `src/charge_hum.js`: o zumbido sobe com a carga, vem de quem carrega e para com ela.
`src/rope_view.js`: a corda, em todas as telas. `src/pack_weapon_art_2.js`: os desenhos.

## Encontro com as utilitárias de colocar
`stepRockets` em `src/world.js` avisa dois casos: o quique num objeto e o corte do disco. O disco quica no Muro e tira 45 por quique, e corta Mina, C4 e Cama. O Gauss que atravessa o Muro tira dele o dano cheio, e o alvo leva 60%. Arpão e Gancho param no Muro.

## Escolhas
- Arpão e Gauss não perdem dano com a distância. O Arpão não tem bônus de cabeça.
- Arpão e Gancho não quicam na Sinuca de Bala, porque a corda atravessaria paredes.
- O disco some se o dono morre, sai ou troca de arma.

## Sobra algo solto? Abre brecha?
Corda, disco e zumbido somem com morte, troca de arma e troca de mapa. O host recusa puxar alguém longe ou atrás de parede.

## Revisão
Um Gauss forjado atravessava parede grossa com dano cheio, e um quique forjado servia de origem. Os dois foram corrigidos. A espessura agora conta entre as faces, e não ao longo do tiro.

## Provas
Os testes `tests/pack_weapons_5*.test.js` (174) usam o jogo real, no host e no convidado. A suíte completa passou na versão deste commit. As armas e os efeitos foram conferidos em fotos.

## Sem prova
Ninguém jogou uma partida real com elas. Nas outras telas, a corda do Gancho pode ficar até 1,7 s depois que a pessoa se solta.
