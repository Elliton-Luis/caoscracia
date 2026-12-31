# Task 74: rede leve e sem teleporte com internet ruim

## Objetivo e porquê
Pedido do usuário, 2026-12-30: "eramos só 2 na sala, o teleporte era absurdo, nem era lag" e "se eu puder reduzir o uso de rede, melhor". A internet do amigo era ruim. O TURN fica fora desta task, por decisão do usuário.

## Causa medida
- O canal `state` devia não retransmitir, mas o PeerJS 1.5.5 só passa `ordered: false`. Ele retransmite tudo.
- O envio não olha `bufferedAmount`. Com perda, as posições velhas formam fila no remetente.
- `_onStateMessage` marca a posição com a hora da chegada e aceita posição fora de ordem. O boneco pula para trás e para a frente.
- Medida em WebRTC real, com 3 fluxos a 30 Hz, 130 ms de atraso e 5% de perda: mediana de 3,4 s. Só com `maxRetransmits: 0`, a mediana ainda passou de 1 s. Com `maxRetransmits: 0` e sem fila, 0,13 s.

- Com 2 jogadores (1 fluxo) e o `StateInterpolator` real, 12 s por medida, os pulos de mais de 1 m em um quadro foram 16 (2% de perda), 62 (5%) e 73 (10%, até 4,6 m). Sem retransmissão, sem fila e sem posição fora de ordem, foram de 0 a 2.
- Medidor: `lossy2.mjs` (3 fluxos) e `lossy3.mjs` (pulos), em `C:/Users/GFI/AppData/Local/Temp/claude/s/683267225822/scratchpad`.

## Comportamento
### Canal de posições
1. As posições usam um canal com `ordered: false` e `maxRetransmits: 0` de verdade. O PeerJS não aceita essa opção; um caminho é um `RTCDataChannel` negociado na `peerConnection` que já existe. A sala só fica pronta com os dois canais abertos.
2. Se o canal ainda tem dado por enviar, a posição nova não entra na fila. A mais nova substitui a que espera e sai assim que houver espaço. Nunca há mais de uma posição por jogador à espera.
3. Cada posição leva um número de sequência e a hora de quem a criou. A posição com número antigo sai sem efeito. A volta do número ao zero, a entrada de novo na sala e o início de outra partida não travam ninguém.

### Desenho do rival
4. A interpolação usa a hora de quem criou a posição, e não a da chegada. Relógios diferentes entre PCs não importam.
5. O atraso de interpolação se adapta: 80 ms com rede boa, até 250 ms com rede ruim. Ele muda aos poucos, sem salto.
6. Depois de um buraco, o rival desliza até a posição certa em até 0,2 s, se a distância for de até 4 m. Acima disso, ou em teleporte, renascimento e portal, ele muda de lugar na hora.
7. Sem posição nova, o rival segue por no máximo 0,15 s e para. Ele não atravessa parede por causa disso.

### Menos dados
8. As posições saem 20 vezes por segundo, em binário, com até 40 bytes por jogador. Uma mudança de `aiming`, `charging`, `beaming`, `crouching`, `umbrellaOpen` ou de `warpId` sai na hora.
9. O host junta as posições de todos numa mensagem por convidado em cada envio, sem devolver a do próprio convidado.
10. Quem está parado e sem mudança envia 4 vezes por segundo.
11. `hunterPose`, `companyPose`, `hurricaneTime` e `ruleVoteId` continuam a funcionar e só saem quando existem, com os números arredondados.
12. Os bumerangues não usam mais o canal confiável a cada 0,1 s. A correção periódica vai pelo canal de posições, compacta; quicada e fim continuam confiáveis. O item 9 da task 73 continua a valer.
13. A mensagem de tiro não leva campo nulo nem o identificador que o host já conhece pela conexão. O resultado do tiro não muda.

### Regras que ficam
14. O host confere todo dado recebido: tamanho, versão, número finito e limite. Pacote curto, longo ou forjado sai sem erro. O convidado não fala por outro jogador.
15. A checagem de queda, a validação de acertos, a votação e o golpe seguem como hoje.
16. O indicador de ping mostra também a perda estimada quando ela passa de 3%: "Conectado ao host · 80 ms · perda 6%".

## Fora
TURN, música e regras de jogo.

## Onde
`src/network/` (peer.js, protocol.js, sync.js e arquivos novos, por exemplo `state_codec.js` e `state_link.js`), `src/flight_sync.js` e os pontos de envio e de chegada em `src/game.js`. Limites: 200 linhas por arquivo novo e 40 por função.

## Metas, medidas com o código real
- 2 jogadores em movimento: no máximo 25 kbps em cada sentido, com cabeçalhos (hoje cerca de 85).
- 4 jogadores: envio do host de no máximo 150 kbps (hoje cerca de 770).
- Com 5% de perda e 130 ms, rival a 8 m/s que inverte o rumo: nenhum pulo desenhado acima de 1 m em um quadro, e mediana da idade da posição de até 0,2 s. Com 10%, no máximo 2 pulos em 12 s.

## Testes
`tests/network_*.test.js`: codificação, dado forjado, sequência, relógio diferente, fila cheia, junção por convidado, interpolação com perda e desordem simuladas e sementes fixas, e jogo real no host e no convidado.
