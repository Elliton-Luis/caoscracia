# Task 48: explicação

A Sniper ganha o desenho da AWM. As armas com luneta ganham um segundo nível de zoom, e a mira delas anda para um lado quando o jogador toma um tiro.

## O problema, antes e agora
- Antes, a Sniper era cinza e genérica. Agora tem coronha verde-oliva com furo do polegar, luneta preta alta, cano longo e freio de boca.
- Antes, o botão direito ligava e desligava a mira. Agora percorre nível 1, nível 2 e sem mira. O nível 1 é o zoom antigo.
- Antes, um tiro só tremia a tela, e a mira voltava ao mesmo ponto. Agora a mira sai do ponto, e o jogador precisa corrigir.

## O código
`src/scope_aim.js` (novo) guarda o estado da luneta:
```js
cycle(isAiming, weapon) {
  // só vai ao nível 2 quem já mira no nível 1 com arma que tem luneta e zoomFov
  const goesToSecondLevel = isAiming && !this.zoomed && Boolean(weapon.hasScope && weapon.zoomFov);
  this.zoomed = goesToSecondLevel;
  return !isAiming || goesToSecondLevel; // true: a mira fica ligada; false: o clique a tira
}
```
```js
startDrift(weapon, random = Math.random) {
  if (this._remainingSeconds > 0 || this._pauseSeconds > 0) return; // já em desvio ou na pausa: ignora o tiro
  const side = random() < 0.5 ? 1 : -1;                             // sorteia o lado
  this._remainingYaw = side * this.fov(weapon) * 0.07 * (Math.PI / 180); // 7% do campo de visão atual, em radianos
  // (no arquivo, 0.07 é DRIFT_FOV_FRACTION)
  this._remainingSeconds = DRIFT_SECONDS;      // 0,1 s de movimento
  this._pauseSeconds = DRIFT_PAUSE_SECONDS;    // 0,25 s, contados só depois do fim do movimento
}
```
`src/game.js`:
```js
this._setAiming(this._scopeAim.cycle(this._isAiming, this.weapon.config)); // o clique direito usa o ciclo
if (!next) this._scopeAim.release();                 // tirar a mira volta ao nível 1 e descarta o desvio
this.localPlayer.yaw += this._scopeAim.step(dt);     // a direção real muda: o próximo tiro sai para lá
if (this.weapon.reloading && this.weapon.config.hasScope) this._setScoped(false); // recarga automática tira a luneta
```
`zoomFov`: 11 na Sniper (`src/config.js`) e 20 na DMR (`src/base_weapons.js`). A arte está em `BASE_WEAPON_ART.sniper`, e o desenho antigo saiu de `src/textures.js`.

## Escolhas
- O desvio usa uma fração do campo de visão. Assim o movimento na tela é igual nos dois níveis.
- O dano já chega ao computador da vítima, com a arma do atacante. Por isso nada novo vai pela rede.
- Granada e evento chegam com a arma da mão do autor. O nome da arma na mensagem os separa do tiro.
- A pausa de 0,25 s impede que uma metralhadora trave a mira.

## Sobra algo solto? Abre brecha?
A luneta some ao recarregar, trocar, morrer, pausar, votar regras e acabar a partida. O desvio acontece no computador da vítima: quem altera o próprio jogo pode desligá-lo, como já ocorre com o recuo.

## Revisão
A revisão não achou defeito no código novo. Pediu testes da recarga automática e da votação de regras, que agora existem em `tests/scope_aim_release.test.js`. Achou um defeito antigo: a luneta continuava ligada quando a votação trocava o mapa. `_applyMapChange` agora tira a mira.

## Provas
A suíte completa passou: 2946 de 2946.
`tests/scope_aim.test.js` e `tests/scope_aim_art.test.js` usam o jogo real, no host e no convidado. No navegador, os campos de visão foram 75, 26, 11 e 75, e um tiro moveu a mira 0,77° no nível 2.
Onze arquivos de teste criam o jogo sem o construtor e receberam o campo `_scopeAim`.

## Sem prova
Ninguém jogou uma partida real com isto. O desenho na mão dos outros jogadores sai da mesma arte, mas não foi fotografado.
