// Percursos de treino: o bot gera comandos de movimento e usa a física normal do jogador.
export class PracticeBot {
  constructor({ route, speed, jumpEvery }) {
    this.route = route;
    this.speed = speed;
    this.jumpEvery = jumpEvery;
    this.input = { moveX: 0, moveZ: 0, jump: false, speedMult: speed };
    this.reset();
  }

  reset() {
    this.waypoint = 0;
    this.jumps = 0;
    this.jumpTimer = this.jumpEvery;
    this.closest = Infinity;
    this.stuckTime = 0;
  }

  // Sem chegar mais perto por um tempo (um Muro no caminho), segue para o próximo ponto.
  skipIfBlocked(distance, dt) {
    this.stuckTime = distance < this.closest - 0.2 ? 0 : this.stuckTime + dt;
    this.closest = Math.min(this.closest, distance);
    if (this.stuckTime >= 0.8) this.advance();
  }

  advance() {
    this.waypoint = (this.waypoint + 1) % this.route.length;
    this.closest = Infinity;
    this.stuckTime = 0;
  }

  step(player, dt, { autoJump = false, noJump = false, speedMult = 1 } = {}) {
    let point = this.route[this.waypoint];
    const distance = Math.hypot(point.x - player.x, point.z - player.z);
    if (distance < 0.65) this.advance();
    else this.skipIfBlocked(distance, dt);
    point = this.route[this.waypoint];

    player.yaw = Math.atan2(player.x - point.x, player.z - point.z);
    this.input.moveZ = 1;
    this.input.speedMult = this.speed * speedMult;
    this.jumpTimer -= dt;
    this.input.jump = player.grounded && !noJump && (autoJump || this.jumpTimer <= 0);
    if (this.input.jump) {
      // Alternar o intervalo deixa o salto menos previsível sem usar o relógio real.
      this.jumpTimer = this.jumpEvery * (++this.jumps % 2 ? 1.25 : 0.8);
    }
    return this.input;
  }
}
