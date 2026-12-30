import { mountPreview } from './characters.js';
import { mountMatchPause } from './match-pause.js';
import { createPong, field } from './pong-physics.js';

import { isometricProjection, paintDeck } from './isometric.js';

const stepTime = 1 / 120;
const strideDistance = 165;
const projection = isometricProjection(field.width, field.height);
const paddleHandleX = index => field.paddleX[index] + (index === 0 ? -15 : 15);
const movementKeys = new Set(['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS']);

function rounded(ctx, x, y, w, h, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

function drawCourt(ctx, model, style) {
  const { width, height, paddleX, paddleWidth, paddleHeight, ballRadius } = field;
  const { ball, paddles, serveTime } = model;
  ctx.clearRect(0, 0, width, height);
  paintDeck(ctx, projection, style);
  ctx.save();
  projection.transform(ctx);
  rounded(ctx, 3, 5, width - 6, height - 7, 26, style.edge);
  rounded(ctx, 10, 10, width - 20, height - 24, 21, style.arena);

  ctx.save();
  ctx.globalAlpha = .13;
  ctx.strokeStyle = style.line;
  ctx.lineWidth = 1;
  for (let x = 26; x < width - 25; x += 35) {
    ctx.beginPath(); ctx.moveTo(x, 26); ctx.lineTo(x, height - 29); ctx.stroke();
  }
  for (let y = 26; y < height - 25; y += 35) {
    ctx.beginPath(); ctx.moveTo(26, y); ctx.lineTo(width - 26, y); ctx.stroke();
  }
  ctx.globalAlpha = .62;
  ctx.strokeStyle = style.line;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(25, field.top, width - 50, field.bottom - field.top, 12);
  ctx.stroke();
  ctx.beginPath();
  ctx.setLineDash([9, 12]);
  ctx.moveTo(width / 2, field.top + 2);
  ctx.lineTo(width / 2, field.bottom - 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(width / 2, height / 2, 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
  ctx.save();
  ctx.translate(0, -7);
  projection.transform(ctx);
  paddles.forEach(({ y }, index) => {
    const x = paddleX[index];
    const color = style.players[index];
    rounded(ctx, paddleHandleX(index) - 12, y - 7, 24, 14, 5, style.edge);
    rounded(ctx, x - paddleWidth / 2 + 3, y - paddleHeight / 2 + 6, paddleWidth, paddleHeight, 7, style.edge);
    rounded(ctx, x - paddleWidth / 2, y - paddleHeight / 2, paddleWidth, paddleHeight, 7, color);
    ctx.save();
    ctx.globalAlpha = .60;
    rounded(ctx, x - 6, y - paddleHeight / 2 + 8, 4, paddleHeight - 16, 2, style.line);
    ctx.restore();
  });

  ctx.restore();
  const spot = projection.point(ball.x, ball.y);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(spot.x, spot.y, ballRadius * .85, ballRadius * .36, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#21183580';
  ctx.fill();
  if (style.id === 'neon') {
    ctx.shadowColor = style.ball;
    ctx.shadowBlur = 17;
  }
  ctx.globalAlpha = serveTime ? .72 : 1;
  ctx.fillStyle = style.ball;
  ctx.beginPath();
  ctx.arc(spot.x, spot.y - 7, ballRadius * .78, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff8df';
  ctx.beginPath();
  ctx.arc(spot.x - 2, spot.y - 10, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function mountPong(root, { players, style, developer, onFinish }) {
  const { state, step } = createPong();
  const court = root.querySelector('canvas');
  const ctx = court.getContext('2d');
  const models = [...root.querySelectorAll('.pong-model')];
  const previews = models.map((model, index) => {
    return mountPreview(model, { ...players[index], color: style.players[index] }, {
      stage: false, angle: index === 0 ? .98 : -.46, pongSide: index === 0 ? 1 : -1,
    });
  });
  const runners = state.paddles.map(({ y }) => ({ y, phase: 0 }));
  const scores = [...root.querySelectorAll('[data-score]')];
  const status = root.querySelector('[data-serve]');
  const axes = [0, 0];
  const keys = new Set();
  let frameId;
  let lastTime;
  let accumulated = 0;
  let finished = false;

  root.querySelectorAll('[data-pong-player]').forEach((label, index) => {
    label.textContent = players[index].name;
    label.parentElement.style.setProperty('--score-color', style.players[index]);
  });

  function render() {
    drawCourt(ctx, state, style);
    state.paddles.forEach((paddle, index) => {
      const runner = runners[index];
      runner.phase += (paddle.y - runner.y) / strideDistance * Math.PI * 2;
      runner.y = paddle.y;
      const handle = projection.point(paddleHandleX(index), paddle.y);
      models[index].style.left = `${100 * handle.x / field.width}%`;
      models[index].style.top = `${100 * (handle.y - 7) / field.height}%`;
      previews[index].setRunPose(runner.phase, paddle.velocity / field.paddleSpeed);
      const points = String(state.score[index]);
      if (scores[index].textContent !== points) scores[index].textContent = points;
    });
    const text = state.serveTime > 0 ? 'Serwis' : '';
    if (status.textContent !== text) status.textContent = text;
  }

  function tick(now) {
    if (finished || pauseMenu.paused) return;
    accumulated += Math.min(.055, (now - (lastTime ?? now)) / 1000);
    lastTime = now;
    const keyboardAxis = Number(keys.has('ArrowDown') || keys.has('KeyS')) -
      Number(keys.has('ArrowUp') || keys.has('KeyW'));
    const input = [developer ? keyboardAxis || axes[0] : axes[0], axes[1]];
    while (accumulated >= stepTime) {
      step(stepTime, input);
      accumulated -= stepTime;
    }
    render();
    if (state.winner !== null) finish(state.winner);
    else frameId = requestAnimationFrame(tick);
  }

  function finish(winner, forfeited = null) {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(frameId);
    onFinish({ winner, score: [...state.score], forfeited });
  }

  const pauseMenu = mountMatchPause(root, {
    players,
    onPause() {
      cancelAnimationFrame(frameId);
      keys.clear();
    },
    onResume() {
      lastTime = undefined;
      accumulated = 0;
      frameId = requestAnimationFrame(tick);
    },
    onForfeit(index) { finish(1 - index, index); },
  });

  function keydown(event) {
    if (!developer || event.altKey || event.ctrlKey || event.metaKey) return;
    if (pauseMenu.paused) {
      const keysToCommands = { ArrowUp: 'up', ArrowDown: 'down', Enter: 'confirm', Escape: 'back', KeyP: 'start' };
      const action = keysToCommands[event.code];
      if (!action) return;
      event.preventDefault();
      if (!event.repeat || action === 'up' || action === 'down') pauseMenu.command(0, action);
    } else if (movementKeys.has(event.code)) {
      event.preventDefault();
      keys.add(event.code);
    } else if (event.code === 'Escape' || event.code === 'KeyP') {
      event.preventDefault();
      if (!event.repeat) pauseMenu.command(0, 'start');
    }
  }

  const events = new AbortController();
  const options = { signal: events.signal };
  window.addEventListener('keydown', keydown, options);
  window.addEventListener('keyup', event => keys.delete(event.code), options);
  window.addEventListener('blur', () => keys.clear(), options);
  render();
  frameId = requestAnimationFrame(tick);
  return {
    command: pauseMenu.command,
    setAxes(next) { axes[0] = next[0]; axes[1] = next[1]; },
    dispose() {
      finished = true;
      cancelAnimationFrame(frameId);
      events.abort();
      pauseMenu.dispose();
      previews.forEach(preview => preview.dispose());
    },
  };
}
