# Task 74: explicação

## O problema, antes e agora
Com internet ruim, o rival pulava para trás e para a frente, mesmo com 2 pessoas e ping normal. O PeerJS reenviava as posições perdidas, elas chegavam depois das novas, e o jogo as desenhava. Agora a posição velha é descartada, e o rival anda sem pular.

## O código
- `src/network/state_link.js`: abre um canal próprio com `ordered: false` e `maxRetransmits: 0`. Guarda só a posição mais nova de cada jogador. Se ainda há dado por enviar, espera. Descarta a posição com número de sequência antigo.
- `src/network/state_codec.js`: escreve cada posição em binário, com até 40 bytes. O JSON de antes tinha cerca de 267. Um pacote torto devolve `null`.
- `src/network/remote_track.js`: usa a hora de quem criou a posição. O atraso do desenho vai de 80 a 250 ms conforme a rede. Depois de um buraco de até 4 m, o rival desliza até o lugar certo em 0,18 s.
- `src/network/sync.js`: envia 20 vezes por segundo, 4 vezes para quem está parado, e na hora quando a postura muda.
- `src/network/peer.js`: o host junta as posições de todos numa mensagem por convidado. O tiro sai sem campo nulo.
- `src/flight_sync.js`: a correção dos bumerangues vai pelo canal de posições. A quicada e o fim continuam no canal confiável.
- `src/game.js`: mostra a perda ao lado do ping quando ela passa de 3%. O rival previsto não atravessa parede.

## Escolhas
- O TURN ficou fora, por decisão do usuário.
- O rival aparece um pouco mais atrasado em rede ruim, em troca do movimento contínuo.

## Sobra algo solto? Abre brecha?
O convidado só fala por si: o host usa o id da conexão. A revisão achou que o aviso com o índice de cada jogador podia se perder na entrada, e o convidado não via outro se mover. O host agora só repassa posições a quem já está pronto, e o convidado guarda o aviso que chega cedo. `tests/network_join.test.js` prova.

## Provas
No navegador, com o PeerJS real, 12 s e perda de 2%, 5% e 10%: os pulos foram de 22, 49 e 55 para 0. O envio do host foi de 75 para 20 kbps com 2 jogadores, e de 672 para 83 kbps com 4.

## Sem prova
Internet real entre duas casas e navegador diferente do Edge. Todos na sala precisam da versão nova do site.
