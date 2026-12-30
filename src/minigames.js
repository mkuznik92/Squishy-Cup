import { arcadeGames } from './arcade.js';

export const games = [
  { id: 'pong', name: 'PONG' },
  { id: 'race', name: 'Race' },
  ...arcadeGames.map(({ id, name, short }) => ({ id, name, short })),
];

export const styles = [
  { id: 'arcade', name: 'Plastik arcade', arena: '#aaa1f9', edge: '#6851bb', line: '#fff3ff', ball: '#ffe487', players: ['#ff6a69', '#4eedbe'] },
  { id: 'neon', name: 'Neon', arena: '#251e48', edge: '#171129', line: '#c4a8f3', ball: '#fff0a0', players: ['#ff3f98', '#36dbff'] },
  { id: 'foam', name: 'Matowa pianka', arena: '#f5c27e', edge: '#9e5e3d', line: '#fff4d9', ball: '#fff2a1', players: ['#f5533b', '#249fa2'] },
  { id: 'metal', name: 'Emaliowany metal', arena: '#476d7e', edge: '#233c49', line: '#d8f1ff', ball: '#ffffff', players: ['#ffb145', '#a8ed63'] },
];

const OPTIONS_KEY = 'squishy-cup:tournament-options:v1';

export function loadOptions() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(OPTIONS_KEY));
  } catch {
    // The defaults also work when browser storage is unavailable.
  }
  return {
    count: Number.isInteger(saved?.count) ? Math.min(games.length, Math.max(1, saved.count)) : games.length,
    blocked: Array.isArray(saved?.blocked) ? games.filter(game => saved.blocked.includes(game.id)).map(game => game.id) : [],
  };
}

export function saveOptions(options) {
  try {
    localStorage.setItem(OPTIONS_KEY, JSON.stringify(options));
  } catch {
    // The current selection remains active in memory.
  }
}

export function availableGames(options) {
  return games.filter(game => !options.blocked.includes(game.id));
}

export function drawOrder(options, random = Math.random) {
  const shuffled = availableGames(options);
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, options.count);
}

export function createTournament(players, order, developer = false, random = Math.random) {
  let previousStyle;
  return {
    players: players.map(player => ({ ...player })),
    order,
    developer,
    results: [],
    startMinigame() {
      const game = order[this.results.length];
      if (!game) return null;
      const pool = styles.filter(style => style !== previousStyle);
      const style = pool[Math.floor(random() * pool.length)];
      previousStyle = style;
      return { ...game, style };
    },
  };
}

export async function playIntro() {
  // The finished intro will play here before the title screen is shown.
}
