import { mountMatchPause } from './match-pause.js';
import { createRace, idleDrive, stepTime } from './race-physics.js';
import { raceField } from './race-tracks.js';

import { isometricProjection, paintDeck } from './isometric.js';
import { mountRaceModels } from './race-models.js';

const driveKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
const environments = {
  arcade: { ground: ['#a18ceb', '#6753a9'], road: ['#42376e', '#352b5e'], canopy: '#90e1c4', crate: '#f0a680', curb: '#c4b5ff' },
  neon: { ground: ['#36254f', '#1d1735'], road: ['#252040', '#1a172e'], canopy: '#3eaaa6', crate: '#a66eeb', curb: '#8773c5' },
  foam: { ground: ['#efbb7f', '#a96f54'], road: ['#694649', '#503642'], canopy: '#509981', crate: '#f2a061', curb: '#ffdab0' },
  metal: { ground: ['#6b8c9b', '#385a69'], road: ['#283e4f', '#233342'], canopy: '#83b494', crate: '#db9a60', curb: '#a1c9d2' },
};

function rounded(ctx, x, y, width, height, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

function routePath(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  points.slice(1).forEach(({ x, y }) => ctx.lineTo(x, y));
  ctx.closePath();
}

function stripe(ctx, width, color) {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function drawProp(ctx, obstacle, palette) {
  const { x, y, radius: r, kind, angle } = obstacle;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (kind === 'tree') {
    rounded(ctx, -r + 4, -r + 5, r * 2, r * 2, r * .8, '#20192c62');
    rounded(ctx, -r * .26, -r * .13, r * .52, r * 1.15, 3, '#743f49');
    rounded(ctx, -r, -r, r * 2, r * 1.75, r * .72, palette.canopy);
    rounded(ctx, -r * .54, -r * .72, r * .90, r * .52, r * .20, '#fbfff84d');
  } else {
    rounded(ctx, -r + 5, -r + 6, r * 2, r * 2, r * .25, '#20192c73');
    rounded(ctx, -r, -r, r * 2, r * 2, r * .22, palette.crate);
    rounded(ctx, -r * .72, -r * .72, r * 1.44, r * .24, 2, '#fff0d37a');
    rounded(ctx, -r * .58, r * .29, r * 1.16, r * .24, 2, '#25172e5e');
  }
  ctx.restore();
}

function drawCheckpoint(ctx, gate, width, number, colors) {
  const edge = width / 2 + 9;
  for (const side of [-1, 1]) {
    const x = gate.x - gate.ty * side * edge;
    const y = gate.y + gate.tx * side * edge;
    const color = colors[side === -1 ? 0 : 1] ?? colors[0] ?? '#fff0cc';
    rounded(ctx, x - 8, y - 6, 19, 19, 4, '#21182d75');
    rounded(ctx, x - 10, y - 10, 20, 20, 4, '#21182d');
    rounded(ctx, x - 8, y - 8, 16, 16, 3, color);
    ctx.fillStyle = '#21182d';
    ctx.font = '800 12px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(number, x, y);
  }
}

function paintCourse(ctx, track, style, drawObstacles) {
  const { width, height } = raceField;
  const palette = environments[style.id];
  const ground = ctx.createLinearGradient(0, 0, width * .8, height);
  ground.addColorStop(0, palette.ground[0]);
  ground.addColorStop(1, palette.ground[1]);
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.globalAlpha = .105;
  for (let y = 33; y < height; y += 37) {
    for (let x = 20 + (y % 3) * 8; x < width; x += 41) {
      rounded(ctx, x, y, 4, 4, 1, style.line);
    }
  }
  ctx.restore();

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  routePath(ctx, track.points);
  stripe(ctx, track.width + 19, '#21172c56');
  stripe(ctx, track.width + 11, palette.curb);
  stripe(ctx, track.width + 1, palette.road[1]);
  const surface = ctx.createLinearGradient(0, 0, width, height);
  surface.addColorStop(0, palette.road[0]);
  surface.addColorStop(1, palette.road[1]);
  stripe(ctx, track.width - 6, surface);
  const finish = track.gates[0];
  ctx.save();
  ctx.translate(finish.x, finish.y);
  ctx.rotate(Math.atan2(finish.ty, finish.tx));
  const size = track.width / 10;
  for (let i = 0; i < 10; i++) {
    for (let row = 0; row < 2; row++) {
      ctx.fillStyle = (i + row) % 2 ? '#f6f1ff' : '#19152b';
      ctx.fillRect((row - 1) * size, i * size - track.width / 2, size+.25, size+.25);
    }
  }
  ctx.restore();

  if (drawObstacles) track.obstacles.forEach(obstacle => drawProp(ctx, obstacle, palette));
}

function drawCar(ctx, car, color, motion, model) {
  const { x, y, angle, speed, boosting, onRoad, impact } = car;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (motion && !onRoad && Math.abs(speed) > 24) {
    ctx.globalAlpha = .62;
    for (let i = 0; i < 4; i++) {
      const along = (i * 13 + Math.abs(x * .17 + y * .21) % 13);
      rounded(ctx, -17 - along, (i % 2 ? 1 : -1) * (8 + i * 2), 8 - i, 5, 2, '#edd4b3');
    }
    ctx.globalAlpha = 1;
  }
  if (boosting) {
    const length = motion ? 19 + 10 * Math.abs(Math.sin(x * .44 + y * .27)) : 20;
    rounded(ctx, -15 - length, -4, length, 8, 4, '#73daf1');
    rounded(ctx, -26, -3, 10, 6, 3, '#fff2a1');
  }
  rounded(ctx, -20 + 4, -11 + 4, 40, 22, 6, '#100d2280');
  if (!model) {
    for (const axle of [-12, 11]) {
      for (const side of [-1, 1]) rounded(ctx, axle - 4, side * 10 - 2, 8, 5, 2, '#181625');
    }
    rounded(ctx, -20, -10, 40, 20, 6, color);
    rounded(ctx, -7, -7, 17, 14, 4, '#242038');
    rounded(ctx, 5, -6, 5, 12, 2, '#a3c6e7');
    rounded(ctx, -15, -6, 7, 12, 2, '#fffbf460');
    rounded(ctx, 17, -7, 3, 4, 1, '#fff6c2');
    rounded(ctx, 17, 3, 3, 4, 1, '#fff6c2');
    rounded(ctx, -20, -7, 3, 4, 1, '#ff7281');
    rounded(ctx, -20, 3, 3, 4, 1, '#ff7281');
  }
  if (impact > 0) {
    ctx.globalAlpha = impact * 3;
    rounded(ctx, -22, -13, 43, 26, 6, '#fff4af69');
  }
  ctx.restore();

}

export function mountRace(root, { players, track, style, developer, onFinish }) {
  const { state, step } = createRace(track);
  const board = root.querySelector('.race-stage');
  const surface = board.querySelector('canvas').getContext('2d');
  const projection = isometricProjection(raceField.width, raceField.height);
  const models = mountRaceModels(board, track, style, environments[style.id], projection);
  const course = document.createElement('canvas');
  course.width = raceField.width;
  course.height = raceField.height;
  paintCourse(course.getContext('2d'), track, style, !models);
  const hud = [...root.querySelectorAll('[data-race-driver]')];
  const countdown = root.querySelector('[data-race-countdown]');
  const keys = new Set();
  const events = new AbortController();
  const options = { signal: events.signal };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let padInputs = [idleDrive, idleDrive];
  let frameId;
  let lastTime;
  let accumulated = 0;
  let finished = false;

  hud.forEach((card, index) => {
    card.style.setProperty('--driver-color', style.players[index]);
    card.querySelector('[data-race-name]').textContent = players[index].name;
  });
  const displays = hud.map(card => ({
    lap: card.querySelector('[data-race-lap]'),
    meter: card.querySelector('meter'),
    percent: card.querySelector('[data-race-nitro]'),
    terrain: card.querySelector('[data-race-terrain]'),
    place: card.querySelector('[data-race-place]'),
    checkpoint: card.querySelector('[data-race-checkpoint]'),
  }));

  function render() {
    surface.clearRect(0, 0, raceField.width, raceField.height);
    paintDeck(surface, projection, style, 22);
    surface.save();
    projection.transform(surface);
    surface.drawImage(course, 0, 0);
    for (let number = 1; number <= track.checkpointCount; number++) {
      const colors = style.players.filter((_, index) => state.cars[index].gate === number);
      drawCheckpoint(surface, track.gates[number], track.width, number, colors);
    }
    state.cars.forEach((car, index) => {
      drawCar(surface, car, style.players[index], !motion.matches, models);
      const { lap, meter, percent, terrain, place, checkpoint } = displays[index];
      const lapText = `${car.lap} / ${raceField.laps}`;
      const charge = Math.round(car.nitro * 100);
      if (lap.value !== lapText) lap.value = lapText;
      const placeText = car.place === null ? 'Równo' : `${car.place}. miejsce`;
      if (place.textContent !== placeText) place.textContent = placeText;
      const checkpointText = `Checkpoint ${car.checkpoint}/${track.checkpointCount}`;
      if (checkpoint.textContent !== checkpointText) checkpoint.textContent = checkpointText;
      const chargeText = `${charge}%`;
      if (percent.textContent !== chargeText) {
        meter.value = charge;
        percent.textContent = chargeText;
      }
      const terrainText = car.missedGate ? 'Wróć do checkpointu' : car.boosting ? 'Turbo' : !car.onRoad ? 'Poza trasą' : '';
      if (terrain.textContent !== terrainText) terrain.textContent = terrainText;
    });
    surface.restore();
    state.cars.forEach((car, index) => {
      const spot = projection.point(car.x, car.y);
      rounded(surface, spot.x - 12, spot.y - 32, 24, 15, 5, '#21182ddb');
      surface.fillStyle = '#fff7fa';
      surface.font = '800 13px system-ui';
      surface.textAlign = 'center';
      surface.fillText(`P${index + 1}`, spot.x, spot.y - 20);
    });
    models?.draw(state.cars);
    const text = state.countdown ? String(Math.ceil(state.countdown)) : state.elapsed < .65 ? 'START!' : '';
    if (countdown.textContent !== text) countdown.textContent = text;
  }

  function tick(now) {
    if (finished || pauseMenu.paused) return;
    accumulated += Math.min(.055, (now - (lastTime ?? now)) / 1000);
    lastTime = now;
    const input = developer && keys.size ? [{
      gas: Number(keys.has('KeyW') || keys.has('ArrowUp')),
      brake: Number(keys.has('KeyS') || keys.has('ArrowDown')),
      turn: Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')),
      nitro: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    }, padInputs[1]] : padInputs;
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
    onFinish({ winner, score: state.cars.map(car => car.lap), forfeited, scoreLabel: 'Ukończone okrążenia' });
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

  window.addEventListener('keydown', event => {
    if (!developer || event.altKey || event.ctrlKey || event.metaKey) return;
    if (pauseMenu.paused) {
      const commands = { ArrowUp: 'up', ArrowDown: 'down', Enter: 'confirm', Escape: 'back', KeyP: 'start' };
      const command = commands[event.code];
      if (!command) return;
      event.preventDefault();
      if (!event.repeat || command === 'up' || command === 'down') pauseMenu.command(0, command);
    } else if (driveKeys.has(event.code)) {
      event.preventDefault();
      keys.add(event.code);
    } else if (event.code === 'Escape' || event.code === 'KeyP') {
      event.preventDefault();
      if (!event.repeat) pauseMenu.command(0, 'start');
    }
  }, options);
  window.addEventListener('keyup', event => keys.delete(event.code), options);
  window.addEventListener('blur', () => keys.clear(), options);

  render();
  frameId = requestAnimationFrame(tick);
  return {
    command: pauseMenu.command,
    setInputs(inputs) { padInputs = inputs; },
    dispose() {
      finished = true;
      cancelAnimationFrame(frameId);
      events.abort();
      pauseMenu.dispose();
      models?.dispose();
    },
  };
}
