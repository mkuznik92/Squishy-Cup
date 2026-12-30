export const raceField = { width: 1280, height: 720, laps: 5 };

const layouts = [
  ['Owal', 100, [[250,142],[1030,142],[1150,223],[1150,501],[1028,590],[248,590],[130,505],[130,223]]],
  ['Szykana', 88, [[145,212],[302,119],[519,119],[659,231],[851,231],[1014,119],[1145,180],[1145,492],[993,597],[699,597],[540,488],[355,488],[203,590],[114,468]]],
  ['Dwie wyspy', 94, [[133,216],[233,127],[401,127],[529,254],[725,254],[858,125],[1040,125],[1150,205],[1150,515],[1043,600],[860,600],[721,468],[545,468],[410,600],[239,600],[132,523]]],
  ['Bumerang', 94, [[170,147],[376,115],[607,203],[870,271],[1067,244],[1160,337],[1134,534],[954,605],[743,579],[531,503],[310,493],[158,420],[127,288]]],
  ['Zamek', 90, [[120,233],[226,130],[420,130],[420,275],[620,275],[620,133],[1010,133],[1150,244],[1150,501],[1030,594],[770,594],[770,470],[550,470],[550,594],[255,594],[118,506]]],
  ['Trójkąt', 104, [[635,117],[954,166],[1142,312],[1116,526],[967,589],[340,596],[151,530],[145,365],[306,227]]],
  ['Błyskawica', 88, [[128,213],[231,124],[462,124],[611,195],[860,124],[1092,134],[1158,263],[1055,329],[901,403],[1094,469],[1110,574],[947,610],[746,548],[567,623],[329,579],[132,503],[106,352]]],
  ['Podkowa', 90, [[181,180],[491,117],[974,117],[1130,185],[1128,270],[897,270],[759,230],[640,278],[640,399],[751,463],[905,430],[1130,430],[1130,549],[1014,608],[420,608],[169,548],[120,402],[120,292]]],
  ['Port', 92, [[145,162],[540,115],[690,160],[690,296],[868,324],[1030,180],[1158,232],[1141,513],[1037,602],[827,602],[684,540],[531,540],[390,606],[182,583],[120,420]]],
];

const mix = (a, b, t) => a + (b - a) * t;
const half = (a, b) => [mix(a[0], b[0], .5), mix(a[1], b[1], .5)];

function sample(points) {
  const path = [];
  for (let i = 0; i < points.length; i++) {
    const corner = points[i];
    const start = half(points.at(i - 1), corner);
    const end = half(corner, points[(i + 1) % points.length]);
    for (let j = 0; j < 12; j++) {
      const t = j / 12;
      const x = mix(mix(start[0], corner[0], t), mix(corner[0], end[0], t), t);
      const y = mix(mix(start[1], corner[1], t), mix(corner[1], end[1], t), t);
      path.push({ x, y });
    }
  }
  return path;
}

export function nearestTrackPoint(track, x, y) {
  let nearest = Infinity;
  let position = 0;
  for (const { from, dx, dy, length, start } of track.segments) {
    const offsetX = x - from.x;
    const offsetY = y - from.y;
    const t = Math.max(0, Math.min(1, (offsetX * dx + offsetY * dy) / (length * length)));
    const rx = offsetX - t * dx;
    const ry = offsetY - t * dy;
    const square = rx * rx + ry * ry;
    if (square < nearest) {
      nearest = square;
      position = start + length * t;
    }
  }
  return { distance: Math.sqrt(nearest), position };
}

export function distanceToTrack(track, x, y) {
  return nearestTrackPoint(track, x, y).distance;
}

export function trackPoint(track, position) {
  const d = ((position % track.length) + track.length) % track.length;
  const segment = track.segments.find(item => d < item.start + item.length) ?? track.segments.at(-1);
  const fraction = (d - segment.start) / segment.length;
  return {
    x: segment.from.x + segment.dx * fraction,
    y: segment.from.y + segment.dy * fraction,
    tx: segment.dx / segment.length,
    ty: segment.dy / segment.length,
  };
}

function scenery(track, id) {
  let seed = 5939 + id * 1093;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const obstacles = [];
  for (let i = 0; i < 170 && obstacles.length < 27; i++) {
    const x = 26 + random() * (raceField.width - 52);
    const y = 33 + random() * (raceField.height - 66);
    const radius = 11 + random() * 10;
    if (distanceToTrack(track, x, y) < track.width / 2 + radius + 24) continue;
    if (obstacles.some(other => Math.hypot(x - other.x, y - other.y) < radius + other.radius + 22)) continue;
    obstacles.push({ x, y, radius, kind: random() < .67 ? 'tree' : 'crate', angle: random() * Math.PI });
  }
  return obstacles;
}

function createTrack([name, width, corners], id) {
  const points = sample(corners);
  let length = 0;
  let longest;
  const segments = points.map((from, i) => {
    const to = points[(i + 1) % points.length];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const segment = { from, dx, dy, length: Math.hypot(dx, dy), start: length };
    length += segment.length;
    if (!longest || longest.length < segment.length) longest = segment;
    return segment;
  });
  const start = longest.start + longest.length / 2;
  const track = { id, name, width, points, segments, length, start };
  track.checkpointCount = 2;
  const gates = track.checkpointCount + 1;
  track.gates = Array.from({ length: gates }, (_, index) => trackPoint(track, start + index * length / gates));
  track.obstacles = scenery(track, id);
  return track;
}

export const raceTracks = layouts.map(createTrack);

export function drawRaceTrack(random = Math.random) {
  return raceTracks[Math.floor(random() * raceTracks.length)];
}
