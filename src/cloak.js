// Camuflagem: quem olha de fora não vê a pessoa, nem o que está preso ao corpo dela.
export function isCloakedFromView(game, player) {
  return Boolean(player?.cloakInvisible) && player !== game.localPlayer;
}
