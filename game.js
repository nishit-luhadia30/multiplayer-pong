// Pure game simulation. No networking in here, so it can be stepped and
// tested on its own. The server owns one Game per match and is the only
// thing that moves the ball (server-authoritative).

const WIDTH = 800;
const HEIGHT = 500;
const PADDLE_W = 12;
const PADDLE_H = 90;
const PADDLE_MARGIN = 20;
const PADDLE_SPEED = 420; // px per second
const BALL_SIZE = 10;
const BALL_START_SPEED = 320; // px per second
const BALL_SPEEDUP = 1.05; // multiplier on each paddle hit
const BALL_MAX_SPEED = 900;
const MAX_BOUNCE_ANGLE = Math.PI / 3; // 60 degrees
const SERVE_DELAY = 1; // seconds of pause after a point
const WIN_SCORE = Number(process.env.WIN_SCORE) || 5; // first to this many points wins

class Game {
  constructor() {
    this.paddles = {
      left: { y: (HEIGHT - PADDLE_H) / 2, dir: 0 },
      right: { y: (HEIGHT - PADDLE_H) / 2, dir: 0 },
    };
    this.score = { left: 0, right: 0 };
    this.winner = null;
    this.ball = { x: 0, y: 0, vx: 0, vy: 0 };
    this.serveTimer = SERVE_DELAY;
    this.resetBall(Math.random() < 0.5 ? -1 : 1);
  }

  // Put the ball in the middle and aim it at `direction` (-1 = left, 1 = right).
  resetBall(direction) {
    const angle = (Math.random() * 2 - 1) * (Math.PI / 6);
    this.ball.x = (WIDTH - BALL_SIZE) / 2;
    this.ball.y = (HEIGHT - BALL_SIZE) / 2;
    this.ball.vx = Math.cos(angle) * BALL_START_SPEED * direction;
    this.ball.vy = Math.sin(angle) * BALL_START_SPEED;
    this.serveTimer = SERVE_DELAY;
  }

  // dir is -1 (up), 0 (stop) or 1 (down).
  setInput(side, dir) {
    if (!this.paddles[side]) return;
    const d = Number(dir);
    this.paddles[side].dir = d > 0 ? 1 : d < 0 ? -1 : 0;
  }

  step(dt) {
    if (this.winner) return null;
    for (const p of Object.values(this.paddles)) {
      p.y += p.dir * PADDLE_SPEED * dt;
      p.y = Math.max(0, Math.min(HEIGHT - PADDLE_H, p.y));
    }

    if (this.serveTimer > 0) {
      this.serveTimer -= dt;
      return null;
    }

    const b = this.ball;
    const prevX = b.x;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // Top and bottom walls.
    if (b.y <= 0) {
      b.y = 0;
      b.vy = Math.abs(b.vy);
    } else if (b.y + BALL_SIZE >= HEIGHT) {
      b.y = HEIGHT - BALL_SIZE;
      b.vy = -Math.abs(b.vy);
    }

    // Paddles. Check whether the ball crossed the paddle face during this
    // tick rather than whether it overlaps now, so a fast ball can't tunnel.
    const leftFace = PADDLE_MARGIN + PADDLE_W;
    const rightFace = WIDTH - PADDLE_MARGIN - PADDLE_W;
    if (b.vx < 0 && prevX >= leftFace && b.x <= leftFace) {
      if (this.hitsPaddle(this.paddles.left)) {
        b.x = leftFace;
        this.bounceOff(this.paddles.left, 1);
      }
    } else if (b.vx > 0 && prevX + BALL_SIZE <= rightFace && b.x + BALL_SIZE >= rightFace) {
      if (this.hitsPaddle(this.paddles.right)) {
        b.x = rightFace - BALL_SIZE;
        this.bounceOff(this.paddles.right, -1);
      }
    }

    // Scoring: the ball left the court.
    if (b.x + BALL_SIZE < 0) {
      this.score.right += 1;
      this.resetBall(-1); // serve towards the player who conceded
      this.checkWinner();
      return 'right';
    }
    if (b.x > WIDTH) {
      this.score.left += 1;
      this.resetBall(1);
      this.checkWinner();
      return 'left';
    }
    return null;
  }

  checkWinner() {
    if (this.score.left >= WIN_SCORE) this.winner = 'left';
    else if (this.score.right >= WIN_SCORE) this.winner = 'right';
  }

  hitsPaddle(paddle) {
    const b = this.ball;
    return b.y + BALL_SIZE >= paddle.y && b.y <= paddle.y + PADDLE_H;
  }

  // Classic Pong feel: where the ball hits the paddle decides the angle.
  bounceOff(paddle, direction) {
    const b = this.ball;
    const paddleCenter = paddle.y + PADDLE_H / 2;
    const ballCenter = b.y + BALL_SIZE / 2;
    const offset = Math.max(-1, Math.min(1, (ballCenter - paddleCenter) / (PADDLE_H / 2)));
    const angle = offset * MAX_BOUNCE_ANGLE;
    const speed = Math.min(Math.hypot(b.vx, b.vy) * BALL_SPEEDUP, BALL_MAX_SPEED);
    b.vx = Math.cos(angle) * speed * direction;
    b.vy = Math.sin(angle) * speed;
  }

  // What gets sent to clients every tick.
  snapshot() {
    return {
      ball: { x: Math.round(this.ball.x), y: Math.round(this.ball.y) },
      paddles: {
        left: Math.round(this.paddles.left.y),
        right: Math.round(this.paddles.right.y),
      },
      score: { ...this.score },
      winner: this.winner,
    };
  }
}

module.exports = {
  Game,
  CONFIG: { WIDTH, HEIGHT, PADDLE_W, PADDLE_H, PADDLE_MARGIN, BALL_SIZE, WIN_SCORE },
};
