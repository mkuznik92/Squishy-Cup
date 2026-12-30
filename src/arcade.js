import { collectAvatars, field, idleArcade, makeBackdrop } from './arcade-core.js';
import { createBlocks, createFight, createHill } from './arcade-platform.js';
import { createSquash, createVolleyball } from './arcade-sports.js';
import { createLights, createPaint, createPotato, createSumo, createTug } from './arcade-arena.js';
import { mountArcadeModels } from './characters.js';
import { mountMatchPause } from './match-pause.js';

const motionKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD']);
const buttonKeys = { Space: 'action', KeyF: 'attack', ShiftLeft: 'dash', ShiftRight: 'dash' };
const buttons = ['action', 'attack', 'dash'];
const jump = { pad: 'A', key: 'Spacja', label: 'Skok' };
const attack = { pad: 'X', key: 'F', label: 'Atak' };
const dash = { pad: 'RB', key: 'Shift', label: 'Szarża' };
const pull = { pad: 'A', key: 'Spacja', label: 'Ciągnij' };

export const arcadeGames = [
  { id: 'fight', name: 'Sticky Fight', short: 'Walka', create: createFight, buttons: [jump, attack] },
  { id: 'volleyball', name: 'Blobby Volleyball', short: 'Siatka', create: createVolleyball, buttons: [jump, { ...attack, label: 'Zagrywka' }] },
  { id: 'squash', name: 'Squash', create: createSquash, buttons: [] },
  { id: 'sumo', name: 'Sumo na lodzie', short: 'Sumo', create: createSumo, buttons: [dash], top: true },
  { id: 'potato', name: 'Gorący Ziemniak', short: 'Bomba', create: createPotato, buttons: [], top: true },
  { id: 'paint', name: 'Paint the Floor', short: 'Farba', create: createPaint, buttons: [], top: true },
  { id: 'lights', name: 'Red Light, Green Light', short: 'Światła', create: createLights, buttons: [] },
  { id: 'blocks', name: 'Deszcz klocków', short: 'Klocki', create: createBlocks, buttons: [jump] },
  { id: 'tug', name: 'Tug of War', short: 'Lina', create: createTug, buttons: [pull], noMovement: true },
  { id: 'hill', name: 'Król Wzgórza', short: 'Wzgórze', create: createHill, buttons: [jump, { ...attack, label: 'Odepchnij' }] },
];

const stepTime = 1 / 120;

export function mountArcade(root, { mode, players, style, developer, onFinish }) {
  const match = mode.create({ developer });
  const kits = players.map((player, index) => ({ ...player, color: style.players[index] }));
  const bg = makeBackdrop(style, mode.top ? 'top' : 'platform');
  const board = root.querySelector('.arcade-field');
  const ctx = board.querySelector('canvas').getContext('2d');
  const models = mountArcadeModels(board, kits, { ...field, tilt: mode.top || mode.id === 'squash' ? .31 : .12 });
  const poses = [];
  if (models) collectAvatars(ctx, (actor, kit, size, time) => poses.push({ actor, index: kits.indexOf(kit), size, time }));
  const screens = [...root.querySelectorAll('[data-arcade-player]')].map((card, i) => {
    card.style.setProperty('--arcade-color', style.players[i]);
    card.querySelector('[data-arcade-name]').textContent = players[i].name;
    return {
      score: card.querySelector('[data-arcade-score]'),
      detail: card.querySelector('[data-arcade-detail]'),
      meter: card.querySelector('meter'),
    };
  });
  const label = root.querySelector('[data-arcade-label]');
  const banner = root.querySelector('[data-arcade-status]');
  const keys = new Set();
  const pending = [new Set(), new Set()];
  let pads = [idleArcade, idleArcade];
  let readyForEdges = false;
  let animation;
  let previousTime;
  let elapsed = 0;
  let finished = false;

  function setText(element, value) {
    const next = String(value ?? '');
    if (element.textContent !== next) element.textContent = next;
  }

  function render() {
    ctx.drawImage(bg, 0, 0);
    poses.length = 0;
    match.draw(ctx, style, kits, !motion.matches);
    models?.draw(poses, !motion.matches);
    const hud = match.hud();
    setText(label, [hud.label, style.name].filter(Boolean).join(' · '));
    setText(banner, hud.status);
    screens.forEach((screen, index) => {
      const player = hud.players[index];
      setText(screen.score, player.score);
      setText(screen.detail, player.detail);
      screen.meter.hidden = player.meter == null;
      if (player.meter != null) screen.meter.value = Math.round(player.meter);
    });
  }

  function movement(index) {
    const { x, y } = pads[index];
    const aim = { aimX: pads[index].aimX ?? 0, aimY: pads[index].aimY ?? 0 };
    if (!developer || index !== 0) return { x, y, ...aim };
    return {
      ...aim,
      x: (Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'))) || x,
      y: (Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'))) || y,
    };
  }

  function readStep(index) {
    const input = movement(index);
    for (const button of buttons) input[button] = pending[index].has(button);
    pending[index].clear();
    return input;
  }

  function tick(now) {
    if (finished || pause.paused) return;
    elapsed += Math.min(.055, (now - (previousTime ?? now)) / 1000);
    previousTime = now;
    while (elapsed >= stepTime && !match.state.result) {
      match.step(stepTime, [readStep(0), readStep(1)]);
      elapsed -= stepTime;
    }
    render();
    if (match.state.result) finish(match.state.result);
    else animation = requestAnimationFrame(tick);
  }

  function finish(result) {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(animation);
    onFinish(result);
  }

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pause = mountMatchPause(root, {
    players,
    onPause() {
      cancelAnimationFrame(animation);
      keys.clear();
      pending.forEach(queue => queue.clear());
    },
    onResume() {
      previousTime = undefined;
      elapsed = 0;
      readyForEdges = false;
      animation = requestAnimationFrame(tick);
    },
    onForfeit(index) {
      const score = match.hud().players.map(player => parseFloat(player.score) || 0);
      finish({ winner: 1 - index, score, forfeited: index });
    },
  });
  const events = new AbortController();
  const options = { signal: events.signal };
  window.addEventListener('keydown', event => {
    if (!developer || event.metaKey || event.ctrlKey || event.altKey) return;
    if (pause.paused) {
      const command = { ArrowUp: 'up', ArrowDown: 'down', Enter: 'confirm', Escape: 'back', KeyP: 'start' }[event.code];
      if (!command) return;
      event.preventDefault();
      if (!event.repeat || command === 'up' || command === 'down') pause.command(0, command);
      return;
    }
    if (event.code === 'Escape' || event.code === 'KeyP') {
      event.preventDefault();
      if (!event.repeat) pause.command(0, 'start');
    } else if (motionKeys.has(event.code) || buttonKeys[event.code]) {
      event.preventDefault();
      keys.add(event.code);
      if (!event.repeat && buttonKeys[event.code]) pending[0].add(buttonKeys[event.code]);
    }
  }, options);
  window.addEventListener('keyup', event => keys.delete(event.code), options);
  window.addEventListener('blur', () => keys.clear(), options);

  render();
  animation = requestAnimationFrame(tick);
  return {
    command: pause.command,
    setInputs(inputs) {
      if (readyForEdges && !pause.paused) {
        inputs.forEach((input, i) => {
          for (const button of buttons) if (input[button] && !pads[i][button]) pending[i].add(button);
        });
      }
      pads = inputs;
      readyForEdges = !pause.paused;
    },
    dispose() {
      finished = true;
      cancelAnimationFrame(animation);
      events.abort();
      pause.dispose();
      models?.dispose();
    },
  };
}

export { field as arcadeField, idleArcade };
