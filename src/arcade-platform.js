import { approach, avatar, bump, circle, clamp, field, leader, line, platform, randomItem, rounded, text, versus } from './arcade-core.js';

const arenaMaps = [
  ['Schodki', [[130,485,840],[180,382,200],[436,350,230],[727,382,190],[449,246,203]]],
  ['Mosty', [[135,485,345],[620,485,345],[365,385,365],[205,285,230],[667,285,223],[453,186,202]]],
  ['Trzy wyspy', [[115,485,870],[155,380,210],[441,389,218],[737,380,205],[265,282,212],[628,279,210]]],
  ['Podwójna wieża', [[132,486,836],[196,382,235],[665,382,235],[284,277,156],[659,275,156],[438,231,228]]],
  ['Wąwóz', [[125,485,330],[646,485,330],[283,385,229],[593,385,230],[448,285,207],[633,190,195]]],
  ['Drabina', [[125,486,850],[190,390,265],[545,368,250],[380,286,215],[620,260,198],[457,189,220]]],
  ['Balkony', [[143,486,814],[154,388,229],[718,389,229],[392,374,313],[256,277,208],[638,277,206]]],
  ['Piramida', [[115,486,870],[240,389,620],[326,289,450],[445,188,210]]],
  ['Przeplatanka', [[130,486,840],[151,392,218],[429,381,215],[728,388,213],[286,289,215],[573,282,219],[468,187,190]]],
];

export const platformMaps = arenaMaps.map(([name, boxes]) => ({
  name,
  boxes: boxes.map(([x, y, w]) => ({ x, y, w, h: 17 })),
}));

function runner(x, y, index) {
  return { x, y, vx: 0, vy: 0, index, grounded: false, support: null, dropping: null, downHeld: false, face: index ? -1 : 1, stun: 0, swing: 0, cool: 0, invulnerable: 0 };
}

function land(boxes, x, from, to, radius, ignored = null) {
  if (to < from) return null;
  let hit = null;
  for (const box of boxes) {
    if (box !== ignored && from <= box.y + 1 && to >= box.y && x + radius > box.x && x - radius < box.x + box.w && (!hit || box.y < hit.y)) hit = box;
  }
  return hit;
}

function move(player, keys, dt, boxes, walls = [], speed = 320) {
  player.stun = Math.max(0, player.stun - dt);
  player.cool = Math.max(0, player.cool - dt);
  player.swing = Math.max(0, player.swing - dt);
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  const down = keys.y > .55;
  if (!down) player.downHeld = false;
  else if (!player.downHeld && player.grounded && player.support) {
    player.downHeld = true;
    if (!player.support.solid) {
      player.dropping = player.support;
      player.grounded = false;
      player.vy = Math.max(player.vy, 66);
    }
  }
  if (player.dropping && player.y > player.dropping.y + 2) player.dropping = null;
  if (!player.stun) {
    player.vx = approach(player.vx, keys.x * speed, (player.grounded ? 2090 : 1220) * dt);
    if (Math.abs(keys.x) > .12) player.face = Math.sign(keys.x);
    if (keys.action && player.grounded) player.vy = -585;
  }
  player.vy += 1170 * dt;
  const oldX = player.x;
  player.x += player.vx * dt;
  for (const wall of walls) {
    if (player.y <= wall.y + 1 || player.y - 54 >= wall.y + wall.h) continue;
    if (oldX + 15 <= wall.x + 1 && player.x + 15 > wall.x) {
      player.x = wall.x - 15;
      player.vx = 0;
    } else if (oldX - 15 >= wall.x + wall.w - 1 && player.x - 15 < wall.x + wall.w) {
      player.x = wall.x + wall.w + 15;
      player.vx = 0;
    }
  }
  const ceiling = walls.find(wall => player.vy < 0 && player.x + 15 > wall.x && player.x - 15 < wall.x + wall.w &&
    player.y - 54 >= wall.y + wall.h - 1 && player.y - 54 + player.vy * dt < wall.y + wall.h);
  if (ceiling) {
    player.y = ceiling.y + ceiling.h + 54;
    player.vy = 0;
  }
  const collision = land(boxes, player.x, player.y, player.y + player.vy * dt, 15, player.dropping);
  player.support = collision;
  player.grounded = Boolean(collision);
  if (collision) {
    player.y = collision.y;
    player.vy = 0;
  } else player.y += player.vy * dt;
}

function spawns(boxes) {
  const base = boxes.filter(box => box.y > 460);
  const left = base[0];
  const right = base.at(-1);
  return [runner(left.x + Math.min(left.w * .24, 200), left.y, 0), runner(right.x + right.w - Math.min(right.w * .24, 200), right.y, 1)];
}

function fallen(player) {
  return player.y > field.height + 70 || player.x < -90 || player.x > field.width + 90;
}

function crowd(a, b) {
  if (Math.abs(a.y - b.y) > 40 || Math.abs(a.x - b.x) >= 31) return;
  const sign = a.x <= b.x ? -1 : 1;
  const amount = (31 - Math.abs(a.x - b.x)) * .5;
  a.x += sign * amount;
  b.x -= sign * amount;
  const push = (a.vx - b.vx) * sign;
  if (push < 0) {
    a.vx -= sign * push * .4;
    b.vx += sign * push * .4;
  }
}

function hitRange(player, other, range) {
  const x = (other.x - player.x) * player.face;
  return x >= -10 && x <= range && Math.abs(other.y - player.y) < 43;
}

function paintArena(ctx, stage, boxes, players, kits, time) {
  boxes.forEach(box => platform(ctx, box, stage));
  players.forEach((player, index) => {
    if (player.invulnerable > 0) circle(ctx, player.x, player.y - 27, 35, '#f3edff48');
    avatar(ctx, player, kits[index], { time, shadow: player.grounded });
  });
}

export const weapons = {
  katana: { name: 'Katana', uses: 10, damage: 18, range: 88, push: 220, color: '#b5e8ff' },
  pistol: { name: 'Pistolet', uses: 10, damage: 25, speed: 1050, color: '#ffd37e' },
  rocket: { name: 'Bazuka', uses: 3, damage: 50, speed: 415, radius: 130, color: '#ff9878' },
  bat: { name: 'Kij bejsbolowy', uses: 10, damage: 18, range: 77, push: 660, color: '#ffc8a4' },
  mine: { name: 'Mina', uses: 1, damage: 50, radius: 130, color: '#c4f4a8' },
};

function fightLayout(random) {
  const base = randomItem(platformMaps, random);
  const boxes = base.boxes.map(box => ({ ...box, x: field.width / 2 + (box.x - field.width / 2) * 1.10, y: box.y + 22, w: box.w * 1.10 }));
  const index = platformMaps.indexOf(base);
  const placements = [[355,746],[263,805],[372,720],[381,718],[296,796],[338,785],[294,798],[228,842],[365,742]][index];
  const walls = placements.map((x, i) => {
    const floor = boxes.filter(box => x >= box.x && x <= box.x + box.w).sort((a, b) => b.y - a.y)[0];
    const h = 63 + (index + i) % 3 * 11;
    return floor ? { x, y: floor.y - h, w: 25, h, solid: true } : null;
  }).filter(Boolean);
  return { name: base.name, boxes, walls };
}

function drawWeapon(ctx, type, x, y, angle = 0, scale = 1) {
  const color = weapons[type].color;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  if (type === 'katana') {
    rounded(ctx, -10, -2, 9, 4, 1, '#4b3157');
    rounded(ctx, 0, -5, 3, 10, 1, '#ffd18a');
    line(ctx, 3, 0, 19, -2, 4, color);
    line(ctx, 6, -1, 17, -2, 1.3, '#fbf7f3');
  } else if (type === 'pistol') {
    rounded(ctx, -8, -5, 17, 7, 2, color);
    rounded(ctx, -7, 0, 6, 8, 2, '#4b3157');
    rounded(ctx, -6, -4, 14, 2, 1, '#fff0c7');
  } else if (type === 'rocket') {
    rounded(ctx, -13, -5, 27, 10, 3, color);
    rounded(ctx, 9, -6, 6, 12, 2, '#574063');
    rounded(ctx, -10, -6, 4, 12, 1, '#574063');
    rounded(ctx, -3, 3, 6, 6, 2, '#574063');
    line(ctx, -4, -2, 7, -2, 2, '#fff3d4');
  } else if (type === 'bat') {
    line(ctx, -12, 1, 14, 0, 4, '#a06266');
    line(ctx, 0, 0, 14, 0, 7, color);
    line(ctx, -12, 0, -5, 0, 2, '#5d3b5f');
  } else {
    rounded(ctx, -7, -4, 14, 8, 3, color);
    circle(ctx, 0, -1, 2, '#ff9976');
  }
  ctx.restore();
}


export function createFight({ random = Math.random } = {}) {
  const map = fightLayout(random);
  const solids = [...map.boxes, ...map.walls];
  const start = spawns(map.boxes);
  const state = {
    title: map.name, time: 0, nextDrop: 10, walls: map.walls, players: start.map(player => ({ ...player, hp: 100, lives: 5, weapon: null })),
    pieces: [], items: [], shots: [], mines: [], bursts: [], result: null,
  };
  state.pieces = map.boxes.flatMap((box, i) => (box.w > 205 ? [.25, .66] : [.49]).map((part, j) => ({
    x: box.x + box.w * part, y: box.y - 18, vx: (i % 3 - 1) * (j ? -36 : 51), vy: 0,
    radius: 11 + (i + j) % 4 * 3, angle: i, kind: (i + j) % 3,
  })));

  function damage(player, amount, push = 0, lift = 0) {
    if (player.invulnerable || player.hp <= 0) return;
    player.hp = Math.max(0, player.hp - amount);
    player.vx = push;
    player.vy = Math.min(player.vy, lift);
    player.stun = Math.min(.38, .11 + Math.abs(push) / 2300);
  }

  function explode(x, y, weapon, direct = null) {
    state.bursts.push({ x, y, life: .42, radius: weapon.radius });
    state.players.forEach(player => {
      const dx = player.x - x;
      const distance = Math.hypot(dx, player.y - 28 - y);
      if (distance >= weapon.radius && direct !== player) return;
      const factor = direct === player ? 1 : 1 - distance / weapon.radius;
      damage(player, Math.ceil(weapon.damage * factor), Math.sign(dx || 1) * 430 * factor, -330 * factor);
    });
    state.pieces.forEach(piece => {
      const distance = Math.hypot(piece.x - x, piece.y - y);
      if (distance < weapon.radius) {
        piece.vx += Math.sign(piece.x - x || 1) * 410 * (1 - distance / weapon.radius);
        piece.vy -= 190;
      }
    });
  }

  function attack(player, opponent, aim) {
    if (player.cool || player.stun || !player.hp) return;
    const type = player.weapon?.id;
    const weapon = weapons[type];
    player.cool = type === 'rocket' ? .54 : type === 'pistol' ? .26 : .34;
    player.swing = .19;
    const x = player.x + player.face * 32;
    const y = player.y - 28;
    if (type === 'mine') state.mines.push({ x, y: player.y - 6, vy: 0, owner: player.index, arm: .16, grounded: false });
    else if (weapon?.speed) {
      state.shots.push({
        x: player.x + aim.x * 32, y: y + aim.y * 22, vx: aim.x * weapon.speed, vy: aim.y * weapon.speed,
        owner: player.index, type, life: 3,
      });
    }
    else {
      const range = weapon?.range ?? 48;
      if (hitRange(player, opponent, range)) damage(opponent, weapon?.damage ?? 6, player.face * (weapon?.push ?? 145), type === 'bat' ? -240 : -75);
      for (const piece of state.pieces) {
        if (Math.abs(piece.y - y) < 40 && Math.abs(piece.x - x) <= range - 9) {
          piece.vx = player.face * (weapon?.push ?? 245);
          piece.vy = type === 'bat' ? -225 : -75;
        }
      }
    }
    if (player.weapon && --player.weapon.uses === 0) player.weapon = null;
  }

  function drop(first) {
    const slots = map.boxes.flatMap(box => [{ x: box.x + .26 * box.w, y: box.y }, { x: box.x + .74 * box.w, y: box.y }]);
    const choices = first ? [slots.filter(slot => slot.x < field.width / 2), slots.filter(slot => slot.x >= field.width / 2)] : [slots];
    choices.forEach(pool => {
      const slot = randomItem(pool, random);
      state.items.push({ x: slot.x, y: slot.y - 140, vy: 0, id: randomItem(Object.keys(weapons), random) });
    });
  }

  function fallObject(object, dt, radius) {
    object.vy += 980 * dt;
    const hit = land(solids, object.x, object.y + radius, object.y + object.vy * dt + radius, radius);
    if (hit) {
      object.y = hit.y - radius;
      object.vy = 0;
    } else object.y += object.vy * dt;
    return Boolean(hit);
  }

  return {
    state,
    step(dt, input) {
      if (state.result) return;
      state.time += dt;
      if (state.time >= state.nextDrop) {
        drop(state.nextDrop === 10);
        state.nextDrop += 10;
      }
      state.players.forEach((player, i) => move(player, input[i], dt, solids, map.walls));
      crowd(...state.players);
      state.players.forEach((player, i) => {
        const { aimX = 0, aimY = 0 } = input[i];
        const length = Math.hypot(aimX, aimY);
        const aiming = length > .18 && Boolean(weapons[player.weapon?.id]?.speed);
        const aim = aiming ? { x: aimX / length, y: aimY / length } : { x: player.face, y: 0 };
        if (aiming && Math.abs(aimX) > .10) player.face = Math.sign(aimX);
        player.aim = aim;
        player.aiming = aiming;
        if (input[i].attack) attack(player, state.players[1 - i], aim);
      });

      for (const item of state.items) {
        fallObject(item, dt, 10);
        const player = state.players.find(p => !p.weapon && p.hp && Math.hypot(item.x - p.x, item.y - (p.y - 20)) < 36);
        if (player) {
          player.weapon = { id: item.id, uses: weapons[item.id].uses };
          item.used = true;
        }
      }
      state.items = state.items.filter(item => !item.used && item.y < field.height + 40);
      for (const piece of state.pieces) {
        const oldX = piece.x;
        piece.x += piece.vx * dt;
        for (const wall of map.walls) {
          if (piece.y + piece.radius <= wall.y || piece.y - piece.radius >= wall.y + wall.h ||
              piece.x + piece.radius <= wall.x || piece.x - piece.radius >= wall.x + wall.w) continue;
          piece.x = oldX <= wall.x ? wall.x - piece.radius : wall.x + wall.w + piece.radius;
          piece.vx *= -.52;
        }
        piece.angle += piece.vx / piece.radius * dt;
        if (fallObject(piece, dt, piece.radius)) piece.vx = approach(piece.vx, 0, 190 * dt);
        state.players.forEach(player => {
          const delta = piece.x - player.x;
          if (Math.abs(delta) >= piece.radius + 15 || Math.abs(piece.y - (player.y - 18)) > piece.radius + 19) return;
          const sign = Math.sign(delta || player.vx || player.face);
          piece.x = player.x + sign * (piece.radius + 15);
          if (player.vx * sign > 0) {
            piece.vx += player.vx * dt * 10;
            player.vx *= 1 - dt * 5;
          }
        });
      }
      for (let i = 0; i < state.pieces.length; i++) {
        const first = state.pieces[i];
        for (let j = i + 1; j < state.pieces.length; j++) {
          const second = state.pieces[j];
          bump(first, second, first.radius + second.radius, .38);
        }
      }
      state.pieces = state.pieces.filter(piece => piece.y < field.height + 60);
      state.mines = state.mines.filter(mine => {
        mine.arm -= dt;
        mine.grounded = fallObject(mine, dt, 5);
        const target = state.players.find(player => mine.arm <= 0 && mine.grounded && Math.abs(player.x - mine.x) < 25 && Math.abs(player.y - (mine.y + 5)) < 12);
        if (target) explode(mine.x, mine.y - 20, weapons.mine, target);
        return !target && mine.y < field.height + 40;
      });
      state.shots = state.shots.filter(shot => {
        shot.x += shot.vx * dt;
        shot.y += shot.vy * dt;
        shot.life -= dt;
        const target = state.players.find(player => player.index !== shot.owner && Math.abs(player.x - shot.x) < 21 && Math.abs(player.y - 27 - shot.y) < 27);
        const cover = state.pieces.find(piece => Math.hypot(piece.x - shot.x, piece.y - shot.y) < piece.radius + 5);
        const wall = solids.some(box => shot.x >= box.x && shot.x <= box.x + box.w && shot.y >= box.y && shot.y <= box.y + box.h);
        if (cover) cover.vx += Math.sign(shot.vx) * 170;
        if (target || cover || wall || shot.life <= 0) {
          if (shot.type === 'rocket') explode(shot.x, shot.y, weapons.rocket, cover || wall ? null : target);
          else if (target && !cover && !wall) damage(target, weapons.pistol.damage, Math.sign(shot.vx) * 210, -70);
          return false;
        }
        return shot.x > -80 && shot.x < field.width + 80 && shot.y > -80 && shot.y < field.height + 80;
      });
      state.bursts.forEach(burst => { burst.life -= dt; });
      state.bursts = state.bursts.filter(burst => burst.life > 0);
      state.players.forEach((player, index) => {
        if (player.hp > 0 && !fallen(player)) return;
        const lives = player.lives - 1;
        Object.assign(player, start[index], { hp: 100, lives, weapon: null, invulnerable: 1.1 });
      });
      const score = state.players.map(player => player.lives);
      if (score.some(lives => lives === 0)) state.result = versus(leader(...score), score, 'Pozostałe życia');
    },
    hud() {
      return {
        label: state.title, status: `Broń za ${Math.max(0, Math.ceil(state.nextDrop - state.time))} s`,
        players: state.players.map(player => ({
          score: `${player.lives} żyć`, meter: player.hp, detail: player.weapon
            ? `${weapons[player.weapon.id].name} · ${player.weapon.uses}` : 'Pięści',
        })),
      };
    },
    draw(ctx, style, kits) {
      solids.forEach(box => platform(ctx, box, style));
      for (const piece of state.pieces) {
        ctx.save(); ctx.translate(piece.x, piece.y); ctx.rotate(piece.angle);
        const r = piece.radius;
        if (piece.kind === 1) {
          circle(ctx, 3, 3, r, '#22182d73');
          circle(ctx, 0, 0, r, '#a598d8');
          circle(ctx, -3, -4, r * .42, '#ddd0f7');
          line(ctx, -r * .73, 1, r * .72, 1, 2, '#6d6299');
        } else {
          rounded(ctx, -r + 3, -r + 4, 2 * r, 2 * r, 6, '#22182d73');
          rounded(ctx, -r, -r, 2 * r, 2 * r, 6, piece.kind ? '#8bb6a5' : '#c29365');
          rounded(ctx, -r + 3, -r + 3, 2 * r - 6, 4, 2, '#fff0bd9e');
        }
        ctx.restore();
      }
      for (const item of state.items) {
        ctx.globalAlpha = .86;
        drawWeapon(ctx, item.id, item.x, item.y + 4, -.14, .74);
        ctx.globalAlpha = 1;
      }
      for (const mine of state.mines) drawWeapon(ctx, 'mine', mine.x, mine.y, 0, .86);
      for (const shot of state.shots) {
        const angle = Math.atan2(shot.vy, shot.vx);
        line(ctx, shot.x - Math.cos(angle) * 16, shot.y - Math.sin(angle) * 16, shot.x, shot.y, shot.type === 'rocket' ? 8 : 4, weapons[shot.type].color);
      }
      state.players.forEach((player, index) => {
        if (player.invulnerable > 0) circle(ctx, player.x, player.y - 25, 30, '#f3edff39');
        avatar(ctx, player, kits[index], { time: state.time, shadow: player.grounded, size: .84 });
        if (!player.weapon) return;
        const { id } = player.weapon;
        const aim = player.aim ?? { x: player.face, y: 0 };
        const ranged = Boolean(weapons[id].speed);
        const x = player.x + (ranged ? aim.x : player.face) * 19;
        const y = player.y - 24 + (ranged ? aim.y * 10 : 0);
        const angle = ranged ? Math.atan2(aim.y, aim.x) : player.face === 1 ? -.45 + player.swing * 2.2 : Math.PI + .45 - player.swing * 2.2;
        drawWeapon(ctx, id, x, y, angle, .92);
        if (player.aiming) circle(ctx, x + aim.x * 53, y + aim.y * 53, 2.5, '#fff0cfac');
      });
      for (const burst of state.bursts) {
        ctx.globalAlpha = burst.life * 1.6;
        circle(ctx, burst.x, burst.y, burst.radius * (1 - burst.life * .95), '#ffa465');
        circle(ctx, burst.x, burst.y, burst.radius * (1 - burst.life * .95) * .55, '#fff6b8');
        ctx.globalAlpha = 1;
      }
    },
  };
}

export function createHill({ random = Math.random } = {}) {
  const map = randomItem(platformMaps, random);
  const start = spawns(map.boxes);
  const anchors = map.boxes.map(box => ({ x: box.x + box.w / 2, y: box.y }));
  const state = { title: map.name, time: 0, shift: 5, points: [0, 0], players: start.map(player => ({ ...player })), zone: 0, result: null };
  return {
    state,
    step(dt, input) {
      if (state.result) return;
      state.time += dt;
      state.shift -= dt;
      if (state.shift <= 0) {
        const previous = state.zone;
        state.zone = (previous + 1 + Math.floor(random() * (anchors.length - 1))) % anchors.length;
        state.shift += 5;
      }
      state.players.forEach((player, i) => move(player, input[i], dt, map.boxes));
      crowd(...state.players);
      state.players.forEach((player, i) => {
        const other = state.players[1 - i];
        if (input[i].attack && !player.cool) {
          player.cool = .43;
          player.swing = .20;
          if (hitRange(player, other, 64)) {
            other.vx = 440 * player.face;
            other.vy = -205;
            other.stun = .18;
          }
        }
        if (fallen(player)) Object.assign(player, start[i]);
      });
      const anchor = anchors[state.zone];
      const within = state.players.map(player => Math.abs(player.x - anchor.x) < 58 && Math.abs(player.y - anchor.y) < 30);
      if (within[0] !== within[1]) {
        const i = within[0] ? 0 : 1;
        state.points[i] = Math.min(100, state.points[i] + dt * 18);
        if (state.points[i] >= 100) state.result = versus(i, state.points.map(Math.floor), 'Kontrola strefy (%)');
      }
    },
    hud() {
      return { label: map.name, status: `Zmiana strefy za ${Math.ceil(state.shift)} s`, players: state.points.map(p => ({ score: `${Math.floor(p)}%`, meter: p })) };
    },
    draw(ctx, style, kits) {
      const anchor = anchors[state.zone];
      circle(ctx, anchor.x, anchor.y - 20, 57, '#fff7b245');
      circle(ctx, anchor.x, anchor.y - 20, 42, '#fff7b256');
      paintArena(ctx, style, map.boxes, state.players, kits, state.time);
      line(ctx, anchor.x - 55, anchor.y, anchor.x + 55, anchor.y, 5, '#fff3a8');
    },
  };
}

export function createBlocks({ random = Math.random } = {}) {
  const ground = { x: 27, y: 501, w: 1046, h: 19, solid: true };
  const makeRound = () => ({
    players: [runner(390, ground.y, 0), runner(710, ground.y, 1)],
    time: 0, dropIn: .85, water: 602, blocks: [], warning: null, wait: 0, roundWinner: null,
  });
  const state = { ...makeRound(), score: [0, 0], result: null };
  const columns = 10;
  const unit = 96;
  return {
    state,
    step(dt, input) {
      if (state.result) return;
      if (state.wait > 0) {
        state.wait -= dt;
        if (state.wait <= 0) Object.assign(state, makeRound());
        return;
      }
      state.time += dt;
      state.water = Math.max(150, state.water - dt * (5.7 + state.time * .15));
      state.dropIn -= dt;
      if (state.dropIn <= 0 && !state.warning) {
        const w = random() < .32 ? 2 : 1;
        state.warning = { x: 70 + Math.floor(random() * (columns + 1 - w)) * unit, w: w * unit - 3, timer: .58, color: Math.floor(random() * 4) };
      }
      if (state.warning) {
        state.warning.timer -= dt;
        if (state.warning.timer <= 0) {
          state.blocks.push({ ...state.warning, y: -56, h: random() < .36 ? 48 : 34, vy: 170, settled: false });
          state.warning = null;
          state.dropIn = Math.max(.18, .83 - state.time * .012);
        }
      }
      const settled = state.blocks.filter(block => block.settled && block.y < state.water);
      const floors = [ground, ...settled];
      const lost = [false, false];
      state.players.forEach((player, i) => {
        const opponent = state.players[1 - i];
        const previousY = player.y;
        move(player, input[i], dt, floors, settled);
        player.x = clamp(player.x, 33, field.width - 33);
        lost[i] = previousY >= state.water || player.y >= state.water;
        if (Math.abs(opponent.x - player.x) < 27 && previousY <= opponent.y - 46 && player.y >= opponent.y - 46) {
          player.y = opponent.y - 47;
          player.vy = -280;
          opponent.vx += Math.sign(opponent.x - player.x || 1) * 195;
          opponent.stun = .14;
        }
      });
      crowd(...state.players);
      for (const block of state.blocks) {
        if (block.settled) continue;
        const previous = block.y + block.h;
        block.vy += 790 * dt;
        let bottom = previous + block.vy * dt;
        const floor = floors.filter(box => previous <= box.y + 1 && bottom >= box.y && block.x < box.x + box.w && block.x + block.w > box.x)
          .reduce((top, box) => Math.min(top, box.y), Infinity);
        if (floor < Infinity) {
          bottom = floor;
          block.settled = true;
          floors.push(block);
        }
        block.y = bottom - block.h;
        state.players.forEach((player, i) => {
          const overlapX = Math.min(player.x + 16, block.x + block.w) - Math.max(player.x - 16, block.x);
          const head = player.y - 54;
          if (overlapX < 13 || previous > player.y || bottom < head || block.y >= player.y - 8) return;
          const support = floors.some(box => box !== block && Math.abs(box.y - player.y) < 3 &&
            player.x + 11 > box.x && player.x - 11 < box.x + box.w);
          if (player.grounded && support && bottom >= head + 11) {
            lost[i] = true;
          } else if (!player.grounded && previous <= head + 3) {
            player.vy = Math.max(player.vy, 135);
            player.vx = (player.x < block.x + block.w / 2 ? -1 : 1) * 272;
            player.stun = .19;
          }
        });
      }
      state.blocks = state.blocks.filter(block => block.y <= state.water + 58);
      if (lost.some(Boolean)) {
        const winner = lost[0] === lost[1] ? null : lost[0] ? 1 : 0;
        if (winner !== null) state.score[winner]++;
        if (winner !== null && state.score[winner] >= 5) state.result = versus(winner, state.score, 'Wygrane rundy');
        else {
          state.roundWinner = winner;
          state.wait = 1.15;
        }
      }
    },
    hud() {
      const status = state.wait > 0 ? state.roundWinner == null ? 'Remis rundy' : `P${state.roundWinner + 1} wygrywa rundę` : 'Poziom lawy rośnie';
      return { label: 'Do 5 wygranych rund', status, players: state.score.map(score => ({ score })) };
    },
    draw(ctx, style, kits) {
      platform(ctx, ground, style);
      if (state.water < field.height) {
        rounded(ctx, 0, state.water, field.width, field.height - state.water, 0, '#ff715a');
        for (let x = 0; x < field.width; x += 38) line(ctx, x, state.water + 4, x + 23, state.water + 4, 4, '#ffbf77');
      }
      const colors = [style.players[0], style.players[1], '#ffc474', '#c5a5ff'];
      for (const block of state.blocks) {
        rounded(ctx, block.x + 4, block.y + 6, block.w, block.h, 7, '#21172e63');
        rounded(ctx, block.x, block.y, block.w, block.h, 7, colors[block.color]);
        rounded(ctx, block.x + 4, block.y + 4, block.w - 8, 6, 3, '#fff2d395');
        rounded(ctx, block.x + 3, block.y + block.h - 7, block.w - 6, 5, 2, '#452b6251');
      }
      if (state.warning) {
        rounded(ctx, state.warning.x, 4, state.warning.w, Math.min(485, state.water - 4), 6, '#ffd0aa39');
        text(ctx, '↓', state.warning.x + state.warning.w / 2, 24, '#ffe2ac', 27);
      }
      state.players.forEach((player, index) => avatar(ctx, player, kits[index], { time: state.time }));
    },
  };
}

export function createPotato({ random = Math.random } = {}) {
  const carrier = random() < .5 ? 0 : 1;
  const map = randomItem(platformMaps, random);
  const start = spawns(map.boxes);
  const resetPlayers = () => start.map(player => ({ ...player }));
  const fuseDuration = () => 10 + 10 * random();
  const total = fuseDuration();
  const state = { time: 0, players: resetPlayers(), carrier, fuse: total, total, lock: .65, points: [0, 0], burst: 0, handoff: 0, result: null };
  return {
    state,
    step(dt, input) {
      if (state.result) return;
      state.time += dt;
      state.handoff = Math.max(0, state.handoff - dt);
      if (state.burst > 0) {
        state.burst = Math.max(0, state.burst - dt);
        if (!state.burst) {
          state.players = resetPlayers();
          state.total = fuseDuration();
          state.fuse = state.total;
          state.lock = .65;
        }
        return;
      }
      state.lock = Math.max(0, state.lock - dt);
      state.players.forEach((player, i) => {
        move(player, input[i], dt, map.boxes, [], state.carrier === i ? 350 : 310);
        if (fallen(player)) Object.assign(player, start[i]);
      });
      const [a, b] = state.players;
      const touches = Math.abs(a.x - b.x) < 38 && Math.abs(a.y - b.y) < 44;
      crowd(a, b);
      if (touches && !state.lock) {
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
      return { label: `${map.name} · Do 5 punktów`, status: state.burst ? 'BUM!' : '', players: state.points.map((score, i) => ({ score, detail: i === state.carrier ? 'Ma bombę' : 'Ucieka' })) };
    },
    draw(ctx, style, kits, motion) {
      paintArena(ctx, style, map.boxes, state.players, kits, state.time);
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
