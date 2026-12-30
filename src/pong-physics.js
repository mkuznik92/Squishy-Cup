export const field = {
  width: 1100, height: 560, top: 26, bottom: 534,
  paddleX: [153, 947], paddleWidth: 24, paddleHeight: 116,
  ballRadius: 10, winningScore: 11, paddleSpeed: 480,
};
const movement = { acceleration: 1600, braking: 1950 };
const ballSpeed = { serve: 365, cap: 1120, acceleration: 35, bounceBoost: 42 };
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

export function createPong(random = Math.random) {
  const paddles = [0, 1].map(() => ({ y: field.height / 2, velocity: 0 }));
  const score = [0, 0];
  const ball = { x: field.width / 2, y: field.height / 2, vx: 0, vy: 0 };
  const state = { paddles, score, ball, serveTime: 0, winner: null };
  let direction = random() < .5 ? -1 : 1;

  function serve() {
    const angle = (.12 + random() * .30) * (random() < .5 ? -1 : 1);
    ball.x = field.width / 2;
    ball.y = field.height / 2;
    ball.vx = direction * ballSpeed.serve * Math.cos(angle);
    ball.vy = ballSpeed.serve * Math.sin(angle);
    state.serveTime = 1.15;
  }

  function movePaddle(paddle, axis, dt) {
    const target = clamp(axis, -1, 1) * field.paddleSpeed;
    const braking = !target || Math.sign(target) !== Math.sign(paddle.velocity);
    const limit = (braking ? movement.braking : movement.acceleration) * dt;
    paddle.velocity += clamp(target - paddle.velocity, -limit, limit);
    const half = field.paddleHeight / 2;
    const y = paddle.y + paddle.velocity * dt;
    paddle.y = clamp(y, field.top + half, field.bottom - half);
    if (paddle.y !== y) paddle.velocity = 0;
  }

  function step(dt, axes) {
    if (state.winner !== null) return;
    paddles.forEach((paddle, index) => movePaddle(paddle, axes[index], dt));
    if (state.serveTime > 0) {
      state.serveTime = Math.max(0, state.serveTime - dt);
      return;
    }

    const speed = Math.hypot(ball.vx, ball.vy);
    const scale = Math.min(ballSpeed.cap, speed + ballSpeed.acceleration * dt) / speed;
    ball.vx *= scale;
    ball.vy *= scale;
    let remaining = dt;
    const radius = field.ballRadius;
    const half = field.paddleHeight / 2;

    // At a fixed step, resolve the first swept collision before continuing the ball's path.
    for (let contacts = 0; contacts < 3 && remaining > 0; contacts++) {
      const toward = ball.vx < 0 ? 0 : 1;
      const toPaddle = toward === 0 ? -1 : 1;
      const wallY = ball.vy < 0 ? field.top + radius : field.bottom - radius;
      const paddleX = field.paddleX[toward] - toPaddle * (field.paddleWidth / 2 + radius);
      const goalX = toward === 0 ? -radius : field.width + radius;
      const wallTime = ball.vy ? (wallY - ball.y) / ball.vy : Infinity;
      const crossing = (paddleX - ball.x) / ball.vx;
      const impact = ball.y + ball.vy * crossing - paddles[toward].y;
      const paddleTime = crossing >= 0 && Math.abs(impact) <= half + radius ? crossing : Infinity;
      const goalTime = (goalX - ball.x) / ball.vx;
      const next = Math.min(remaining, wallTime, paddleTime, goalTime);
      ball.x += ball.vx * next;
      ball.y += ball.vy * next;
      remaining -= next;

      if (next === goalTime) {
        const scorer = 1 - toward;
        score[scorer]++;
        if (score[scorer] >= field.winningScore) state.winner = scorer;
        else {
          direction = toPaddle;
          serve();
        }
        return;
      }
      if (next === wallTime) {
        ball.y = wallY;
        ball.vy *= -1;
      }
      if (next === paddleTime) {
        const offset = clamp(impact / (half + radius), -1, 1);
        const angle = clamp(offset * .86 + paddles[toward].velocity / field.paddleSpeed * .22, -1.02, 1.02);
        const reboundSpeed = Math.min(ballSpeed.cap, Math.hypot(ball.vx, ball.vy) + ballSpeed.bounceBoost);
        ball.x = paddleX;
        ball.vx = -toPaddle * reboundSpeed * Math.cos(angle);
        ball.vy = reboundSpeed * Math.sin(angle);
        if ((ball.y <= field.top + radius && ball.vy < 0) || (ball.y >= field.bottom - radius && ball.vy > 0)) ball.vy *= -1;
      }
    }
  }

  serve();
  return { state, step };
}
