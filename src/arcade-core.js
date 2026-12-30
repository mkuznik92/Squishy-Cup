export const field = { width: 1100, height: 590 };
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const approach = (value, target, amount) => value + clamp(target - value, -amount, amount);
export const randomItem = (items, random = Math.random) => items[Math.floor(random() * items.length)];
export const idleArcade = Object.freeze({ x: 0, y: 0, action: false, attack: false, dash: false });
export const versus = (winner, score, scoreLabel) => ({ winner, score: [...score], scoreLabel, forfeited: null });
export const leader = (a, b) => a === b ? null : a > b ? 0 : 1;

export function rounded(ctx, x, y, width, height, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, Math.min(radius, width / 2, height / 2));
  ctx.fill();
}

export function circle(ctx, x, y, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function line(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function text(ctx, label, x, y, color = '#fff5ec', size = 22) {
  ctx.fillStyle = color;
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
}

export function makeBackdrop(style, variant = 'platform') {
  const bg = document.createElement('canvas');
  bg.width = field.width;
  bg.height = field.height;
  const ctx = bg.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, field.height);
  g.addColorStop(0, style.arena);
  g.addColorStop(1, style.edge);
  rounded(ctx, 0, 0, field.width, field.height, 0, g);
  ctx.globalAlpha = .15;
  for (let y = 16; y < field.height; y += 38) {
    for (let x = 20 + (y % 3) * 11; x < field.width; x += 53) {
      if (variant === 'top') rounded(ctx, x, y, 3, 3, 1, style.line);
      else circle(ctx, x, y, 1.65, style.line);
    }
  }
  ctx.globalAlpha = 1;
  return bg;
}

const laneProjections = new WeakMap();

export function projectPlatforms(ctx, projection) {
  laneProjections.set(ctx, projection);
}

function projectedPlatform(ctx, box, style, lens) {
  const a = lens.point(box.x, box.y);
  const b = lens.point(box.x + box.w, box.y);
  const depth = box.h > 35 ? 9 : 13;
  const thickness = Math.max(box.h > 35 ? 14 : 8, lens.point(0, box.h).y - lens.point(0, 0).y);
  const shift = (p, x, y) => ({ x: p.x + x, y: p.y + y });
  const aBack = shift(a, depth, -depth * .55);
  const bBack = shift(b, depth, -depth * .55);
  const aFront = shift(a, -depth, depth * .55);
  const bFront = shift(b, -depth, depth * .55);
  const down = p => shift(p, 0, thickness);
  function face(points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(({ x, y }, i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fill();
  }
  ctx.save();
  ctx.resetTransform();
  face([shift(aFront, 2, 5), shift(bFront, 2, 5), shift(down(bFront), 2, 5), shift(down(aFront), 2, 5)], '#20162b54');
  face([aFront, bFront, down(bFront), down(aFront)], style.edge);
  face([bFront, bBack, down(bBack), down(bFront)], '#241a37b0');
  face([aBack, bBack, bFront, aFront], style.arena);
  line(ctx, aFront.x, aFront.y, bFront.x, bFront.y, 3, style.line);
  line(ctx, aBack.x, aBack.y, bBack.x, bBack.y, 2, '#fff8ef61');
  ctx.restore();
}

export function platform(ctx, box, style) {
  const lens = laneProjections.get(ctx);
  if (lens) return projectedPlatform(ctx, box, style, lens);
  const depth = Math.min(12, Math.max(5, box.h * .6));
  rounded(ctx, box.x + 5, box.y + 8, box.w, box.h + depth, 7, '#21172e55');
  rounded(ctx, box.x, box.y - 2, box.w, box.h + depth, 7, style.edge);
  rounded(ctx, box.x + 2, box.y - 3, box.w - 4, Math.min(10, box.h), 5, style.line);
  rounded(ctx, box.x + 5, box.y + 3, box.w - 10, 4, 2, '#fff5e361');
  if (box.h > 35) rounded(ctx, box.x + 3, box.y + 9, 6, box.h - 4, 3, '#ffffff36');
}

const avatarCollectors = new WeakMap();

export function collectAvatars(ctx, collect) {
  avatarCollectors.set(ctx, collect);
}

export function avatar(ctx, actor, kit, { size = 1, shadow = true, time = 0 } = {}) {
  const flip = actor.face === -1 ? -1 : 1;
  const speed = Math.min(1, Math.abs(actor.vx ?? 0) / 260 + Math.abs(actor.vy ?? 0) / 550);
  const step = Math.sin(time * 17 + (actor.index ?? 0)) * speed;
  ctx.save();
  ctx.translate(actor.x, actor.y);
  ctx.scale(size, size);
  if (shadow) {
    ctx.fillStyle = '#1810254d';
    ctx.beginPath();
    ctx.ellipse(0, 2, 21, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const collector = avatarCollectors.get(ctx);
  if (collector) {
    ctx.restore();
    collector(actor, kit, size, time);
    return;
  }
  ctx.scale(flip, 1);
  const body = kit.color;
  const outfit = kit.shirt === 2 ? body : kit.tones[kit.shirtColor];
  const shorts = kit.shorts === 3 ? body : kit.tones[kit.shortsColor];
  const hair = kit.tones[kit.hairColor];
  for (const side of [-1, 1]) {
    const stride = side * step;
    rounded(ctx, side * 8 - 5 + stride * 3, -15 + stride * 2, 10, 15, 3, shorts);
    rounded(ctx, side * 8 - 6 + stride * 5, -5 + Math.min(0, stride) * 4, 13, 6, 2, body);
  }
  rounded(ctx, -15, -33, 30, 21, 5, outfit);
  const bump = (actor.bumpAnimation ?? 0) > .10;
  if (bump) {
    line(ctx, -15, -29, -26, -48, 7, body);
    line(ctx, 15, -29, 26, -48, 7, body);
  } else {
    rounded(ctx, -20 + step * 2, -30, 8, 15, 3, body);
    const hand = (actor.swing ?? 0) > 0;
    rounded(ctx, 13, hand ? -31 : -29 - step * 2, hand ? 18 : 8, hand ? 8 : 15, 3, body);
  }
  rounded(ctx, -20, -59, 40, 29, 8, body);
  rounded(ctx, -17, -56, 20, 2, 1, '#fff8ff52');
  if (kit.hair !== 3) {
    rounded(ctx, -21, -62, 41, kit.hair === 2 ? 10 : 8, 4, hair);
    if ([1, 4, 6].includes(kit.hair)) {
      for (let i = 0; i < 4; i++) rounded(ctx, -17 + i * 9, -64 - i % 2 * 3, 9, 8, 3, hair);
    }
    if (kit.hair === 5) rounded(ctx, -24, -61, 8, 23, 4, hair);
  }
  for (const x of [-6, 9]) {
    if (kit.glasses === 2) rounded(ctx, x - 5, -51, 13, 11, 3, '#241a31');
    else {
      if (kit.glasses === 1) rounded(ctx, x - 5, -51, 13, 11, 2, '#241a31');
      rounded(ctx, x - 3, -49, 9, kit.eyes === 1 ? 5 : 7, 2, '#fff6e8');
      rounded(ctx, x + 1, -48, 4, 5, 1, ['#281a34','#296b9b','#32665c','#a35736','#7844a7'][kit.eyeColor]);
    }
  }
  rounded(ctx, 4, -38, 8, 2, 1, kit.tones[5]);
  if (kit.beard > 0) rounded(ctx, 3, kit.beard === 1 ? -40 : -36, 11, 3, 1, hair);
  ctx.restore();
}

export function topBody(x, y, index) {
  return { x, y, vx: 0, vy: 0, index, face: index ? -1 : 1, cool: 0, dashTime: 0 };
}

export function steer(body, input, dt, speed = 265, power = 1500) {
  const scale = Math.max(1, Math.hypot(input.x, input.y));
  body.vx = approach(body.vx, input.x * speed / scale, power * dt);
  body.vy = approach(body.vy, input.y * speed / scale, power * dt);
  if (Math.abs(input.x) > .10) body.face = Math.sign(input.x);
  body.x += body.vx * dt;
  body.y += body.vy * dt;
}

export function bump(a, b, diameter, bounce = .7) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const distance = Math.hypot(dx, dy);
  if (distance >= diameter) return false;
  const nx = distance > .001 ? dx / distance : 1;
  const ny = distance > .001 ? dy / distance : 0;
  const overlap = (diameter - distance) * .5;
  a.x += nx * overlap;
  a.y += ny * overlap;
  b.x -= nx * overlap;
  b.y -= ny * overlap;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing < 0) {
    const force = closing * (1 + bounce) * .5;
    a.vx -= nx * force;
    a.vy -= ny * force;
    b.vx += nx * force;
    b.vy += ny * force;
  }
  return true;
}
