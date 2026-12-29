// Cegueira na tela. `_flashBlind` acima de 1 é branco total; abaixo, é a opacidade.
import { GRENADES } from './config.js';

// Pistola Clarão: a visão volta neste prazo depois do tempo da arma.
export const BLIND_FADE_SECONDS = 0.8;

// Outro acerto recomeça o tempo, sem somar.
export function blindByPistol(game, holdSeconds) {
  game._flashBlind = 1;
  game._flashHold = holdSeconds;
  game._flashFade = BLIND_FADE_SECONDS;
  game.ui.setFlashBlind(1);
}

export function stepBlind(game, dt) {
  if (game._flashHold > 0) {
    game._flashHold -= dt;
    return;
  }
  if (!(game._flashBlind > 0)) return;
  game._flashBlind = Math.max(0, game._flashBlind - dt / (game._flashFade || GRENADES.flash.blindDuration));
  game.ui.setFlashBlind(Math.min(1, game._flashBlind));
}

// Morte e renascimento limpam a Pistola Clarão; a granada de clarão segue o próprio tempo.
export function clearPistolBlind(game) {
  if (game._flashFade === BLIND_FADE_SECONDS) clearBlind(game);
}

// Fim de partida: o laço para de contar o tempo, então a tela precisa abrir agora.
export function clearBlind(game) {
  resetBlind(game);
  game.ui.setFlashBlind(0);
}

export function resetBlind(game) {
  game._flashBlind = 0;
  game._flashHold = 0;
  game._flashFade = 0;
}
