# Task 49: Espingarda de Dois Canos com o segundo tiro sob controle

## Objetivo e porquê
Pedido do usuário, 2026-12-27: "a espingarda de 2 tiros, ela não deve atirar os dois imediatamente, ele deve PODER atirar os dois seguidos, se o player segurar ou apertar de novo rapido". Muda a decisão da task 28 ("um clique dispara os dois canos em sequência").

## Decisões
- A arma ganha o dado `manualBurst: true` (`src/base_weapons.js`). `burstCount: 2`, `burstDelay: 0.2` e `rpm: 60` ficam, e o host continua a aceitar o par como hoje. Dano, espalhamento, pente (2) e recarga não mudam.
- A regra fica em `Weapon.tryFire` (`src/weapon.js`). Em `src/game.js`, a rajada sozinha (`_pendingBurst`) não começa com `manualBurst`.
- `summary`: `2 canos: segure ou clique de novo · 8x14 cada · 2`.

## Comportamentos
1. Um clique curto (solto antes de 0,2 s) dá 1 tiro e gasta 1 munição. O outro cano continua carregado, sem prazo.
2. Quem segura o gatilho dá o segundo tiro 0,2 s depois do primeiro.
3. Quem clica de novo depois de 0,2 s dá o segundo tiro na hora. Quem clica antes de 0,2 s, mesmo que já tenha soltado, dá o segundo tiro quando os 0,2 s acabam. Um clique guardado vale um tiro só.
4. Depois do segundo tiro, a arma recarrega, como hoje. Segurar o gatilho durante a recarga não atira quando ela acaba: é preciso clicar de novo.
5. Com 1 tiro no pente, o jogador pode recarregar com R. Recarregar ou trocar de arma apaga o clique guardado e recomeça o par.
6. Com munição infinita, segurar dá 2 tiros e para. O próximo par só começa 1 s depois do primeiro tiro do par, como hoje. Se passou mais de 1 s desde o primeiro tiro, o clique seguinte começa um par novo.
7. Morrer, pausar, abrir a votação de regra ou ficar sem controle apaga o clique guardado: nenhum tiro sai sozinho depois.
8. A Pistola Rajada (`burst_pistol`) e todas as outras armas não mudam.
9. O host aceita os dois tiros do convidado, com 0,2 s ou mais entre eles, e recusa o terceiro sem recarga. Se passou o tempo de uma recarga entre o primeiro e o segundo, o host aceita o terceiro, como em toda arma: ele não sabe se o convidado recarregou com R.

## Nunca
- Nunca um clique curto gasta 2 munições.
- Nunca saem 2 tiros com menos de 0,2 s entre eles.
- Nunca `src/game.js` ou `src/weapon.js` cita `double_barrel`.

## Textos
`README.md`: a frase sobre a Dois Canos passa a dizer que o segundo tiro sai ao segurar ou clicar de novo.

## Testes
`tests/base_weapons.test.js`: os testes da Dois Canos passam ao comportamento novo. Os casos novos vão em `tests/double_barrel.test.js`.
