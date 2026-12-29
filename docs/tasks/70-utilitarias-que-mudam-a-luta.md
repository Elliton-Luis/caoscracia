# Task 70: quatro utilitárias que mudam a luta

## Objetivo e porquê
Pedido do usuário, 2026-12-29: "crie mais utilitarias". Ele prefere efeitos divertidos e dinâmicos, sem dano alto, e recusou armas de bicho.

## As utilitárias
1. **Casca de Banana** (`banana_peel`), recarga 20 s, dura 40 s, até 3 por pessoa. Fica no chão. O primeiro que pisa, menos o dono e os aliados, desliza por 1,5 s no rumo em que ia, a pelo menos 9 m/s, sem controlar o rumo e sem atirar. Depois a casca some. Sem dano.
2. **Granada Troca-Troca** (`swap_grenade`), recarga 30 s. Ao explodir, quem jogou troca de lugar com o rival vivo mais perto, a até 5 m da explosão e com linha de visão até ela. Cada um mantém o próprio olhar e perde a velocidade. Sem rival, nada acontece e a recarga vale a metade. Quem está protegido, camuflado, na Bolha ou carrega a bandeira ou o dispositivo não troca. Se quem jogou carrega bandeira ou dispositivo, também não troca.
3. **Ventilador** (`fan`), recarga 28 s, dura 12 s, 80 de vida, 1 por pessoa. Fica no chão, virado para onde a pessoa olhava. Empurra para longe tudo o que está a até 9 m na frente, num corredor de 2,4 m de largura: pessoas a até 8 m/s, granadas, foguetes, galinhas e fumaça. Empurra todos, inclusive o dono. Uma parede corta o vento.
4. **Portal** (`portal`), recarga 35 s. O primeiro uso põe a porta azul; o segundo, em até 15 s, põe a laranja. Ligadas, duram 20 s. Quem entra numa sai pela outra, com a velocidade virada para a frente da saída. Granadas, foguetes e bumerangues não passam nesta versão; pessoas de todos os times passam. Cada pessoa espera 0,8 s antes de entrar de novo. Sem o segundo uso, a primeira some, e a recarga começa. 100 de vida por porta; quebrar uma tira as duas.

## Regras comuns
- O host decide cada efeito, lugar e troca. O host recusa uma segunda Troca-Troca da mesma pessoa antes de meia recarga (15 s), menos com munição infinita. O convidado só manda o arremesso, como nas utilitárias atuais.
- Objetos colocados levam tiro e explosão, e entram no Aspirador, no Raio e na Bolha com as regras do tipo mais parecido.
- Entram no menu, no Mapa de Teste e no Só Bizarrice (`WEIRD_UTILITIES`), com ícone, modelo e som próprios. Nenhuma tem dano.
- Mantenha a ordem atual de `UTILITY_IDS` e acrescente no fim.
- Os efeitos na pessoa camuflada não entregam o lugar dela: use `isCloakedFromView`.

## Nunca
- Nunca a troca ou o portal põe alguém dentro de parede, objeto sólido, buraco ou fora do mapa. Sem lugar livre, nada acontece.
- Nunca a troca, o portal ou o deslize dá para o dono um acerto pelo teste de posição do host: o host aceita a posição nova e recusa a antiga.
- Nunca o portal cobre bandeira, dispositivo ou respawn: use a regra de `src/cow_drop.js`.
- Nunca sobra objeto, porta ou efeito depois da morte, da saída de quem usou ou da troca de mapa.

## Onde
Um arquivo de regra por utilitária: `src/banana_peel.js`, `src/swap_grenade.js`, `src/fan.js`, `src/portal.js`, e os modelos em `src/pack_utility_art.js`. Limites: 200 linhas por arquivo e 40 por função. `src/placed_items.js` está em 198 linhas: tire dele o que for preciso.

## Testes
Um arquivo por utilitária em `tests/`, com o jogo real no host e no convidado, e os casos forjados.
