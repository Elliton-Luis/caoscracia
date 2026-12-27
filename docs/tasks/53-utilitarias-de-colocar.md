# Task 53: Mina de Sapo, C4, Muro Instantâneo e Cama Elástica

## Objetivo e porquê
Grupo 3 do pacote pedido em 2026-12-27. Hoje toda utilitária é de arremessar e some ao agir. Estas quatro ficam no mapa.

## Decisões
- Cada uma é arremessada pelo caminho de hoje (`GRENADES`, `UTILITY_IDS`, teclas Q e Z) e vira um objeto fixo quando assenta.
- `src/placed_items.js` (novo): estado e regras no host. `src/placed_items_view.js` (novo): modelos. `src/game.js` e `src/world.js` só ligam.
- O host cria, fere e remove. Mensagens: `MSG.PLACED_ADD` `{ id, itemType, ownerId, point, yaw }`, `MSG.PLACED_HURT` `{ id, health }` (só quando o Muro passa a rachado) e `MSG.PLACED_REMOVE` `{ id }`.
- HUD da C4: `ui.setDetonatorReady(boolean)`. O Muro entra em `world.getColliders()`, num array novo a cada mudança, porque o Caçador só refaz a rota quando o array muda.
- Cada objeto tem malhas próprias, com geometria e material no cache que já existe.
- As explosões da Mina e da C4 seguem a Granada, que hoje fere através de parede. O Muro só barra o que já confere linha de visão.
- Os 2,2 m da Mina contam do centro dela até o centro do corpo, no plano, com no máximo 1,5 m de diferença de altura. Quem entra no meio recebe os objetos que existem.

| id | nome | recarga | vida | dura | limite por pessoa |
|---|---|---|---|---|---|
| `frog_mine` | Mina de Sapo | 30 s | 20 | 60 s | 2 |
| `c4` | C4 | 35 s | 30 | 45 s | 1 |
| `instant_wall` | Muro Instantâneo | 30 s | 300 | 12 s | 1 |
| `trampoline` | Cama Elástica | 25 s | 60 | 15 s | 1 |

## Comportamentos
1. Passar do limite remove o objeto mais antigo daquela pessoa, sem efeito.
2. **Mina:** assenta no chão e arma em 1 s. Um rival vivo a até 2,2 m e à vista a faz pular 1 m e explodir 0,35 s depois: 85 de dano no centro, raio 4 m, com a queda da Granada. O dono e os companheiros de time não a disparam.
3. **C4:** gruda na primeira superfície que toca (chão, parede ou teto). A mesma tecla, 0,5 s ou mais depois do arremesso, a explode: 110 de dano no centro, raio 5 m. Enquanto ela existe, o HUD mostra que a tecla detona.
4. **Muro:** 3,6 m de largura, 2,4 m de altura e 0,35 m de espessura, de frente para quem arremessou. Para jogadores, tiros, projéteis e visão das explosões. Só aparece quando ninguém ocupa o lugar. Se o lugar não ficar livre em 2 s, ele some.
5. **Cama:** quem cai ou pisa nela sobe com 15 m/s, rival ou não. Mantém a velocidade horizontal.
6. Tiros, golpes, projéteis e explosões tiram vida dos quatro. Mina e C4 destruídas explodem na hora, e a eliminação é de quem as destruiu. Muro e Cama somem com estilhaços. Um projétil que quica (Estilingue) tira vida do objeto a cada quique nele.
7. O Muro mostra rachaduras com menos de 50% da vida.
8. Troca de mapa, fim da partida e saída do dono removem tudo. A morte do dono remove só a C4.
9. O Caçador e os bots não ficam presos no Muro.
10. As regras que proíbem utilitárias impedem colocar as quatro. As que já estão no mapa continuam. Com munição infinita, o limite por pessoa continua.

## Nunca
- Nunca um jogador fica preso dentro de um Muro.
- Nunca um convidado cria, move, detona ou remove objeto de outra pessoa.
- Nunca sobra colisão, malha ou som de um objeto removido.
- Nunca um objeto gasta mais de 1 draw call, nem 40 objetos somados ao mapa mais pesado passam de 240 draw calls ou 28.000 triângulos. Os limites de 200 e 20.000 valem para o mapa sozinho.
- Nunca um objeto fica no ar quando o Muro em que ele estava some: C4, Mina e Cama somem com o Muro, sem explodir.
- Nunca um convidado usa um id que não começa com o prefixo dele (`gr-<id dele>-`). O host recusa o arremesso.

## Testes
`tests/placed_items*.test.js`, com o `Game` real no host e no convidado.
