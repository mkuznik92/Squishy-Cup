import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const eyeColors = ['#322337', '#397cca', '#39845e', '#a56136', '#845ec1'];

function box(group, color, size, position, radius = .09) {
  const mesh = new THREE.Mesh(
    new RoundedBoxGeometry(...size, 3, radius),
    new THREE.MeshStandardMaterial({ color, roughness: .48 }),
  );
  mesh.position.set(...position);
  group.add(mesh);
  return mesh;
}

function makeLegs(model, player) {
  return [-1, 1].map(sign => {
    const hip = new THREE.Group();
    hip.position.set(sign * .235, .79, .01);
    model.add(hip);
    box(hip, player.color, [.30, .32, .40], [0, -.14, 0]);
    const knee = new THREE.Group();
    knee.position.y = -.25;
    hip.add(knee);
    box(knee, player.color, [.28, .27, .38], [0, -.13, 0]);
    box(knee, player.color, [.34, .18, .54], [0, -.31, .07], .075);
    if (player.shorts !== 3) {
      const length = [.14, .24, .33][player.shorts];
      const color = player.tones[player.shortsColor];
      box(hip, color, [.35, length, .46], [0, -.06 - length / 2, 0], .044);
      if (player.shorts === 2) box(knee, color, [.32, .13, .43], [0, -.055, 0], .042);
    }
    return { hip, knee, sign };
  });

}
function poseLegs(legs, step, airborne = false) {
  for (const { hip, knee, sign } of legs) {
    const swing = step * sign;
    hip.rotation.x = airborne ? sign * .38 : swing * .84;
    hip.rotation.z = sign * (.065 + .10 * Math.abs(swing));
    hip.position.y = .79 + Math.max(0, -swing) * .13;
    knee.rotation.x = airborne ? .48 : .10 + Math.max(0, -swing) * .88;
  }
}

function makePongRig(model, torso, player, side) {
  const grip = new THREE.Vector3(side * 1.02, 1.27, .23);
  const legs = makeLegs(model, player);

  const freeArm = new THREE.Group();
  freeArm.position.set(-side * .56, 1.40, 0);
  torso.add(freeArm);
  box(freeArm, player.color, [.25, .66, .32], [0, -.26, 0], .105);
  if (player.shirt === 0) box(freeArm, player.tones[player.shirtColor], [.28, .28, .35], [0, -.07, 0], .075);

  const upperArm = box(model, player.shirt === 0 ? player.tones[player.shirtColor] : player.color,
    [.25, 1, .30], [0, 0, 0], .093);
  const forearm = box(model, player.color, [.23, 1, .27], [0, 0, 0], .092);
  box(model, player.color, [.24, .20, .28], grip.toArray(), .082);
  const up = new THREE.Vector3(0, 1, 0);
  const shoulder = new THREE.Vector3();
  const elbow = new THREE.Vector3();
  const segment = new THREE.Vector3();

  function connect(mesh, start, end) {
    segment.subVectors(end, start);
    mesh.scale.y = segment.length() + .10;
    mesh.quaternion.setFromUnitVectors(up, segment.normalize());
    mesh.position.copy(start).lerp(end, .5);
  }

  return {
    grip,
    pose(phase, speed, reducedMotion) {
      const amount = Math.abs(speed) * (reducedMotion ? .42 : 1);
      const step = Math.sin(phase) * amount;
      torso.position.y = amount * (.025 + .080 * Math.abs(Math.sin(phase)));
      torso.rotation.x = speed * (reducedMotion ? .035 : .11);
      torso.rotation.z = Math.cos(phase) * .044 * amount;
      freeArm.rotation.x = -step * .93;
      freeArm.rotation.z = -side * (.22 + .13 * amount);
      poseLegs(legs, step);
      // Only the shoulder follows the torso. The fist stays on the paddle handle.
      torso.updateMatrix();
      shoulder.set(side * .48, 1.34, .04).applyMatrix4(torso.matrix);
      elbow.copy(shoulder).lerp(grip, .48);
      elbow.y -= .105;
      elbow.z += .06;
      connect(upperArm, shoulder, elbow);
      connect(forearm, elbow, grip);
    },
  };
}

function makeArcadeRig(model, torso, player) {
  const legs = makeLegs(model, player);
  const arms = [-1, 1].map(side => {
    const arm = new THREE.Group();
    arm.position.set(side * .56, 1.40, 0);
    torso.add(arm);
    box(arm, player.color, [.25, .66, .32], [0, -.26, 0], .105);
    if (player.shirt === 0) box(arm, player.tones[player.shirtColor], [.28, .27, .35], [0, -.08, 0], .075);
    return { arm, side };
  });
  return {
    pose(actor, time, motion) {
      const amount = Math.min(1, Math.hypot(actor.vx ?? 0, actor.grounded === false ? 0 : actor.vy ?? 0) / 315);
      const step = motion ? Math.sin(time * 17 + (actor.index ?? 0)) * amount : 0;
      const airborne = actor.grounded === false;
      const volley = Math.min(1, (actor.bumpAnimation ?? 0) / .20);
      const swing = Math.min(1, (actor.swing ?? 0) / .17);
      poseLegs(legs, step, airborne);
      torso.position.y = Math.abs(step) * .095 + volley * .08;
      torso.rotation.z = step * .078;
      for (const { arm, side } of arms) {
        const reaching = side === 1 ? swing : swing * .22;
        arm.rotation.x = -step * side * .69 - volley * .78 - reaching * 1.15;
        arm.rotation.z = side * (-.13 - volley * 2.26 - reaching * .35 - Number(airborne) * .25);
      }
    },
  };
}

function figure(player, pongSide, arcade = false) {
  const model = new THREE.Group();
  const animated = pongSide || arcade;
  const root = animated ? new THREE.Group() : model;
  if (animated) model.add(root);
  const bodyColor = player.color;
  const hair = player.tones[player.hairColor];
  const eye = eyeColors[player.eyeColor];
  const shirt = player.tones[player.shirtColor];
  const shorts = player.tones[player.shortsColor];
  const dark = '#251b32';

  box(root, bodyColor, [1.32, .94, .94], [0, 1.94, 0], .18);
  box(root, bodyColor, [.91, .78, .65], [0, 1.10, 0], .12);
  if (!animated) {
    for (const side of [-1, 1]) {
      const arm = box(root, bodyColor, [.25, .66, .32], [side * .57, 1.14, 0], .105);
      arm.rotation.z = side * .11;
      box(root, bodyColor, [.31, .49, .43], [side * .236, .49, .01], .09);
      box(root, bodyColor, [.34, .18, .56], [side * .236, .23, .075], .075);
      if (player.shirt === 0) {
        const sleeve = box(root, shirt, [.28, .28, .35], [side * .56, 1.32, 0], .075);
        sleeve.rotation.z = side * .11;
      }
    }
  }
  if (player.shirt !== 2) {
    box(root, shirt, [.94, .66, .68], [0, 1.13, 0], .11);
    box(root, bodyColor, [.29, .10, .025], [0, 1.421, .325], .042);
    box(root, '#fff5e0', [.17, .11, .018], [.24, 1.20, .346], .018);
  }
  if (player.shorts !== 3) {
    const lengths = [.14, .26, .37];
    const length = lengths[player.shorts];
    box(root, shorts, [.92, .16, .69], [0, .78, 0], .055);
    if (!animated) {
      for (const side of [-1, 1]) {
        box(root, shorts, [.34, length, .47], [side * .236, .75 - length / 2, .015], .045);
      }
    }
  }

  for (const side of [-1, 1]) {
    const x = side * .255;
    if (player.eyes === 2) {
      const lid = box(root, eye, [.24, .085, .045], [x, 1.974, .477], .034);
      lid.rotation.z = side * -.16;
    } else {
      const height = player.eyes === 0 ? .223 : .133;
      box(root, '#fff8ef', [.265, height, .058], [x, 1.98, .464], .054);
      box(root, eye, [.118, height * .74, .034], [x + .027, 1.978, .50], .045);
      box(root, '#fffdfb', [.035, .043, .02], [x + .05, 2.003, .521], .014);
    }
    box(root, player.tones[0], [.15, .052, .023], [side * .428, 1.812, .473], .024);
  }

  if (player.hair === 0) {
    box(root, hair, [1.33, .24, .95], [0, 2.34, -.045], .105);
    for (let i = 0; i < 3; i++) {
      const tuft = box(root, hair, [.29, .22, .29], [-.42 + i * .29, 2.265 + i * .035, .40], .085);
      tuft.rotation.z = -.23;
    }
  }
  if (player.hair === 1) {
    box(root, hair, [1.22, .16, .86], [0, 2.36, -.065], .069);
    for (let i = 0; i < 5; i++) {
      box(root, hair, [.22, .29 + (i % 2) * .10, .47], [-.44 + i * .22, 2.45, .05], .07);
    }
  }
  if (player.hair === 2) {
    box(root, hair, [1.43, .29, .99], [0, 2.33, -.05], .123);
    for (const side of [-1, 1]) {
      box(root, hair, [.22, .45, .63], [side * .61, 2.17, -.095], .076);
    }
  }

  if (player.hair === 4) {
    for (let i = 0; i < 4; i++) {
      const height = [.28, .40, .34, .25][i];
      box(root, hair, [.24, height, .26], [0, 2.27 + height / 2, .43 - i * .235], .063);
    }
  }
  if (player.hair === 5) {
    box(root, hair, [1.32, .22, .97], [0, 2.34, -.08], .10);
    box(root, hair, [.27, .33, .38], [.56, 2.38, -.45], .097);
    const ponytail = box(root, hair, [.28, .64, .37], [.73, 2.13, -.53], .107);
    ponytail.rotation.z = .24;
    box(root, '#fff0d6', [.29, .064, .35], [.61, 2.37, -.51], .03);
  }
  if (player.hair === 6) {
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        const curl = box(root, hair, [.35, .29, .39], [-.50 + col * .33, 2.37 + (col % 2) * .075, .31 - row * .43], .127);
        curl.rotation.z = (col - 2) * .17;
      }
    }
  }

  if (player.beard === 1) {
    for (const side of [-1, 1]) {
      const moustache = box(root, hair, [.24, .082, .043], [side * .10, 1.805, .506], .03);
      moustache.rotation.z = side * -.22;
    }
  }
  if (player.beard === 2) {
    box(root, hair, [.74, .24, .14], [0, 1.64, .425], .082);
  }
  if (player.beard === 3) {
    box(root, hair, [.24, .24, .11], [0, 1.62, .465], .071);
  }
  if (player.beard === 4) {
    for (const side of [-1, 1]) {
      box(root, hair, [.145, .33, .13], [side * .57, 1.84, .40], .048);
      box(root, hair, [.22, .10, .088], [side * .47, 1.71, .445], .038);
    }
  }
  if (player.beard === 5) {
    for (let col = -4; col <= 4; col++) {
      for (let row = 0; row < 2; row++) {
        box(root, hair, [.024, .027, .028], [col * .085 + row * .02, 1.63 + row * .056 + Math.abs(col) * .018, .46], .012);
      }
    }
  }
  box(root, player.tones[5], [.16, .05, .025], [0, 1.736, .492], .023);
  if (player.glasses) {
    const tint = player.glasses === 2 ? player.tones[3] : dark;
    for (const side of [-1, 1]) {
      const x = side * .255;
      if (player.glasses === 2) {
        box(root, tint, [.404, .225, .055], [x, 1.98, .55], .060);
        box(root, player.tones[0], [.21, .026, .016], [x, 2.033, .586], .01).rotation.z = .26;
      } else {
        for (const y of [1.865, 2.095]) box(root, tint, [.366, .042, .054], [x, y, .546], .017);
        for (const edge of [-1, 1]) box(root, tint, [.042, .221, .054], [x + edge * .165, 1.98, .546], .016);
      }
    }
    box(root, tint, [.15, .042, .05], [0, 1.99, .545], .017);
  }
  const rig = pongSide ? makePongRig(model, root, player, pongSide) : arcade ? makeArcadeRig(model, root, player) : null;
  return { model, rig };
}

function release(group) {
  group.traverse(object => {
    object.geometry?.dispose();
    object.material?.dispose();
  });
}

function lightCharacters(scene) {
  scene.add(new THREE.HemisphereLight('#fff5fc', '#77658a', 2.45));
  const key = new THREE.DirectionalLight('#fff4e4', 3.1);
  key.position.set(-3, 5, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#f0d7ff', 1.6);
  rim.position.set(2, 3, -3);
  scene.add(rim);
}

export function mountArcadeModels(host, kits, { width, height, tilt }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  } catch {
    return null;
  }
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.31;
  renderer.domElement.className = 'arcade-models';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height, false);
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, width, height, 0, 1, 1000);
  camera.position.z = 480;
  lightCharacters(scene);
  const models = kits.map(kit => {
    const parts = figure(kit, 0, true);
    scene.add(parts.model);
    return parts;
  });
  return {
    draw(poses, motion) {
      models.forEach(({ model }) => { model.visible = false; });
      poses.forEach(({ actor, index, size, time }, depth) => {
        const { model, rig } = models[index];
        model.visible = true;
        model.position.set(actor.x, height - actor.y - 2, depth * 65);
        model.scale.setScalar(size * 22);
        model.rotation.set(tilt, actor.face === -1 ? -.56 : .69, 0);
        rig.pose(actor, time, motion);
      });
      renderer.render(scene, camera);
    },
    dispose() {
      models.forEach(({ model }) => release(model));
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

export function mountPreview(container, initial, { angle = .18, stage = true, pongSide = 0 } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  } catch {
    return mountFallback(container, initial, stage, pongSide);
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.31;
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera();
  camera.position.set(3.2, 2.9, 8);
  camera.lookAt(0, 1.40, 0);
  lightCharacters(scene);

  const pedestal = new THREE.Group();
  const base = stage && box(pedestal, initial.tones[2], [2.28, .24, 1.52], [0, .037, 0], .15);
  const lip = stage && box(pedestal, initial.tones[1], [2.32, .09, 1.56], [0, .154, 0], .063);
  scene.add(pedestal);
  let character;
  let rig;
  let runPhase = 0;
  let runSpeed = 0;
  let frameId;
  let lastFrame = 0;
  let reactionStart = -Infinity;
  let visible = true;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  function render(now) {
    if (rig) {
      character.rotation.y = angle;
      rig.pose(runPhase, runSpeed, motion.matches);
      renderer.render(scene, camera);
      return;
    }
    const idle = motion.matches ? 0 : Math.sin(now / 715 + angle * 3);
    const elapsed = (now - reactionStart) / 1000;
    const spring = !motion.matches && elapsed < .55
      ? Math.sin(elapsed * 20) * Math.exp(-elapsed * 5.2)
      : 0;
    character.rotation.y = angle + idle * .11 + spring * .12;
    character.rotation.z = idle * .018;
    character.scale.set(1 + spring * .048, 1 - idle * .012 - spring * .087, 1 + spring * .048);
    renderer.render(scene, camera);
  }

  function tick(now) {
    frameId = undefined;
    if (!visible || motion.matches) return;
    if (now - lastFrame >= 30) {
      lastFrame = now;
      render(now);
    }
    frameId = requestAnimationFrame(tick);
  }

  function syncMotion() {
    if (rig || motion.matches) render(performance.now());
    else if (visible && frameId === undefined) frameId = requestAnimationFrame(tick);
  }

  function resizePreview() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    const halfHeight = Math.max(stage || rig ? 1.54 : 1.4, 1.36 * height / width);
    const halfWidth = halfHeight * width / height;
    const center = new THREE.Vector3();
    if (rig) {
      // Frame the fist at the canvas center so its position matches the court's handle.
      camera.updateMatrixWorld();
      character.updateMatrixWorld();
      center.copy(rig.grip).applyMatrix4(character.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    }
    camera.top = center.y + halfHeight;
    camera.bottom = center.y - halfHeight;
    camera.left = center.x - halfWidth;
    camera.right = center.x + halfWidth;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    render(performance.now());
  }

  function update(player) {
    if (character) {
      scene.remove(character);
      release(character);
      reactionStart = performance.now();
    }
    if (stage) {
      base.material.color.set(player.tones[2]);
      lip.material.color.set(player.tones[1]);
    }
    const figureParts = figure(player, pongSide);
    character = figureParts.model;
    rig = figureParts.rig;
    scene.add(character);
    render(performance.now());
  }

  const resize = new ResizeObserver(resizePreview);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMotion();
  });
  update(initial);
  resizePreview();
  resize.observe(container);
  visibility.observe(container);
  motion.addEventListener('change', syncMotion);
  syncMotion();
  return { update, setRunPose(phase, speed) {
    if (!rig || (phase === runPhase && speed === runSpeed)) return;
    runPhase = phase;
    runSpeed = speed;
    render(performance.now());
  }, dispose() {
    cancelAnimationFrame(frameId);
    resize.disconnect();
    visibility.disconnect();
    motion.removeEventListener('change', syncMotion);
    release(character);
    release(pedestal);
    renderer.dispose();
    renderer.forceContextLoss();
  } };
}

function mountFallback(container, initial, stage, pongSide) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 300;
  canvas.className = 'preview-fallback';
  container.append(canvas);
  const ctx = canvas.getContext('2d');
  let player = initial;
  let runPhase = 0;
  let runSpeed = 0;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function block(x, y, w, h, color, radius = 12) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  }
  function update(p, react = true) {
    player = p;
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 300, 300);
    if (pongSide) ctx.translate(-pongSide * 68, -34);
    const hair = p.tones[p.hairColor];
    const iris = eyeColors[p.eyeColor];
    const shirt = p.tones[p.shirtColor];
    const shorts = p.tones[p.shortsColor];
    if (stage) block(64, 259, 172, 24, p.tones[2]);
    const step = Math.sin(runPhase) * Math.abs(runSpeed) * (motion.matches ? .48 : 1);
    for (const x of [115, 156]) {
      const stride = x === 115 ? step : -step;
      block(x + stride * 10, 211 + Math.min(0, stride) * 13, 29, 52, p.color);
      block(x - 4 + stride * 15, 248 + stride * 21, 36, 16, p.color, 6);
      if (p.shorts < 3) block(x - 1 + stride * 5, 210, 31, [15, 26, 34][p.shorts], shorts, 5);
    }
    for (const x of [94, 184]) {
      if ((x === 94 ? -1 : 1) === pongSide) {
        block(pongSide === 1 ? 184 : 73, 176, 43, 16, p.color, 6);
        block(142 + pongSide * 68, 175, 16, 18, p.color, 6);
      } else {
        block(x - step * 6, 168 + step * 9, 22, 59, p.color);
        if (p.shirt === 0) block(x - 1, 166, 25, 28, shirt);
      }
    }
    block(110, 161, 80, 57, p.shirt < 2 ? shirt : p.color);
    block(96, 75, 108, 91, p.color, 19);
    if (p.hair === 0) block(94, 69, 112, 23, hair);
    if (p.hair === 1) for (let x = 97; x < 198; x += 22) block(x, 61 + x % 4 * 3, 22, 36, hair);
    if (p.hair === 2) block(90, 68, 120, 35, hair);
    if (p.hair === 4) block(138, 50, 25, 37, hair, 8);
    if (p.hair === 5) {
      block(94, 65, 110, 26, hair);
      block(194, 73, 26, 60, hair);
      block(195, 86, 23, 5, '#fff0d6', 3);
    }
    if (p.hair === 6) for (let i = 0; i < 5; i++) block(93 + i * 22, 58 + i % 2 * 6, 28, 32, hair, 11);
    for (const x of [117, 161]) {
      if (p.eyes === 2) block(x, 119, 22, 6, iris, 3);
      else {
        block(x, 111, 23, p.eyes === 0 ? 21 : 14, '#fff8ef', 7);
        block(x + 9, 113, 9, p.eyes === 0 ? 15 : 10, iris, 4);
      }
      if (p.glasses === 2) block(x - 5, 107, 33, 24, p.tones[3], 6);
      if (p.glasses === 1) {
        ctx.strokeStyle = '#251b32';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x - 5, 106, 33, 27, 6);
        ctx.stroke();
        block(144, 117, 13, 3, '#251b32', 1);
      }
    }
    block(143, 143, 14, 5, p.tones[5], 2);
    if (p.beard === 1) block(136, 137, 28, 6, hair, 3);
    if (p.beard === 2) block(121, 149, 58, 15, hair, 5);
    if (p.beard === 3) block(141, 149, 18, 19, hair, 5);
    if (p.beard === 4) for (const x of [100, 188]) block(x, 122, 12, 24, hair, 4);
    if (p.beard === 5) for (let i = -4; i <= 4; i++) block(148 + 6 * i, 153 - Math.abs(i), 3, 3, hair, 1);
    if (react && !motion.matches) {
      canvas.getAnimations().forEach(animation => animation.cancel());
      canvas.animate([{ scale: '1' }, { scale: '1.035 .965' }, { scale: '1' }], 300);
    }
  }
  update(initial, false);
  return { update, setRunPose(phase, speed) {
    if (!pongSide || (phase === runPhase && speed === runSpeed)) return;
    runPhase = phase;
    runSpeed = speed;
    update(player, false);
  }, dispose() {} };
}
