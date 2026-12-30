import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function piece(group, color, size, position, radius = 3) {
  const mesh = new THREE.Mesh(
    new RoundedBoxGeometry(...size, 2, radius),
    new THREE.MeshStandardMaterial({ color, roughness: .57 }),
  );
  mesh.position.set(...position);
  group.add(mesh);
}

function makeCar(color) {
  const car = new THREE.Group();
  piece(car, '#1f192d', [40, 6, 21], [0, 3, 0]);
  piece(car, color, [40, 9, 20], [0, 7, 0]);
  piece(car, '#302747', [17, 7, 15], [-3, 13, 0]);
  piece(car, '#a3c6e7', [4, 5, 14], [6, 13, 0], 1.5);
  for (const axle of [-12, 12]) {
    for (const side of [-1, 1]) {
      piece(car, '#181625', [9, 7, 5], [axle, 3.5, side * 11], 1.8);
      piece(car, '#fff2b5', [3, 3, 5], [19, 8, side * 6], 1);
    }
  }
  return car;
}

function makeObstacle(obstacle, palette) {
  const model = new THREE.Group();
  const { x, y, radius, angle, kind } = obstacle;
  model.position.set(x, 0, y);
  model.rotation.y = -angle;
  if (kind === 'tree') {
    piece(model, '#754957', [radius * .52, radius * 1.22, radius * .53], [0, radius * .6, 0]);
    piece(model, palette.canopy, [radius * 1.7, radius * 1.1, radius * 1.65], [0, radius * 1.32, 0], radius * .36);
    piece(model, palette.canopy, [radius * 1.28, radius * .71, radius * 1.31], [-radius * .10, radius * 1.85, 0], radius * .3);
  } else {
    piece(model, palette.crate, [radius * 1.65, radius * 1.27, radius * 1.65], [0, radius * .62, 0], 3);
    for (const side of [-1, 1]) {
      piece(model, '#d6a77d', [radius * 1.49, 2, radius * .23], [0, radius * 1.27, side * radius * .49], 1);
    }
  }
  return model;
}

export function mountRaceModels(host, track, style, palette, projection) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  } catch {
    return null;
  }
  const { width, height, scale, centerY } = projection;
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height, false);
  renderer.domElement.className = 'race-models';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  const zoom = scale * Math.sqrt(2);
  const offset = centerY - height / 2;
  const camera = new THREE.OrthographicCamera(-width / (2 * zoom), width / (2 * zoom),
    (height / 2 + offset) / zoom, (-height / 2 + offset) / zoom, 1, 3500);
  camera.position.set(width / 2 + 900, 900, height / 2 + 900);
  camera.lookAt(width / 2, 0, height / 2);
  scene.add(new THREE.HemisphereLight('#fff1df', '#686090', 2.5));
  const key = new THREE.DirectionalLight('#fff4e8', 2.75);
  key.position.set(-5, 11, 6);
  scene.add(key);
  track.obstacles.forEach(obstacle => scene.add(makeObstacle(obstacle, palette)));
  const cars = style.players.map(color => {
    const car = makeCar(color);
    scene.add(car);
    return car;
  });
  return {
    draw(states) {
      states.forEach((car, index) => {
        cars[index].position.set(car.x, 0, car.y);
        cars[index].rotation.y = -car.angle;
      });
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse(object => {
        object.geometry?.dispose();
        object.material?.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
