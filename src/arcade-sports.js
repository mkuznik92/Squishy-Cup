import { approach, avatar, circle, clamp, field, line, rounded, steer, text, topBody, versus } from './arcade-core.js';

const volley = { left: 47, right: 1053, floor: 506, net: 550, netTop: 347, ball: 15 };

function drawServeWheel(ctx, state, style, motion) {
  const x = field.width / 2, y = field.height / 2 - 46;
  const radius = 87;
  const progress = clamp(state.time / 2.35, 0, 1);
  const target = 6 * Math.PI + state.server * Math.PI;
  const rotation = motion ? target * (1 - (1 - progress) ** 3) : target;
  circle(ctx, x + 3, y + 7, radius + 7, '#22182d83');
  circle(ctx, x, y, radius + 5, '#fff0d4');
  style.players.forEach((color, player) => {
    const start = rotation + Math.PI * (player - 1);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, radius, start, start + Math.PI);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    const angle = start + Math.PI / 2;
    text(ctx, `P${player + 1}`, x + Math.cos(angle) * 55, y + Math.sin(angle) * 55, '#271a35', 25);
  });
  circle(ctx, x, y, 15, '#433957');
  ctx.beginPath();
  ctx.moveTo(x - 10, y - radius - 14);
  ctx.lineTo(x + 10, y - radius - 14);
  ctx.lineTo(x, y - radius + 10);
  ctx.fillStyle = '#fff4db';
  ctx.fill();
}

export function createVolleyball({ random = Math.random, developer = false } = {}) {
  const { left, right, floor, net, netTop, ball: radius } = volley;
  const players = [0, 1].map(index => ({ x: index ? 796 : 304, y: floor, vx: 0, vy: 0, face: index ? -1 : 1, index, grounded: true, bumpAnimation: 0 }));
  const state = {
    players, time: 0, score: [0, 0], ball: {}, server: random() < .5 ? 0 : 1, wheelTime: 2.55, waitingServe: true, result: null,
  };

  function holdBall() {
    const server = players[state.server];
    Object.assign(state.ball, { x: server.x + server.face * 24, y: server.y - 65, vx: 0, vy: 0, lock: 0 });
  }
  holdBall();

  return {
    state,
    step(dt, input) {
      if (state.result) return;
      state.time += dt;
      if (state.wheelTime > 0) {
        state.wheelTime = Math.max(0, state.wheelTime - dt);
        return;
      }
      players.forEach((player, index) => {
        player.bumpAnimation = Math.max(0, player.bumpAnimation - dt);
        player.vx = approach(player.vx, input[index].x * 330, 1860 * dt);
        if (input[index].action && player.grounded) player.vy = -585;
        player.vy += 1110 * dt;
        player.y = Math.min(floor, player.y + player.vy * dt);
        player.grounded = player.y === floor;
        if (player.grounded) player.vy = 0;
        player.x = clamp(player.x + player.vx * dt, index ? net + 26 : left + 22, index ? right - 22 : net - 26);
      });
      if (state.waitingServe) {
        holdBall();
        if (input[state.server].attack || (developer && state.server === 1 && input[0].attack)) {
          const player = players[state.server];
          state.waitingServe = false;
          player.bumpAnimation = .36;
          Object.assign(state.ball, { vx: player.face * 408 + player.vx * .26, vy: -471, lock: .24 });
        }
        return;
      }
      const ball = state.ball;
      const previousX = ball.x;
      const previousY = ball.y;
      ball.lock = Math.max(0, ball.lock - dt);
      ball.vy += 630 * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      if (ball.x < left + radius || ball.x > right - radius) {
        ball.x = clamp(ball.x, left + radius, right - radius);
        ball.vx *= -.92;
      }
      if (ball.y < radius + 12) {
        ball.y = radius + 12;
        ball.vy = Math.abs(ball.vy) * .68;
      }

      if (Math.abs(ball.x - net) < radius + 8 && ball.y + radius > netTop) {
        if (previousY + radius <= netTop && ball.vy > 0) {
          ball.y = netTop - radius;
          ball.vy = -Math.max(145, ball.vy * .70);
        } else {
          const side = previousX < net ? -1 : 1;
          ball.x = net + side * (radius + 8);
          ball.vx = side * Math.max(105, Math.abs(ball.vx) * .82);
        }
      }

      for (const player of players) {
        if (ball.lock > 0) break;
        const dx = ball.x - player.x;
        const dy = ball.y - (player.y - 41);
        const separation = 29 + radius;
        if (Math.hypot(dx, dy) >= separation) continue;
        const toward = player.index ? -1 : 1;
        const aim = clamp(dx / separation, -1, 1);
        player.bumpAnimation = .36;
        ball.x = player.x + aim * 26;
        ball.y = player.y - 41 - separation;
        ball.vx = clamp(toward * 110 + aim * 325 + player.vx * .53, -610, 610);
        ball.vy = -clamp(440 - player.vy * .25, 365, 660);
        ball.lock = .21;
      }
      if (ball.y + radius >= floor) {
        const winner = ball.x < net ? 1 : 0;
        state.score[winner]++;
        if (state.score[winner] >= 11) state.result = versus(winner, state.score, 'Punkty');
        else {
          state.server = winner;
          state.waitingServe = true;
          holdBall();
        }
      }
    },
    hud() {
      const status = state.wheelTime ? 'Losowanie zagrywki' : state.waitingServe ? `P${state.server + 1} · zagrywka: ${developer ? 'F' : 'X'}` : '';
      return { label: 'Do 11 punktów', status, players: state.score.map(score => ({ score })) };
    },
    draw(ctx, style, kits, motion) {
      rounded(ctx, left, floor, right - left, 45, 10, '#21172e63');
      rounded(ctx, left, floor - 2, right - left, 38, 10, style.edge);
      line(ctx, left + 7, floor, right - 7, floor, 7, style.line);
      for (const side of [left, right]) {
        rounded(ctx, side - 6, 20, 15, floor - 20, 6, style.edge);
        rounded(ctx, side - 5, 23, 4, floor - 27, 2, '#fff2f177');
      }
      rounded(ctx, net - 8, netTop, 16, floor - netTop, 5, style.edge);
      for (let y = netTop; y < floor; y += 14) line(ctx, net - 7, y, net + 7, y, 2, '#fff3ee80');
      rounded(ctx, net - 10, netTop, 20, 7, 4, '#fff6db');
      players.forEach((player, i) => {
        avatar(ctx, player, kits[i], { time: state.time });
        if (player.bumpAnimation > .22 && motion) {
          const y = player.y - 66 - (1 - player.bumpAnimation / .36) * 22;
          line(ctx, player.x - 20, y + 5, player.x - 29, y - 1, 3, '#fff4e69a');
          line(ctx, player.x + 20, y + 5, player.x + 29, y - 1, 3, '#fff4e69a');
        }
      });
      if (state.wheelTime) drawServeWheel(ctx, state, style, motion);
      else {
        circle(ctx, state.ball.x, state.ball.y, radius, style.ball);
        circle(ctx, state.ball.x - 4, state.ball.y - 5, 5, '#fffbea');
      }
    },
  };
}

const square = 610;
export const squashProjection = (x, z, height = 0) => ({
  x: 550 + (x - square / 2) * .91 - (z - square / 2) * .52,
  y: 357 + (x - square / 2) * .30 + (z - square / 2) * .32 - height,
});

function polygon(ctx, points, fill, stroke) {
  ctx.beginPath();
  points.forEach(({ x, y }, i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

export function createSquash() {
  const players = [topBody(242, 392, 0), topBody(401, 414, 1)];
  const state = {
    players, time: 0, turn: 0, outgoing: false, bounces: 0, combo: 0, serve: .8,
    ball: { x: 242, z: 207, h: 68, vx: 28, vz: 285, vh: 37, lock: 0 }, trails: [], result: null,
  };
  const lost = winner => { state.result = versus(winner, [Number(winner === 0), Number(winner === 1)], 'Wygrana wymiana'); };
  return {
    state,
    step(dt, input) {
      if (state.result) return;
      state.time += dt;
      players.forEach((player, i) => {
        steer(player, input[i], dt, 345, 1600);
        player.x = clamp(player.x, 23, square - 23);
        player.y = clamp(player.y, 26, square - 23);
        player.swing = Math.max(0, (player.swing ?? 0) - dt);
      });
      if (state.serve > 0) {
        state.serve -= dt;
        return;
      }
      const ball = state.ball;
      const striker = players[state.turn];
      ball.lock = Math.max(0, ball.lock - dt);
      const momentum = Math.hypot(striker.vx, striker.vy);
      if (!state.outgoing && !ball.lock && ball.h < 87 && Math.hypot(striker.x - ball.x, striker.y - ball.z) < 44) {
        const intensity = clamp(momentum / 345, 0, 1);
        if (state.combo === 0) state.combo = intensity >= .69 ? 1 : 0;
        else state.combo = intensity >= .43 ? Math.min(5, state.combo + 1) : 0;
        striker.swing = .27;
        state.outgoing = true;
        state.bounces = 0;
        ball.lock = .20;
        ball.z = Math.min(ball.z, striker.y - 10);
        ball.h = Math.max(28, ball.h);
        ball.vz = -(420 + 270 * intensity + 115 * state.combo);
        ball.vx = clamp(striker.vx * .70 + (ball.x - striker.x) * 2.2, -330, 330);
        ball.vh = 176 + 70 * intensity;
      }
      ball.x += ball.vx * dt;
      ball.z += ball.vz * dt;
      ball.vh -= 390 * dt;
      ball.h += ball.vh * dt;

      if (ball.x < 9 || ball.x > square - 9) {
        ball.x = clamp(ball.x, 9, square - 9);
        ball.vx *= -.80;
      }
      if (ball.z < 9) {
        ball.z = 9;
        ball.vz = Math.abs(ball.vz) * .82;
        if (state.outgoing) {
          state.turn = 1 - state.turn;
          state.outgoing = false;
          state.bounces = 0;
        }
      }
      if (ball.z > square - 9) {
        ball.z = square - 9;
        ball.vz = -Math.abs(ball.vz) * .76;
      }
      if (ball.h <= 9 && ball.vh < 0) {
        ball.h = 9;
        ball.vh = Math.max(104, -ball.vh * .75);
        state.bounces++;
        if (state.bounces >= 2) lost(1 - state.turn);
      }
      if (state.combo) {
        state.trails.unshift({ x: ball.x, z: ball.z, h: ball.h });
        if (state.trails.length > 23) state.trails.pop();
      } else state.trails.length = 0;
    },
    hud() {
      const status = state.serve > 0 ? 'Zagrywka' : state.outgoing
        ? `P${state.turn + 1} · piłka do przedniej ściany` : `P${state.turn + 1} odbiera · odbicia od ziemi ${state.bounces}/2`;
      return { label: 'Jedna wymiana', status, players: players.map((_, i) => ({ score: i === state.turn ? 'Gra' : 'Czeka', detail: state.combo ? `Seria ${state.combo}` : '' })) };
    },
    draw(ctx, style, kits, motion) {
      const p = squashProjection;
      const a = p(0, 0), b = p(square, 0), c = p(square, square), d = p(0, square);
      polygon(ctx, [a, b, c, d], style.edge, style.line);
      const topA = p(0, 0, 153), topB = p(square, 0, 153);
      polygon(ctx, [topA, topB, b, a], style.arena, style.line);
      const wallMarkA = p(18, 0, 62), wallMarkB = p(square - 18, 0, 62);
      line(ctx, wallMarkA.x, wallMarkA.y, wallMarkB.x, wallMarkB.y, 4, style.ball);
      const wallCenter = p(square / 2, 0, 103);
      text(ctx, 'PRZEDNIA ŚCIANA', wallCenter.x, wallCenter.y, style.line, 18);
      const middleA = p(0, square / 2), middleB = p(square, square / 2);
      line(ctx, middleA.x, middleA.y, middleB.x, middleB.y, 2, '#fff5e877');
      const { ball } = state;
      const shadow = p(ball.x, ball.z);
      circle(ctx, shadow.x, shadow.y, 7, '#21172eb8');
      if (motion && state.combo) {
        const power = state.combo;
        const count = Math.min(state.trails.length, 6 + power * 3);
        for (let i = count - 1; i > 0; i--) {
          const old = state.trails[i], next = state.trails[i - 1];
          const aa = p(old.x, old.z, old.h), bb = p(next.x, next.z, next.h);
          ctx.globalAlpha = (1 - i / count) * .75;
          const flames = ['#ffd386','#ff9965','#ff6854'];
          line(ctx, aa.x, aa.y, bb.x, bb.y, power < 3 ? 2 + power : 4 + power - i / count * 2, power < 3 ? style.line : flames[power - 3]);
          if (power >= 3 && i % 3 === 0) circle(ctx, aa.x, aa.y - i * .33, (power - 1) * (1 - i / count) + 2, flames[power - 3]);
        }
        ctx.globalAlpha = 1;
      }
      const visibleBall = p(ball.x, ball.z, ball.h);
      const sprites = players.map(player => ({ depth: player.x + player.y, player }));
      sprites.push({ depth: ball.x + ball.z });
      sprites.sort((a, b) => a.depth - b.depth).forEach(({ player }) => {
        if (!player) {
          if (state.combo >= 3) circle(ctx, visibleBall.x, visibleBall.y, 8 + state.combo, '#ff8958');
          circle(ctx, visibleBall.x, visibleBall.y, 7, style.ball);
          return;
        }
        const foot = p(player.x, player.y);
        avatar(ctx, { ...player, x: foot.x, y: foot.y }, kits[player.index], { size: .76, time: state.time });
        const angle = player.swing ? -.10 - player.swing * 9 : -.85;
        const handX = foot.x + player.face * 13, handY = foot.y - 23;
        const x = handX + Math.cos(angle) * 25 * player.face, y = handY + Math.sin(angle) * 25;
        line(ctx, handX, handY, x, y, 3.5, style.line);
        circle(ctx, x, y, 7, kits[player.index].color);
        circle(ctx, x, y, 4, '#fff9e584');
      });
    },
  };
}
