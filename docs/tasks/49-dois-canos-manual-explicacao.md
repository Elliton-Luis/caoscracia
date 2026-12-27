# Task 49: explicação

A Espingarda de Dois Canos dá um tiro por clique curto. O segundo tiro só sai se o jogador segurar o gatilho ou clicar de novo.

## O problema, antes e agora
Antes, um clique iniciava uma rajada automática de 2 tiros, e o jogador perdia os dois canos sempre. Agora ele decide quando usar o segundo.

## O código
`src/base_weapons.js`: `manualBurst: true` na `double_barrel`. `burstCount: 2`, `burstDelay: 0.2` e `rpm: 60` não mudaram.

`src/weapon.js`:
```js
_wantsPairShot(triggerHeld, justPressed) {
  if (!this._isPairOpen) return justPressed;       // sem par aberto, só um clique novo atira
  if (justPressed) this._queuedShot = true;        // clique durante o par: fica guardado, mesmo se o botão for solto
  return triggerHeld || this._queuedShot;          // segurar ou ter clicado pede o segundo tiro
}
```
```js
_startFireCooldown() {
  if (!this.config.manualBurst) { this.fireCooldown = this.fireInterval; return; } // outras armas: como antes
  if (this._isPairOpen) {                          // este foi o segundo tiro
    this.fireCooldown = Math.max(this.config.burstDelay, this.fireInterval - this._pairElapsed); // espera completar 1 s
    this._resetShotPair();
    return;
  }
  this.fireCooldown = this.config.burstDelay;      // este foi o primeiro: o segundo pode sair em 0,2 s
  this._pairElapsed = 0;                           // o par fica aberto por até 1 s
  this._queuedShot = false;
}
```
`src/game.js`: a rajada automática não começa com `manualBurst`. Pausa, votação, bloqueio do Golpe de Estado e susto chamam `cancelQueuedShot()`, que apaga o clique guardado. A morte não precisa disso, porque renascer já zera a arma.

## Escolhas
- A regra é um dado da arma, e nenhum arquivo cita o id dela.
- O host já aceitava 2 tiros com 0,2 s entre eles, por causa de `burstCount`. Nada mudou ali.
- Alternativa descartada: arma automática de 300 tiros por minuto. Com munição infinita, ela daria 5 tiros por segundo.

## Sobra algo solto? Abre brecha?
Com munição infinita, o ritmo máximo continua em 2 tiros por segundo. A Pistola Rajada não mudou.

## Revisão
A revisão achou um defeito: um clique guardado antes da votação de regra virava tiro quando ela fechava. `_applyRuleVoteState` agora o apaga ao abrir a votação.
O host aceita um terceiro tiro se passou o tempo de uma recarga entre os dois primeiros. Isso já valia para toda arma, porque ele não sabe se o convidado recarregou com R.

## Provas
`tests/double_barrel.test.js` usa o jogo real, no host e no convidado. `tests/base_weapons.test.js` passou ao comportamento novo.

## Sem prova
Ninguém jogou uma partida real com a arma assim.
