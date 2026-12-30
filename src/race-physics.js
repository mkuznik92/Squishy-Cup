import { distanceToTrack, nearestTrackPoint, raceField, trackPoint } from './race-tracks.js';

export const stepTime = 1 / 120;
export const idleDrive = { turn: 0, gas: 0, brake: 0, nitro: false };
const carRadius = 13;
const roadSpeed = 370;
const boostSpeed = 560;
const offRoadSpeed = 110;
const nitroRecharge = { standard: .075, second: .12, delay: .80 };
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

function spawn(track, index) {
  const point = trackPoint(track, track.start - 37);
  const lane = index === 0 ? -21 : 21;
  return {
    x: point.x - point.ty * lane, y: point.y + point.tx * lane,
    angle: Math.atan2(point.ty, point.tx), speed: 0, vx: 0, vy: 0,
    lap: 0, gate: 0, checkpoint: 0, missedGate: false, place: null, started: false, nitro: 1, boosting: false, boostLocked: false, chargeDelay: 0, onRoad: true, impact: 0,
  };
}

function crossGate(track, car, fromX, fromY) {
  const gate = track.gates[car.gate];
  const a = (fromX - gate.x) * gate.tx + (fromY - gate.y) * gate.ty;
  const b = (car.x - gate.x) * gate.tx + (car.y - gate.y) * gate.ty;
  if (a >= 0 || b < 0) return null;
  const fraction = -a / (b - a);
  const x = fromX + (car.x - fromX) * fraction;
  const y = fromY + (car.y - fromY) * fraction;
  const offset = -(x - gate.x) * gate.ty + (y - gate.y) * gate.tx;
  if (Math.abs(offset) > track.width / 2 || distanceToTrack(track, x, y) > track.width / 2) {
    if (Math.abs(offset) < track.width * 1.4) car.missedGate = true;
    return null;
  }
  car.missedGate = false;
  if (car.gate === 0) {
    if (car.started) car.lap++;
    car.started = true;
  }
  car.checkpoint = car.gate;
  car.gate = (car.gate + 1) % track.gates.length;
  return fraction;
}

function progress(track, car) {
  const next = track.gates[car.gate];
  if (!car.started) return Math.min(0, (car.x - next.x) * next.tx + (car.y - next.y) * next.ty);

  // Measure along the curved road, bounded by the most recently confirmed checkpoint.
  const length = track.length;
  const section = length / track.gates.length;
  const first = car.checkpoint * section;
  const center = first + section / 2;
  const { position } = nearestTrackPoint(track, car.x, car.y);
  const wrapped = (position - track.start - center + 2.5 * length) % length - length / 2;
  return car.lap * length + clamp(center + wrapped, first, first + section);
}

function updatePlaces(track, [first, second]) {
  const gap = progress(track, first) - progress(track, second);
  if (Math.abs(gap) < 10) {
    first.place = second.place = null;
  } else {
    first.place = gap > 0 ? 1 : 2;
    second.place = 3 - first.place;
  }
}

function collideObstacle(car, obstacle) {
  const dx = car.x - obstacle.x;
  const dy = car.y - obstacle.y;
  const distance = Math.hypot(dx, dy);
  const separation = obstacle.radius + carRadius;
  if (distance >= separation) return;
  const nx = distance > .001 ? dx / distance : -Math.cos(car.angle);
  const ny = distance > .001 ? dy / distance : -Math.sin(car.angle);
  car.x = obstacle.x + nx * separation;
  car.y = obstacle.y + ny * separation;
  const normalSpeed = car.vx * nx + car.vy * ny;
  if (normalSpeed >= 0) return;
  car.vx = (car.vx - 1.25 * normalSpeed * nx) * .52;
  car.vy = (car.vy - 1.25 * normalSpeed * ny) * .52;
  car.speed *= .40;
  car.impact = .25;
}

function moveCar(track, car, input, dt) {
  car.impact = Math.max(0, car.impact - dt);
  car.onRoad = distanceToTrack(track, car.x, car.y) <= track.width / 2;
  if (!input.nitro) car.boostLocked = false;
  car.boosting = input.nitro && !car.boostLocked && input.gas > .1 && input.brake < .1 && car.onRoad && car.nitro > 0;
  if (car.boosting) {
    car.nitro = Math.max(0, car.nitro - dt * .64);
    if (!car.nitro) car.boostLocked = true;
    car.chargeDelay = nitroRecharge.delay;
  } else {
    car.chargeDelay = Math.max(0, car.chargeDelay - dt);
    if (!car.chargeDelay) {
      const rate = car.place === 2 ? nitroRecharge.second : nitroRecharge.standard;
      car.nitro = Math.min(1, car.nitro + dt * rate);
    }
  }

  const limit = car.onRoad ? car.boosting ? boostSpeed : roadSpeed : offRoadSpeed;
  const turning = clamp(Math.abs(car.speed) / 80, 0, 1);
  const grip = car.onRoad ? 1 : .79;
  car.angle += input.turn * turning * Math.sign(car.speed) * grip * 3.5 * dt;

  const goal = input.brake > .08 ? -Math.min(limit, 105) * input.brake : input.gas * limit;
  const drag = car.onRoad ? (input.brake > .08 ? 640 : car.boosting ? 570 : input.gas ? 320 : 245) : 850;
  car.speed += clamp(goal - car.speed, -drag * dt, drag * dt);

  const correction = 1 - Math.exp(-(car.onRoad ? 11 : 17) * dt);
  car.vx += (Math.cos(car.angle) * car.speed - car.vx) * correction;
  car.vy += (Math.sin(car.angle) * car.speed - car.vy) * correction;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  for (const obstacle of track.obstacles) collideObstacle(car, obstacle);
  const x = clamp(car.x, carRadius, raceField.width - carRadius);
  const y = clamp(car.y, carRadius, raceField.height - carRadius);
  if (x !== car.x || y !== car.y) {
    if (x !== car.x) car.vx *= -.28;
    if (y !== car.y) car.vy *= -.28;
    car.x = x;
    car.y = y;
    car.speed *= .52;
    car.impact = .25;
  }
}

function bumpCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  if (distance >= carRadius * 2) return;
  const nx = distance > .001 ? dx / distance : 1;
  const ny = distance > .001 ? dy / distance : 0;
  const correction = (carRadius * 2 - distance) / 2;
  a.x -= nx * correction;
  a.y -= ny * correction;
  b.x += nx * correction;
  b.y += ny * correction;
  const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (approach < 18) return;
  const impulse = approach * .48;
  a.vx -= nx * impulse;
  a.vy -= ny * impulse;
  b.vx += nx * impulse;
  b.vy += ny * impulse;
  a.speed *= .83;
  b.speed *= .83;
  a.impact = b.impact = .18;
}

export function createRace(track) {
  const state = {
    cars: [spawn(track, 0), spawn(track, 1)], countdown: 3, elapsed: 0, winner: null,
  };
  function step(dt, inputs) {
    if (state.winner !== null) return;
    if (state.countdown > 0) {
      state.countdown = Math.max(0, state.countdown - dt);
      return;
    }
    state.elapsed += dt;
    const positions = state.cars.map(({ x, y }) => ({ x, y }));
    state.cars.forEach((car, index) => moveCar(track, car, inputs[index], dt));
    bumpCars(...state.cars);
    let firstFinish = Infinity;
    state.cars.forEach((car, index) => {
      const { x, y } = positions[index];
      const fraction = crossGate(track, car, x, y);
      if (car.lap === raceField.laps && fraction !== null && fraction < firstFinish) {
        firstFinish = fraction;
        state.winner = index;
      }
    });
    updatePlaces(track, state.cars);
  }
  return { state, step };
}
