/** Loop de jogo com passo fixo de simulação e renderização interpolada. */

export class GameLoop {
  constructor({ step = 1 / 30, update, render, maxFrame = 0.25 }) {
    this.step = step;
    this.update = update;
    this.render = render;
    this.maxFrame = maxFrame;
    this.accumulator = 0;
    this.lastTime = 0;
    this.running = false;
    this.paused = false;
    this.speed = 1;
    this.frameId = null;
    this.tickCount = 0;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    const frame = (now) => {
      if (!this.running) return;
      let elapsed = Math.min((now - this.lastTime) / 1000, this.maxFrame);
      this.lastTime = now;
      if (!this.paused) {
        this.accumulator += elapsed * this.speed;
        while (this.accumulator >= this.step) {
          this.update(this.step);
          this.accumulator -= this.step;
          this.tickCount++;
        }
      }
      this.render(this.accumulator / this.step, elapsed);
      this.frameId = requestAnimationFrame(frame);
    };
    this.frameId = requestAnimationFrame(frame);
  }

  stop() {
    this.running = false;
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
    this.frameId = null;
  }
}
