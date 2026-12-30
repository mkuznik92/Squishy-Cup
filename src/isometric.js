/** The ground axes use equal 30° slopes. Single-lane platformers use a shallower
 * orthographic view so the entire jump height and both ends of a lane fit on TV. */
export function isometricProjection(width, height, plane = 'ground') {
  const scale = Math.min((width - 72) / (width + height), (height - 72) * Math.sqrt(3) / (width + height));
  const ax = plane === 'ground' ? scale : .74;
  const ay = plane === 'ground' ? scale / Math.sqrt(3) : .22;
  const bx = plane === 'ground' ? -scale : 0;
  const by = plane === 'ground' ? ay : .55;
  const centerY = height / 2 - (plane === 'ground' ? 7 : 0);
  const x = width / 2 - (ax * width + bx * height) / 2;
  const y = centerY - (ay * width + by * height) / 2;
  return {
    width, height, scale, centerY,
    point(px, py) { return { x: x + ax * px + bx * py, y: y + ay * px + by * py }; },
    transform(ctx) { ctx.transform(ax, ay, bx, by, x, y); },
    movement(screenX, screenY) {
      const px = by * screenX - bx * screenY;
      const py = -ay * screenX + ax * screenY;
      const strength = Math.min(1, Math.hypot(screenX, screenY));
      const length = Math.hypot(px, py) || 1;
      return { x: strength * px / length, y: strength * py / length };
    },
  };
}

function polygon(ctx, points, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  points.forEach(({ x, y }, index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fill();
}

export function paintDeck(ctx, projection, { edge, arena }, depth = 14) {
  const corner = (x, y) => projection.point(x, y);
  const front = corner(projection.width, projection.height);
  const left = corner(0, projection.height);
  const right = corner(projection.width, 0);
  const back = corner(0, 0);
  const lower = (point, distance = depth) => ({ x: point.x, y: point.y + distance });
  polygon(ctx, [lower(back, depth + 5), lower(right, depth + 5), lower(front, depth + 5), lower(left, depth + 5)], '#20152b48');
  polygon(ctx, [left, front, lower(front), lower(left)], edge);
  polygon(ctx, [front, right, lower(right), lower(front)], '#21192d');
  polygon(ctx, [back, right, front, left], arena);
}
