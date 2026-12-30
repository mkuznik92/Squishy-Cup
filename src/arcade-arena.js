import { approach, avatar, bump, circle, clamp, field, leader, line, platform, randomItem, rounded, steer, text, topBody, versus } from './arcade-core.js';

const center = { x: field.width / 2, y: field.height / 2 + 18 };
const bodies = (offset = 120, y = center.y) => [topBody(center.x - offset, y, 0), topBody(center.x + offset, y, 1)];
const positionText = (index, label) => `P${index + 1} · ${label}`;

export function createSumo() {
  const initialRadius = 250;
  const meltAfter = 10;
  const state = { time: 0, radius: initialRadius, players: bodies(99), result: null };
  return {
    state,
    step(dt, input) {
      if (state.result) return;
      state.time += dt;
      state.radius = Math.max(43, initialRadius - Math.max(0, state.time - meltAfter) * 4.2);
      state.players.forEach((player, index) => {
        player.cool = Math.max(0, player.cool - dt);
        player.dashTime = Math.max(0, player.dashTime - dt);
        const keys = input[index];
        if (keys.dash && !player.cool) {
          const length = Math.hypot(keys.x, keys.y);
          player.vx = (length > .1 ? keys.x / length : player.face) * 730;
          player.vy = (length > .1 ? keys.y / length : 0) * 730;
          player.dashTime = .22;
          player.cool = 1.06;
        }
        if (player.dashTime > 0) {
          player.x += player.vx * dt;
          player.y += player.vy * dt;
        } else steer(player, keys, dt, 280, 955);
      });
      const [a, b] = state.players;
      const hit = bump(a, b, 48, .82);
      if (hit && a.dashTime !== b.dashTime) {
        const attacker = a.dashTime > b.dashTime ? a : b;
        const defender = attacker === a ? b : a;
        const dx = defender.x - attacker.x, dy = defender.y - attacker.y;
        const distance = Math.hypot(dx, dy) || 1;
        defender.vx += 275 * dx / distance;
        defender.vy += 275 * dy / distance;
        attacker.dashTime = 0;
      }
      const distance = state.players.map(player => Math.hypot(player.x - center.x, player.y - center.y));
      const outside = distance.map(d => d > state.radius + 9);
      if (outside.some(Boolean)) {
        const winner = outside[0] && outside[1] ? leader(-distance[0], -distance[1]) : outside[0] ? 1 : 0;
        state.result = versus(winner, outside.map(value => Number(!value)), 'Utrzymanie na krze');
      }
    },
    hud() {
      return { label: 'Topniejąca kra', status: state.time < meltAfter ? `Lód topnieje za ${Math.ceil(meltAfter - state.time)} s` : 'Lód topnieje', players: state.players.map(p => ({ score: p.cool ? 'Ładowanie' : 'Szarża gotowa', meter: 100 * (1 - p.cool / 1.06) })) };
    },
    draw(ctx, style, kits) {
      circle(ctx, center.x, center.y + 12, state.radius + 2, style.edge);
      circle(ctx, center.x, center.y, state.radius, '#dff7f9');
      circle(ctx, center.x, center.y, Math.max(4, state.radius - 9), '#b7e5ef');
      ctx.save();
      ctx.beginPath(); ctx.arc(center.x, center.y, Math.max(4, state.radius - 7), 0, Math.PI * 2); ctx.clip();
      for (let i = 0; i < 4; i++) {
        const x = center.x - 115 + i * 70;
        line(ctx, x - 34, center.y - 132, x, center.y - 14, 2, '#72b6ce91');
        line(ctx, x, center.y - 14, x - 18, center.y + 110, 2, '#72b6ce91');
      }
      ctx.restore();
      state.players.forEach((player, i) => avatar(ctx, player, kits[i], { time: state.time }));
    },
  };
}

const hideouts = [
  { x: 300, y: 145, w: 142, h: 78 }, { x: 655, y: 145, w: 142, h: 78 },
  { x: 495, y: 281, w: 116, h: 83 }, { x: 272, y: 405, w: 127, h: 63 },
  { x: 697, y: 405, w: 127, h: 63 },
];

function avoidBox(player, before, box) {
  const radius = 19;
  if (player.x < box.x - radius || player.x > box.x + box.w + radius || player.y < box.y - radius || player.y > box.y + box.h + radius) return;
  if (before.x <= box.x - radius) {
    player.x = box.x - radius; player.vx = 0;
  } else if (before.x >= box.x + box.w + radius) {
    player.x = box.x + box.w + radius; player.vx = 0;
  } else if (before.y < box.y) {
    player.y = box.y - radius; player.vy = 0;
  } else {
    player.y = box.y + box.h + radius; player.vy = 0;
  }
}

function bound(player, margin = 31) {
  player.x = clamp(player.x, margin, field.width - margin);
  player.y = clamp(player.y, margin + 43, field.height - margin);
}

export function createPotato({ random = Math.random } = {}) {
  const carrier = random() < .5 ? 0 : 1;
  const fuseDuration = () => 10 + 10 * random();
  const total = fuseDuration();
  const state = { time: 0, players: bodies(300), carrier, fuse: total, total, lock: .65, points: [0, 0], burst: 0, handoff: 0, result: null };
  return {
    state,
    step(dt, input) {
      if (state.result) return;
      state.time += dt;
      state.handoff = Math.max(0, state.handoff - dt);
      if (state.burst > 0) {
        state.burst = Math.max(0, state.burst - dt);
        if (!state.burst) {
          state.players = bodies(300);
          state.total = fuseDuration();
          state.fuse = state.total;
          state.lock = .65;
        }
        return;
      }
      state.lock = Math.max(0, state.lock - dt);
      state.players.forEach((player, i) => {
        const before = { x: player.x, y: player.y };
        steer(player, input[i], dt, state.carrier === i ? 320 : 284);
        bound(player);
        hideouts.forEach(box => avoidBox(player, before, box));
      });
      if (bump(...state.players, 42, .25) && !state.lock) {
        state.carrier = 1 - state.carrier;
        state.lock = .75;
        state.handoff = .36;
      }
      state.fuse -= dt;
      if (state.fuse <= 0) {
        const winner = 1 - state.carrier;
        if (++state.points[winner] >= 5) state.result = versus(winner, state.points, 'Punkty');
        else state.burst = .52;
      }
    },
    hud() {
      return { label: 'Do 5 punktów', status: state.burst ? 'BUM!' : '', players: state.points.map((score, i) => ({ score, detail: i === state.carrier ? 'Ma bombę' : 'Ucieka' })) };
    },
    draw(ctx, style, kits, motion) {
      rounded(ctx, 22, 38, field.width - 44, field.height - 60, 16, '#241a3e45');
      hideouts.forEach(box => {
        rounded(ctx, box.x + 7, box.y + 9, box.w, box.h, 12, '#23173256');
        rounded(ctx, box.x, box.y, box.w, box.h, 12, style.edge);
        rounded(ctx, box.x + 4, box.y + 3, box.w - 8, 8, 5, style.line);
      });
      state.players.forEach((player, i) => avatar(ctx, player, kits[i], { time: state.time }));
      const player = state.players[state.carrier];
      const x = player.x;
      const y = player.y - 77;
      if (state.burst) {
        const progress = 1 - state.burst / .52;
        ctx.globalAlpha = 1 - progress;
        circle(ctx, x, y + 18, 30 + progress * 77, '#ff9468a8');
        circle(ctx, x, y + 18, 22 + progress * 51, '#ffe49a');
        for (let i = 0; i < 12; i++) {
          const angle = i * Math.PI / 6;
          const distance = (motion ? 36 + progress * (66 + i % 3 * 13) : 48);
          circle(ctx, x + Math.cos(angle) * distance, y + 18 + Math.sin(angle) * distance, 5 + i % 4, i % 2 ? '#f5ae72' : '#fff3b7');
        }
        ctx.globalAlpha = 1;
      } else {
        const remaining = clamp(state.fuse / state.total, 0, 1);
        const urgency = (1 - remaining) ** 2;
        const pulse = motion ? Math.abs(Math.sin(state.time * (4 + 19 * urgency))) : .42;
        const radius = 13 + pulse * (1 + urgency * 3);
        if (state.handoff > 0) {
          ctx.globalAlpha = state.handoff * 2;
          circle(ctx, x, y, 35 - state.handoff * 43, '#fff3a7');
          ctx.globalAlpha = 1;
        }
        circle(ctx, x, y, radius + 4 + pulse * 8 * urgency, urgency > .65 ? '#ff725fb0' : '#ffba7560');
        circle(ctx, x, y, radius, '#2b203c');
        circle(ctx, x - 4, y - 4, 4, urgency > .65 ? '#ffa570' : '#aa90bc');
        line(ctx, x + 5, y - 10, x + 10, y - 16, 5, '#d78761');
        const sparkX = x + 10 + 29 * remaining;
        const sparkY = y - 16 - 16 * remaining;
        ctx.strokeStyle = '#ffd792';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 10, y - 16);
        ctx.quadraticCurveTo(x + 10 + 6 * remaining, y - 12 - 23 * remaining, sparkX, sparkY);
        ctx.stroke();
        circle(ctx, sparkX, sparkY, 2 + pulse * 3, '#fff3a3');
        if (motion) {
          for (let i = 1; i < 4; i++) {
            const spread = ((state.time * (20 + 30 * urgency) + i * 7) % 17);
            ctx.globalAlpha = 1 - spread / 18;
            circle(ctx, sparkX + Math.sin(i * 3) * spread * .58, sparkY - spread, 1.5, '#ff9d67');
          }
          ctx.globalAlpha = 1;
        }
      }
    },
  };
}

const paint = { x: 66, y: 62, cols: 22, rows: 11, tile: 44 };
const cellCenter = (x, y) => ({ x: paint.x + x * paint.tile + paint.tile / 2, y: paint.y + y * paint.tile + paint.tile / 2 });

export function createPaint({ random = Math.random } = {}) {
  const state = {
    time: 0, remaining: 30, players: bodies(287), cells: new Int8Array(paint.cols * paint.rows).fill(-1),
    power: null, nextPower: 5, wide: [0, 0], flash: null, score: [0, 0], result: null,
  };
  function tint(x, y, radius, index) {
    for (let row = 0; row < paint.rows; row++) for (let col = 0; col < paint.cols; col++) {
      const center = cellCenter(col, row);
      if (Math.hypot(x - center.x, y - center.y) <= radius) state.cells[row * paint.cols + col] = index;
    }
  }
  return {
    state,
    step(dt, input) {
      if (state.result) return;
      state.time += dt;
      state.remaining = Math.max(0, state.remaining - dt);
      if (state.time >= state.nextPower) {
        state.power = { ...cellCenter(2 + Math.floor(random() * 18), 1 + Math.floor(random() * 9)), type: random() < .5 ? 'wide' : 'burst' };
        state.nextPower += 5;
      }
      if (state.flash) {
        state.flash.life -= dt;
        if (state.flash.life <= 0) state.flash = null;
      }
      state.players.forEach((player, index) => {
        steer(player, input[index], dt, 295, 1540);
        player.x = clamp(player.x, paint.x + 12, paint.x + paint.cols * paint.tile - 12);
        player.y = clamp(player.y, paint.y + 12, paint.y + paint.rows * paint.tile - 12);
        state.wide[index] = Math.max(0, state.wide[index] - dt);
      });
      for (let row = 0; row < paint.rows; row++) for (let col = 0; col < paint.cols; col++) {
        const center = cellCenter(col, row);
        const distances = state.players.map(player => Math.hypot(player.x - center.x, player.y - center.y));
        const active = distances.map((distance, i) => distance <= (state.wide[i] ? 77 : paint.tile * .72));
        if (active.some(Boolean)) {
          const tileOwner = active[0] && active[1] ? leader(-distances[0], -distances[1]) : active[0] ? 0 : 1;
          if (tileOwner !== null) state.cells[row * paint.cols + col] = tileOwner;
        }
      }
      if (state.power) {
        const { x, y, type } = state.power;
        const player = state.players.find(p => Math.hypot(p.x - x, p.y - y) < 34);
        if (player) {
          if (type === 'wide') state.wide[player.index] = 4;
          else {
            tint(x, y, 122, player.index);
            state.flash = { x, y, life: .42, index: player.index };
          }
          state.power = null;
        }
      }
      state.score.fill(0);
      for (const cell of state.cells) if (cell >= 0) state.score[cell]++;
      if (state.remaining <= 0) state.result = versus(leader(...state.score), state.score, 'Pomalowane kafelki');
    },
    hud() { return { label: 'Pomalowane kafelki', status: `${Math.ceil(state.remaining)} s`, players: state.score.map((score, i) => ({ score, detail: state.wide[i] ? 'Szeroki ślad' : '' })) }; },
    draw(ctx, style, kits) {
      for (let row = 0; row < paint.rows; row++) for (let col = 0; col < paint.cols; col++) {
        const id = state.cells[row * paint.cols + col];
        rounded(ctx, paint.x + col * paint.tile, paint.y + row * paint.tile, paint.tile - 3, paint.tile - 3, 5, id < 0 ? '#fff7ed' : style.players[id]);
      }
      if (state.flash) {
        ctx.globalAlpha = state.flash.life * 1.5;
        circle(ctx, state.flash.x, state.flash.y, 122 * (1 - state.flash.life * .9), kits[state.flash.index].color);
        ctx.globalAlpha = 1;
      }
      if (state.power) {
        const { x, y, type } = state.power;
        circle(ctx, x, y, 19, '#352443');
        if (type === 'wide') {
          rounded(ctx, x - 8, y - 10, 16, 20, 3, '#fcdb83');
          line(ctx, x - 9, y - 7, x + 9, y - 7, 3, '#fff6db');
        } else text(ctx, '✦', x, y, '#fcdb83', 26);
      }
      state.players.forEach((player, i) => avatar(ctx, player, kits[i], { time: state.time }));
    },
  };
}

export function createLights({ random = Math.random } = {}) {
  const start = 58, finish = 1041;
  const state = { time: 0, green: true, phaseTime: 2.3, redTime: 0, players: [0, 1].map(i => ({ ...topBody(start, i ? 445 : 304, i), frozen: 0 })), result: null };
  return {
    state,
    step(dt, input) {
      if (state.result) return;
      state.time += dt;
      state.phaseTime -= dt;
      if (state.phaseTime <= 0) {
        state.green = !state.green;
        state.phaseTime = state.green ? 1.6 + 1.7 * random() : 1.35 + random();
        state.redTime = 0;
      }
      if (!state.green) state.redTime += dt;
      const crossings = [Infinity, Infinity];
      state.players.forEach((player, i) => {
        player.frozen = Math.max(0, player.frozen - dt);
        if (player.frozen) return;
        const steerX = input[i].x;
        player.vx = approach(player.vx, steerX * 211, (steerX ? 605 : 930) * dt);
        if (!state.green && state.redTime > .17 && (Math.abs(player.vx) > 42 || Math.abs(steerX) > .22)) {
          player.frozen = 2;
          player.vx = 0;
          return;
        }
        const previous = player.x;
        player.x = clamp(player.x + player.vx * dt, start, finish);
        if (state.green && player.x >= finish && player.vx > 0) crossings[i] = (finish - previous) / player.vx;
      });
      if (crossings.some(Number.isFinite)) {
        const score = state.players.map(p => Math.floor((p.x - start) / (finish - start) * 100));
        const winner = Math.abs(crossings[0] - crossings[1]) < .001 ? null : crossings[0] < crossings[1] ? 0 : 1;
        state.result = versus(winner, score, 'Dystans do mety (%)');
      }
    },
    hud() {
      return {
        label: 'Do prawej mety', status: state.green ? 'ZIELONE · BIEGNIJ' : 'CZERWONE · STOP',
        players: state.players.map(p => ({ score: p.frozen ? `${p.frozen.toFixed(1)} s` : `${Math.floor((p.x - start) / (finish - start) * 100)}%` })),
      };
    },
    draw(ctx, style, kits) {
      const color = state.green ? '#73f1b1' : '#ff797e';
      rounded(ctx, 28, 207, 1044, 279, 16, '#241a3e68');
      rounded(ctx, 28, 202, 1044, 278, 16, style.edge);
      rounded(ctx, 33, 210, 1034, 131, 12, '#fff8f012');
      rounded(ctx, 33, 348, 1034, 124, 12, '#fff8f012');
      for (let x = start + 35; x < finish - 20; x += 76) {
        line(ctx, x, 341, x + 30, 341, 3, '#fff9ed57');
        line(ctx, x, 472, x + 12, 472, 2, '#fff9ed40');
      }
      line(ctx, start, 218, start, 470, 9, '#fff7e2');
      for (let y = 218; y < 470; y += 14) rounded(ctx, finish - 5, y, 11, 12, 1, '#fff7e2');
      rounded(ctx, center.x - 95, 55, 190, 86, 17, '#2b2140');
      circle(ctx, center.x - 40, 98, 25, state.green ? '#745365' : color);
      circle(ctx, center.x + 40, 98, 25, state.green ? color : '#455b62');
      state.players.forEach((player, i) => {
        if (player.frozen) circle(ctx, player.x, player.y - 25, 38, '#b8e4ff8e');
        avatar(ctx, player, kits[i], { time: state.time });
      });
    },
  };
}

export function createTug({ random = Math.random } = {}) {
  const state = { time: 0, rope: 0, velocity: 0, pulls: [0, 0], warning: 4.5, release: 0, slip: [0, 0], result: null };
  const limit = 246;
  return {
    state,
    step(dt, input) {
      if (state.result) return;
      state.time += dt;
      if (state.release > 0) state.release = Math.max(0, state.release - dt);
      else {
        state.warning -= dt;
        if (state.warning <= 0) {
          state.release = 1.15;
          state.warning = 4.3 + random() * 2.1;
        }
      }
      state.slip = state.slip.map(value => Math.max(0, value - dt));
      input.forEach((keys, index) => {
        if (!keys.action) return;
        const direction = index ? 1 : -1;
        if (state.release > 0) {
          state.velocity -= direction * 225;
          state.slip[index] = .42;
        } else {
          state.pulls[index]++;
          state.velocity += direction * 110;
        }
      });
      state.velocity -= (state.velocity * 3.1 + state.rope * .18) * dt;
      state.velocity = clamp(state.velocity, -520, 520);
      state.rope += state.velocity * dt;
      if (Math.abs(state.rope) >= limit) state.result = versus(state.rope < 0 ? 0 : 1, state.pulls, 'Udane pociągnięcia');
    },
    hud() {
      return { label: 'Jeden przycisk', status: state.release > 0 ? 'PUŚĆ!' : 'CIĄGNIJ!', players: state.pulls.map((score, i) => ({ score, detail: state.slip[i] ? 'Poślizg' : '' })) };
    },
    draw(ctx, style, kits) {
      const y = 336;
      platform(ctx, { x: 30, y: 375, w: 456, h: 38 }, style);
      platform(ctx, { x: 614, y: 375, w: 456, h: 38 }, style);
      rounded(ctx, 486, 397, 128, 120, 10, '#ab7bea66');
      const xx = center.x + state.rope;
      const left = xx - 308, right = xx + 308;
      if (!state.release) {
        line(ctx, left + 13, y, right - 13, y, 9, '#774d49');
        line(ctx, left + 13, y - 2, right - 13, y - 2, 4, '#ffd8a4');
        circle(ctx, xx, y, 9, '#ff8869');
      } else {
        line(ctx, left + 15, y, xx - 22, y + 23, 5, '#ffc58f');
        line(ctx, xx + 22, y + 23, right - 15, y, 5, '#ffc58f');
      }
      avatar(ctx, { x: left, y: 375 + state.slip[0] * 20, face: 1, swing: .2, vx: state.velocity }, kits[0], { time: state.time });
      avatar(ctx, { x: right, y: 375 + state.slip[1] * 20, face: -1, swing: .2, vx: state.velocity }, kits[1], { time: state.time });
      line(ctx, center.x - limit, 150, center.x + limit, 150, 8, '#251834');
      line(ctx, center.x, 138, center.x, 162, 3, '#fff2d6');
      circle(ctx, clamp(xx, center.x - limit, center.x + limit), 150, 12, state.release ? '#ff8c77' : '#ffd17c');
    },
  };
}
