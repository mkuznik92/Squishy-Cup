import './style.css';
import { eyeColors, mountPreview } from './characters.js';
import { availableGames, createTournament, drawOrder, games, loadOptions, playIntro, saveOptions } from './minigames.js';
import { mountPong } from './pong.js';
import { field as pongField } from './pong-physics.js';
import { mountWheel } from './wheel.js';
import { mountRace } from './race.js';
import { drawRaceTrack, raceField } from './race-tracks.js';
import { idleDrive } from './race-physics.js';

import { arcadeField, arcadeGames, idleArcade, mountArcade } from './arcade.js';
const gameScreens = { pong: showPong, race: showRace };

const app = document.querySelector('#app');
const chevron = direction => `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="${direction === -1 ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'}" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const padIcon = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7.5 6h9c2 0 3.4 1.2 4 3l1.2 4.8c.65 2.8-1.6 4.1-3.3 2.5l-2.7-2.4H8.3l-2.7 2.4c-1.7 1.6-3.95.3-3.3-2.5L3.5 9c.6-1.8 2-3 4-3Z" stroke="currentColor" stroke-width="1.7"/><path d="M7.5 8.5v4m-2-2h4m6.3.8h.1m2.5-2.2h.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`;

const themes = [
  { color: '#f36164', tones: ['#ffb196', '#ff857d', '#ed696f', '#9c354e', '#fff1da', '#572136'], bg: '#ffebe6', ink: '#853947' },
  { color: '#485ee7', tones: ['#bec9ff', '#8794ef', '#666ee2', '#393587', '#eaf6ff', '#25254e'], bg: '#e9eaff', ink: '#424697' },
  { color: '#b04eda', tones: ['#edb5f6', '#d588ea', '#b669db', '#6d357f', '#ffeaff', '#43254e'], bg: '#f8e6ff', ink: '#743585' },
  { color: '#008b82', tones: ['#a0ead1', '#58cdb6', '#38b4a1', '#266758', '#e9fff0', '#123b33'], bg: '#e0f6ee', ink: '#226858' },
  { color: '#e07423', tones: ['#ffdd9e', '#ffb660', '#eb9340', '#985019', '#fff4d8', '#583015'], bg: '#fff0d4', ink: '#864b23' },
  { color: '#ad3b87', tones: ['#ffc0e4', '#e879be', '#cf5bac', '#782754', '#ffedf8', '#4b1b38'], bg: '#ffe6f4', ink: '#873060' },
];
const teamPairs = [
  { title: 'Czerwony i niebieski', themes: [0, 1] },
  { title: 'Fiolet i mięta', themes: [2, 3] },
  { title: 'Pomarańcz i błękit', themes: [4, 1] },
  { title: 'Malina i turkus', themes: [5, 3] },
];
const TEAM_STEP = -1;
const START_STEP = -2;
const SHUFFLE_STEP = -3;
const PROFILE_KEY = 'squishy-cup:profiles:v1';
const shuffleIcon = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 6h2.5c5.5 0 7.5 12 13 12H21m-4-4 4 4-4 4M3 18h2.5c1.5 0 2.8-.9 3.9-2.2m5.2-7.6C15.7 6.9 17 6 18.5 6H21m-4-4 4 4-4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const firstNames = ['Chrupiący', 'Turbo', 'Sprężysty', 'Kosmiczny', 'Rozbrykany', 'Nadęty', 'Zaspany', 'Żelowy'];
const lastNames = ['Kartofel', 'Kapeć', 'Pączek', 'Ogórek', 'Pingwin', 'Kalafior', 'Klusson', 'Bąbel'];
const pick = items => items[Math.floor(Math.random() * items.length)];
const shadeNames = ['Pastelowy', 'Jasny', 'Nasycony', 'Ciemny', 'Kremowy', 'Głęboki'];
const paintColors = player => player.tones;
const sections = [
  { title: 'Twarz', fields: [
    ['eyes', 'Oczy', ['Okrągłe', 'Wąskie', 'Zadziorne']],
    ['eyeColor', 'Kolor oczu', ['Grafitowy', 'Błękitny', 'Zielony', 'Bursztynowy', 'Fioletowy'], () => eyeColors],
    ['glasses', 'Okulary', ['Brak', 'Kanciaste', 'Przeciwsłoneczne']],
  ] },
  { title: 'Włosy', fields: [
    ['hair', 'Fryzura', ['Grzywka', 'Jeżyk', 'Bob', 'Bez włosów', 'Irokez', 'Kucyk', 'Kędziorki']],
    ['hairColor', 'Kolor włosów', shadeNames, paintColors],
    ['beard', 'Zarost', ['Brak', 'Wąsy', 'Broda', 'Koźla bródka', 'Baki', 'Krótki zarost']],
  ] },
  { title: 'Ubranie', fields: [
    ['shirt', 'Koszulka', ['Krótki rękaw', 'Bezrękawnik', 'Bez koszulki']],
    ['shirtColor', 'Kolor koszulki', shadeNames, paintColors],
    ['shorts', 'Spodenki', ['Slipy', 'Bokserki', 'Spodenki ¾', 'Bez spodni']],
    ['shortsColor', 'Kolor spodenek', shadeNames, paintColors],
  ] },
];
const fields = sections.flatMap(section => section.fields);

function makePlayer(theme, name, second = false) {
  return {
    ...theme, name, generated: name, isGenerated: true,
    eyes: Number(second), eyeColor: second ? 1 : 0, hair: Number(second), hairColor: second ? 1 : 2,
    glasses: 0, beard: 0, shirt: Number(second), shirtColor: 2, shorts: 1, shortsColor: 3,
  };
}

function newPlayers() {
  const first = `${pick(firstNames)} ${pick(lastNames)}`;
  let second;
  do second = `${pick(firstNames)} ${pick(lastNames)}`; while (first === second);
  const [left, right] = teamPairs[0].themes;
  return [makePlayer(themes[left], first), makePlayer(themes[right], second, true)];
}

let screen = 'intro';
let players = [];
let previews = [];
let tournament;
let activeScreen;
const options = loadOptions();
let activeMenu = 0;
let selections = [0, 0];
let categories = [0, 0];
let teamPair = 0;
let keyboard;
const pads = [];
const previousButtons = new Map();

function saveProfiles() {
  const profiles = players.map(({ name, generated, isGenerated, ...player }) => ({
    name, generated, isGenerated,
    appearance: Object.fromEntries(fields.map(([key]) => [key, player[key]])),
  }));
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ teamPair, players: profiles }));
  } catch {
    // The current profiles remain available in memory if storage is blocked.
  }
}

function restoreProfiles() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(PROFILE_KEY));
  } catch {
    // Start with defaults if storage is blocked or the saved value is malformed.
  }
  if (Number.isInteger(saved?.teamPair) && teamPairs[saved.teamPair]) teamPair = saved.teamPair;
  players = newPlayers();
  players.forEach((player, index) => {
    applyTeam(player, teamPairs[teamPair].themes[index]);
    const profile = saved?.players?.[index];
    if (!profile) return;
    if (typeof profile.generated === 'string') player.generated = profile.generated.trim().slice(0, 24) || player.generated;
    const name = typeof profile.name === 'string' ? profile.name.trim().slice(0, 24) : '';
    player.name = name || player.generated;
    player.isGenerated = !name || profile.isGenerated === true;
    for (const [key, , values] of fields) {
      const value = profile.appearance?.[key];
      if (Number.isInteger(value) && value >= 0 && value < values.length) player[key] = value;
    }
  });
  saveProfiles();
}

function frame(name, content) {
  keyboard = undefined;
  activeScreen?.dispose();
  activeScreen = undefined;
  previews.forEach(preview => preview.dispose());
  previews = [];
  screen = name;
  app.dataset.screen = name;
  app.innerHTML = content;
  window.scrollTo(0, 0);
  updatePadStatus();
}

function footer(hints) {
  return `<footer class="footer"><span class="controller-status">${padIcon}<span data-pad-count></span></span><span class="hints">${hints}</span></footer>`;
}

function showMenu(selection = 0) {
  activeMenu = selection;
  frame('menu', `<main class="shell title-screen">
    <header class="masthead"><span class="mark">S</span><span>Squishy Cup</span><span class="mode">${padIcon} 2 graczy lokalnie</span></header>
    <div class="hero">
      <section class="hero-copy">
        <h1>Squishy<span>Cup<span class="title-dot">.</span></span></h1>
        <nav class="menu" aria-label="Menu główne">
          <button type="button" class="menu-item primary" data-menu="0">Nowa gra ${chevron(1)}</button>
          <button type="button" class="menu-item secondary" data-menu="1">Opcje ${chevron(1)}</button>
          <button type="button" class="menu-item secondary" data-menu="2">Tryb deweloperski ${chevron(1)}</button>
        </nav>
      </section>
      <div class="hero-art" aria-hidden="true">
        <div class="hero-orbit"></div><i class="confetti one"></i><i class="confetti two"></i><i class="confetti three"></i><i class="confetti four"></i>
        <div class="hero-figure hero-left"></div><div class="hero-figure hero-right"></div>
      </div>
    </div>
    ${footer('<kbd>↑</kbd><kbd>↓</kbd> Wybierz <kbd>A</kbd> Zatwierdź')}
  </main>`);
  const first = makePlayer(themes[0], '');
  const second = makePlayer(themes[1], '', true);
  second.glasses = 1;
  previews.push(mountPreview(app.querySelector('.hero-left'), first, { angle: .74 }));
  previews.push(mountPreview(app.querySelector('.hero-right'), second, { angle: -.52 }));
  const items = menuItems();
  items.forEach((item, index) => {
    item.addEventListener('focus', () => setMenuSelection(index));
    item.addEventListener('click', [beginSetup, showOptions, showDeveloper][index]);
  });
  setMenuSelection(selection);
  items[selection].focus({ preventScroll: true });
}

function menuItems() {
  return [...app.querySelectorAll('[data-menu]')];
}

function setMenuSelection(index) {
  const items = menuItems();
  if (!items.length) return;
  activeMenu = (index + items.length) % items.length;
  items.forEach((item, i) => item.classList.toggle('selected', activeMenu === i));
}

function goBack() {
  if (keyboard) closeKeyboard();
  else if (screen === 'wheel') showSetup();
  else if (screen === 'result') {
    if (tournament.developer) showDeveloper();
    else showMenu();
  }
  else if (screen === 'developer') showMenu(2);
  else if (screen === 'options') showMenu(1);
  else if (screen === 'setup') {
    document.activeElement?.blur();
    showMenu();
  }
}

function bar(title) {
  return `<header class="topbar"><button type="button" class="back" data-back>${chevron(-1)} Wróć</button><h1>${title}</h1><span class="wordmark">Squishy Cup</span></header>`;
}

function showOptions() {
  frame('options', `<main class="shell options-screen competition-shell">${bar('Opcje')}
    <div class="competition-panel settings">
      <section>
        <h2 id="count-title">Liczba gier</h2>
        <div class="setting-row count-row" data-stage-nav data-count-row tabindex="0" aria-labelledby="count-title">
          <button type="button" class="secondary" data-count="-1" aria-label="Zmniejsz liczbę gier">${chevron(-1)}</button>
          <output aria-live="polite"></output>
          <button type="button" class="secondary" data-count="1" aria-label="Zwiększ liczbę gier">${chevron(1)}</button>
        </div>
      </section>
      <section>
        <h2>Czarna lista</h2>
        <div class="settings-list">${games.map(game => `<button type="button" class="setting-row" data-stage-nav data-block="${game.id}" aria-pressed="false"><strong>${game.name}</strong><span></span></button>`).join('')}</div>
        <p data-game-availability role="status"></p>
      </section>
    </div>
    ${footer('<kbd>↑</kbd><kbd>↓</kbd> Wybierz <kbd>←</kbd><kbd>→</kbd> Zmień liczbę <kbd>A</kbd> Zablokuj lub odblokuj <kbd>B</kbd> Wróć')}
  </main>`);
  bindBack();
  app.querySelectorAll('[data-count]').forEach(button => button.addEventListener('click', () => changeGameCount(Number(button.dataset.count))));
  app.querySelectorAll('[data-block]').forEach(button => button.addEventListener('click', () => {
    const id = button.dataset.block;
    options.blocked = options.blocked.includes(id) ? options.blocked.filter(item => item !== id) : [...options.blocked, id];
    saveOptions(options);
    updateOptions();
  }));
  updateOptions();
  focusStage(0);
}

function changeGameCount(delta) {
  options.count = Math.max(1, Math.min(games.length, options.count + delta));
  saveOptions(options);
  updateOptions();
}

function updateOptions() {
  app.querySelector('[data-count-row] output').value = `${options.count} / ${games.length}`;
  app.querySelector('[data-count="-1"]').disabled = options.count <= 1;
  app.querySelector('[data-count="1"]').disabled = options.count >= games.length;
  app.querySelectorAll('[data-block]').forEach(button => {
    const blocked = options.blocked.includes(button.dataset.block);
    button.setAttribute('aria-pressed', blocked);
    button.querySelector('span').textContent = blocked ? 'Zablokowana' : 'Dostępna';
  });
  const available = availableGames(options).length;
  app.querySelector('[data-game-availability]').textContent = available === 0
    ? 'Odblokuj co najmniej jedną grę, aby rozpocząć turniej.'
    : `Gry dostępne do losowania: ${available}. W turnieju: ${Math.min(available, options.count)}.`;
}

function showDeveloper() {
  const available = availableGames(options);
  frame('developer', `<main class="shell competition-shell">${bar('Tryb deweloperski')}
    <section class="competition-panel settings">
      <h2>Wybierz minigrę</h2>
      <div class="settings-list">${available.map(game => `<button type="button" class="menu-item secondary" data-stage-nav data-test="${game.id}">${game.name} ${chevron(1)}</button>`).join('')}</div>
      ${available.length ? '' : '<p>Odblokuj minigrę w Opcjach, aby ją przetestować.</p>'}
      <p>Klawiatura steruje graczem 1. <kbd>P</kbd> otwiera pauzę.</p>
    </section>
    ${footer('<kbd>↑</kbd><kbd>↓</kbd> Wybierz <kbd>A</kbd> lub <kbd>Enter</kbd> Testuj <kbd>B</kbd> Wróć')}
  </main>`);
  bindBack();
  app.querySelectorAll('[data-test]').forEach(button => button.addEventListener('click', () => {
    if (!players.length) restoreProfiles();
    const game = games.find(item => item.id === button.dataset.test);
    tournament = createTournament(players, [game], true);
    playNext();
  }));
  focusStage(0);
}

function stageItems() {
  return [...app.querySelectorAll('[data-stage-nav]')];
}

function stageIndex(items = stageItems()) {
  const index = items.findIndex(item => item.contains(document.activeElement));
  return Math.max(0, index);
}

function focusStage(index) {
  const items = stageItems();
  if (!items.length) return;
  const item = items[(index + items.length) % items.length];
  item.focus({ preventScroll: true });
  item.scrollIntoView({ block: 'nearest' });
}

function bindBack() {
  app.querySelector('[data-back]').addEventListener('click', goBack);
}

function beginSetup() {
  if (!players.length) restoreProfiles();
  selections = [0, 0];
  categories = [0, 0];
  showSetup();
}

function optionCard(player, [id, label, values, colors], step) {
  const value = player[id];
  const palette = colors?.(player);
  return `<div class="customizer" data-step="${step}" data-field="${id}">
    <div class="option-heading"><span class="field-label">${label}</span><span class="option-position" aria-hidden="true">${value + 1}/${values.length}</span></div>
    <div class="switcher">
      <button type="button" data-change="-1" aria-label="${label} – poprzedni wariant">${chevron(-1)}</button>
      <span class="option-value">${palette ? `<i class="swatch" aria-hidden="true" style="--swatch:${palette[value]}"></i>` : ''}<output aria-live="polite">${values[value]}</output></span>
      <button type="button" data-change="1" aria-label="${label} – następny wariant">${chevron(1)}</button>
    </div>
  </div>`;
}

function teamPicker() {
  const pair = teamPairs[teamPair];
  return `<div class="customizer team-picker" data-step="${TEAM_STEP}" data-field="teamPair">
    <div class="option-heading"><span class="field-label">Kolory graczy</span><span class="option-position" aria-hidden="true">${teamPair + 1}/${teamPairs.length}</span></div>
    <div class="switcher">
      <button type="button" data-change="-1" aria-label="Kolory graczy – poprzednia para">${chevron(-1)}</button>
      <span class="option-value"><span class="team-swatches" aria-hidden="true">${pair.themes.map(id => `<i class="swatch" style="--swatch:${themes[id].color}"></i>`).join('')}</span><output aria-live="polite">${pair.title}</output></span>
      <button type="button" data-change="1" aria-label="Kolory graczy – następna para">${chevron(1)}</button>
    </div>
  </div>`;
}

function applyTeam(player, themeId) {
  Object.assign(player, themes[themeId]);
}

function changeTeamPair(delta) {
  teamPair = (teamPair + delta + teamPairs.length) % teamPairs.length;
  const pair = teamPairs[teamPair];
  const picker = app.querySelector('[data-field="teamPair"]');
  picker.querySelector('output').value = pair.title;
  picker.querySelector('.option-position').textContent = `${teamPair + 1}/${teamPairs.length}`;
  pair.themes.forEach((id, index) => {
    const theme = themes[id];
    picker.querySelectorAll('.swatch')[index].style.setProperty('--swatch', theme.color);
    const player = players[index];
    applyTeam(player, id);
    const backdrop = app.querySelectorAll('.creator-side')[index];
    backdrop.style.setProperty('--side', player.ink);
    backdrop.style.setProperty('--glow', player.tones[1]);
    const panel = app.querySelector(`[data-player="${index}"]`);
    panel.style.setProperty('--team-line', player.tones[0]);
    for (const [field, , , colors] of fields) {
      if (colors) panel.querySelector(`[data-field="${field}"] .swatch`).style.setProperty('--swatch', colors(player)[player[field]]);
    }
    previews[index].update(player);
  });
  saveProfiles();
}

function playerPanel(player, index) {
  const active = categories[index];
  return `<section class="player-panel" data-player="${index}" aria-labelledby="player-h-${index}" style="--team-line:${player.tones[0]}">
    <div class="portrait">
      <h2 id="player-h-${index}">Gracz ${index + 1}${index === 0 ? '<small>Gospodarz</small>' : ''}</h2>
      ${index === 0 ? teamPicker() : ''}
      <button type="button" class="shuffle" data-shuffle data-step="${SHUFFLE_STEP}" aria-label="Losuj wygląd gracza ${index + 1}" title="Losuj wygląd">${shuffleIcon}<span>Losuj</span></button>
      <div class="player-model" role="img" aria-label="Podgląd postaci gracza ${index + 1}"></div>
    </div>
    <div class="player-controls">
      <label data-step="0" class="nickname"><span class="sr-only">Pseudonim</span>
        <span class="name-field"><input type="text" maxlength="24" autocomplete="off" spellcheck="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 15 10-10 4 4L9 19l-5 1zM13 7l4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg></span>
      </label>
      <div class="category-nav">
        <kbd aria-hidden="true">LB</kbd>
        <div class="category-tabs" role="tablist" aria-label="Wygląd gracza ${index + 1}">
          ${sections.map((section, i) => `<button type="button" role="tab" id="tab-${index}-${i}" aria-controls="group-${index}-${i}" aria-selected="${i === active}" tabindex="${i === active ? 0 : -1}" data-category="${i}">${section.title}</button>`).join('')}
        </div>
        <kbd aria-hidden="true">RB</kbd>
      </div>
      ${sections.map((section, i) => `<div id="group-${index}-${i}" role="tabpanel" aria-labelledby="tab-${index}-${i}" class="customizers" ${i === active ? '' : 'hidden'}>
        ${section.fields.map((field, step) => optionCard(player, field, step + 1)).join('')}
      </div>`).join('')}
    </div>
  </section>`;
}

function showSetup() {
  frame('setup', `<main class="shell setup-screen">
    <div class="creator-backdrop" aria-hidden="true">
      ${players.map(player => `<div class="creator-side" style="--side:${player.ink};--glow:${player.tones[1]}"></div>`).join('')}
      <div class="brick-divider"></div>
    </div>
    ${bar('Stwórzcie postacie')}
    <div class="players">${players.map(playerPanel).join('')}</div>
    <div class="start-row">
      <button type="button" class="primary start" data-start aria-describedby="start-status">Start gry <kbd aria-hidden="true">☰</kbd></button>
      <span id="start-status" role="status"></span>
    </div>
    ${footer('<kbd>↑</kbd><kbd>↓</kbd> Przejdź <kbd>←</kbd><kbd>→</kbd> Zmień <kbd>LB</kbd><kbd>RB</kbd> Zakładki <kbd>A</kbd> Wybierz <kbd>B</kbd> Wróć (P1)')}
  </main>`);
  bindBack();
  app.querySelectorAll('[data-player]').forEach((panel, index) => {
    const player = players[index];
    const input = panel.querySelector('input');
    input.value = player.name;
    previews.push(mountPreview(panel.querySelector('.player-model'), player, { angle: index ? -.08 : .4, stage: false }));
    input.addEventListener('focus', () => {
      if (player.isGenerated) input.value = '';
    });
    input.addEventListener('input', () => saveName(index, input.value));
    input.addEventListener('blur', () => commitName(index, input.value));
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing) input.blur();
    });
    panel.querySelector('.category-tabs').addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      selectCategory(index, categories[index] + (event.key === 'ArrowLeft' ? -1 : 1)).focus();
    });
    panel.querySelectorAll('[data-category]').forEach(tab => {
      tab.addEventListener('click', () => selectCategory(index, Number(tab.dataset.category)));
    });
    panel.querySelectorAll('[data-step]').forEach(row => {
      row.addEventListener('focusin', () => selectRow(index, Number(row.dataset.step), false));
    });
    panel.querySelector('[data-shuffle]').addEventListener('click', () => shufflePlayer(index));
    panel.querySelectorAll('[data-change]').forEach(button => {
      button.addEventListener('click', () => change(index, button.closest('[data-field]').dataset.field, Number(button.dataset.change)));
    });
    selectRow(index, selections[index], false);
  });
  app.querySelector('[data-start]').addEventListener('click', () => {
    selectRow(0, START_STEP, false);
    updateStartPrompt(true);
  });
}

function saveName(index, value) {
  const player = players[index];
  const clean = value.trim().slice(0, 24);
  player.name = clean || player.generated;
  player.isGenerated = !clean;
  saveProfiles();
}

function commitName(index, value) {
  saveName(index, value);
  const input = app.querySelector(`[data-player="${index}"] input`);
  if (input) input.value = players[index].name;
}

function refreshOption(index, [key, , values, colors]) {
  const player = players[index];
  const value = player[key];
  const card = app.querySelector(`[data-player="${index}"] [data-field="${key}"]`);
  const output = card.querySelector('output');
  if (output.value !== values[value]) output.value = values[value];
  card.querySelector('.option-position').textContent = `${value + 1}/${values.length}`;
  if (colors) card.querySelector('.swatch').style.setProperty('--swatch', colors(player)[value]);
  return card;
}

function shufflePlayer(index) {
  const player = players[index];
  let changed = false;
  for (const [key, , values] of fields) {
    const value = Math.floor(Math.random() * values.length);
    changed ||= player[key] !== value;
    player[key] = value;
  }
  if (!changed) {
    const [key, , values] = pick(fields);
    player[key] = (player[key] + 1) % values.length;
  }
  fields.forEach(field => refreshOption(index, field));
  previews[index].update(player);
  saveProfiles();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const icon = app.querySelector(`[data-player="${index}"] [data-shuffle] svg`);
    icon.getAnimations().forEach(animation => animation.cancel());
    icon.animate([{ transform: 'rotate(-18deg) scale(.8)' }, { transform: 'rotate(11deg) scale(1.13)' }, { transform: 'none' }], 280);
  }
}

function change(index, key, delta) {
  if (key === 'teamPair') {
    if (index === 0) changeTeamPair(delta);
    return;
  }
  const field = fields.find(([id]) => id === key);
  const values = field[2];
  const player = players[index];
  player[key] = (player[key] + delta + values.length) % values.length;
  const card = refreshOption(index, field);
  saveProfiles();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const option = card.querySelector('.option-value');
    option.getAnimations().forEach(animation => animation.cancel());
    option.animate([{ transform: `translateX(${delta * 9}px)`, opacity: .48 }, { transform: 'translateX(0)', opacity: 1 }], {
      duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)',
    });
  }
  previews[index].update(player);
}

function selectCategory(index, category) {
  const next = (category + sections.length) % sections.length;
  const panel = app.querySelector(`[data-player="${index}"]`);
  const tabs = [...panel.querySelectorAll('[data-category]')];
  if (categories[index] === next) return tabs[next];
  categories[index] = next;
  tabs.forEach((tab, i) => {
    const selected = i === next;
    tab.setAttribute('aria-selected', selected);
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
  });
  selectRow(index, 1, false);
  return tabs[next];
}

function availableSteps(index) {
  const options = sections[categories[index]].fields.map((_, step) => step + 1);
  return index === 0 ? [TEAM_STEP, SHUFFLE_STEP, 0, ...options, START_STEP] : [SHUFFLE_STEP, 0, ...options];
}

function selectRow(index, row, reveal = true) {
  const panel = app.querySelector(`[data-player="${index}"]`);
  selections[index] = row;
  panel.querySelectorAll('[data-step]').forEach(item => {
    const selected = !item.closest('[hidden]') && Number(item.dataset.step) === row;
    item.classList.toggle('pad-selected', selected);
    if (selected && reveal) item.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  if (index === 0) {
    const button = app.querySelector('[data-start]');
    button.classList.toggle('pad-selected', row === START_STEP && pads[0] !== undefined);
    if (row === START_STEP && reveal) button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

function updateStartPrompt(activated = false) {
  const prompt = app.querySelector('#start-status');
  if (!prompt) return;
  const connected = pads[0] !== undefined;
  const available = availableGames(options).length > 0;
  prompt.textContent = !available ? 'Odblokuj co najmniej jedną grę w opcjach'
    : !connected ? 'Podłącz pad 1, aby wystartować'
    : activated ? 'Naciśnij ☰ lub A na padzie 1' : 'Start należy do gracza 1';
  app.querySelector('[data-start]').classList.toggle('pad-selected', available && connected && selections[0] === START_STEP);
}

function start() {
  const order = drawOrder(options);
  if (!order.length) return updateStartPrompt();
  document.activeElement?.blur();
  tournament = createTournament(players, order);
  frame('wheel', `<main class="shell competition-shell">${bar('Koło minigier')}
    <div class="competition-panel draw-panel">
      <div class="wheel-wrap"><div class="wheel" aria-hidden="true"></div></div>
      <div class="draw-summary">
        <h2>Kolejność gier</h2>
        <ol class="draw-order" aria-live="polite"></ol>
        <p data-draw-status role="status"></p>
        <button type="button" class="menu-item primary" data-draw-next disabled>Rozpocznij pierwszą grę ${chevron(1)}</button>
      </div>
    </div>
    ${footer('<kbd>A</kbd> Dalej (P1) <kbd>B</kbd> Wróć do kreatora')}
  </main>`);
  bindBack();
  activeScreen = mountWheel(app, availableGames(options), order, playNext);
}

function playNext() {
  const match = tournament.startMinigame();
  if (match) (gameScreens[match.id] ?? showArcade)(match);
}

function showPong(match) {
  const developer = tournament.developer;
  frame('pong', `<main class="shell pong-screen">
    <header class="pong-header">
      <div class="scoreboard" aria-label="Wynik meczu">
        <div class="score-player"><span data-pong-player></span><strong data-score>0</strong></div>
        <div class="pong-title"><h1>${match.name}</h1><span>Do ${pongField.winningScore} punktów · ${match.style.name}</span></div>
        <div class="score-player"><strong data-score>0</strong><span data-pong-player></span></div>
      </div>
      <button type="button" class="back" data-match-pause>${developer ? '<kbd>P</kbd>' : '<kbd>☰</kbd>'} Pauza</button>
    </header>
    <div class="pong-stage">
      <div class="pong-field">
        <canvas width="${pongField.width}" height="${pongField.height}" aria-label="Plansza PONG"></canvas>
        <div class="pong-model pong-model-left" aria-hidden="true"></div>
        <div class="pong-model pong-model-right" aria-hidden="true"></div>
        <span class="serve-status" data-serve role="status"></span>
      </div>
    </div>
    <dialog class="match-dialog" aria-labelledby="match-dialog-title"></dialog>
    ${footer(developer ? '<kbd>W</kbd><kbd>S</kbd> lub <kbd>↑</kbd><kbd>↓</kbd> Ruch P1 <kbd>P</kbd> Pauza' : '<kbd>↑</kbd><kbd>↓</kbd> lub lewy drążek · Ruch <kbd>☰</kbd> Pauza na obu padach')}
  </main>`);
  activeScreen = mountPong(app, {
    players: tournament.players,
    style: match.style,
    developer,
    onFinish(result) {
      finishMinigame(match, result);
    },
  });
}

function showRace(match) {
  const track = drawRaceTrack();
  const developer = tournament.developer;
  frame('race', `<main class="race-screen shell">
    <div class="race-stage">
      <canvas width="${raceField.width}" height="${raceField.height}" aria-label="Tor wyścigowy ${track.name}"></canvas>
      <span class="race-countdown" data-race-countdown aria-live="polite"></span>
    </div>
    <header class="race-hud">
      ${[0, 1].map(index => `<section class="race-driver" data-race-driver aria-label="Gracz ${index + 1}">
        <div class="race-driver-heading"><span>P${index + 1}</span><strong data-race-name></strong></div>
        <div class="race-driver-lap"><span>Okrążenia</span><output data-race-lap></output></div>
        <div class="race-nitro">
          <label for="nitro-${index}">Nitro</label>
          <meter id="nitro-${index}" min="0" max="100" value="100"></meter>
          <span data-race-nitro>100%</span>
        </div>
        <div class="race-progress"><span data-race-checkpoint></span><strong data-race-place></strong></div>
        <span class="race-terrain" data-race-terrain></span>
      </section>`).join('')}
      <div class="race-title"><h1>Race</h1><p>${track.name} · ${match.style.name}</p>
        <button type="button" class="back" data-match-pause>${developer ? '<kbd>P</kbd>' : '<kbd>☰</kbd>'} Pauza</button>
      </div>
    </header>
    <dialog class="match-dialog" aria-labelledby="match-dialog-title"></dialog>
    ${footer(developer ? '<kbd>WASD</kbd> lub <kbd>↑↓←→</kbd> Jazda <kbd>Shift</kbd> Nitro <kbd>P</kbd> Pauza'
      : '<kbd>←</kbd><kbd>→</kbd> Skręt <kbd>RT</kbd> Gaz <kbd>LT</kbd> Hamulec i wstecz <kbd>A</kbd> Nitro <kbd>☰</kbd> Pauza')}
  </main>`);
  activeScreen = mountRace(app, {
    players: tournament.players,
    track,
    style: match.style,
    developer,
    onFinish(result) { finishMinigame(match, result); },
  });
}

function showArcade(match) {
  const mode = arcadeGames.find(game => game.id === match.id);
  const developer = tournament.developer;
  const move = mode.noMovement ? '' : developer ? '<kbd>WASD</kbd> lub <kbd>↑↓←→</kbd> Ruch ' : '<kbd>←</kbd><kbd>→</kbd> / drążek · Ruch ';
  const controls = mode.buttons.map(button => `<kbd>${developer ? button.key : button.pad}</kbd> ${button.label}`).join(' ');
  const actions = mode.id === 'fight' && !developer ? `${controls} <kbd>RS</kbd> Celuj` : controls;
  frame('arcade', `<main class="shell arcade-screen" data-arcade-mode="${mode.id}">
    <header class="arcade-hud">
      ${[0, 1].map(index => `<section class="arcade-player" data-arcade-player aria-label="Gracz ${index + 1}">
        <div class="arcade-driver"><span>P${index + 1}</span><strong data-arcade-name></strong></div>
        <strong class="arcade-score" data-arcade-score></strong>
        <meter aria-label="Stan gracza ${index + 1}" min="0" max="100" value="100" hidden></meter>
        <span data-arcade-detail></span>
      </section>`).join('')}
      <div class="arcade-title"><h1>${match.name}</h1><p data-arcade-label></p>
        <button type="button" class="back" data-match-pause>${developer ? '<kbd>P</kbd>' : '<kbd>☰</kbd>'} Pauza</button>
      </div>
    </header>
    <div class="arcade-stage">
      <div class="arcade-field">
        <canvas width="${arcadeField.width}" height="${arcadeField.height}" aria-label="Plansza ${match.name}"></canvas>
        <span class="arcade-status" data-arcade-status role="status"></span>
      </div>
    </div>
    <dialog class="match-dialog" aria-labelledby="match-dialog-title"></dialog>
    ${footer(`${move}${actions} <kbd>${developer ? 'P' : '☰'}</kbd> Pauza`)}
  </main>`);
  activeScreen = mountArcade(app, {
    mode, players: tournament.players, style: match.style, developer,
    onFinish(result) { finishMinigame(match, result); },
  });
}

function finishMinigame(match, result) {
  tournament.results.push({ match, ...result });
  showResult();
}

function showResult() {
  const result = tournament.results.at(-1);
  const { winner, score, forfeited, match, scoreLabel } = result;
  const more = tournament.results.length < tournament.order.length;
  const tally = [0, 0];
  tournament.results.forEach(round => { if (round.winner !== null) tally[round.winner]++; });
  const title = tournament.developer ? 'Wynik testu' : more ? 'Wynik rundy' : 'Koniec turnieju';
  frame('result', `<main class="shell competition-shell">${bar(title)}
    <section class="competition-panel result-panel">
      <span class="result-game">${match.name}</span>
      <h2 data-result-winner></h2>
      ${scoreLabel ? `<p class="result-score-label">${scoreLabel}</p>` : ''}
      <p class="result-score">${score.join(' : ')}</p>
      ${forfeited === null ? '' : '<p data-forfeited></p>'}
      ${!tournament.developer && tournament.order.length > 1 ? `<p>Wygrane rundy (P1 : P2) · ${tally.join(' : ')}</p>` : ''}
      <button type="button" class="menu-item primary" data-stage-nav data-result-next>${more ? 'Następna minigra' : tournament.developer ? 'Wróć do trybu deweloperskiego' : 'Menu główne'} ${chevron(1)}</button>
    </section>
    ${footer('<kbd>A</kbd> Dalej <kbd>B</kbd> Wróć')}
  </main>`);
  bindBack();
  const overall = !more && !tournament.developer;
  const overallWinner = overall ? Math.sign(tally[1] - tally[0]) : winner === null ? 0 : winner === 0 ? -1 : 1;
  app.querySelector('[data-result-winner]').textContent = overallWinner === 0
    ? overall ? 'Remis turnieju' : 'Remis'
    : `${overall ? 'Turniej wygrywa' : 'Wygrywa'} ${tournament.players[overallWinner < 0 ? 0 : 1].name}`;
  if (forfeited !== null) app.querySelector('[data-forfeited]').textContent = `${tournament.players[forfeited].name} poddaje mecz`;
  app.querySelector('[data-result-next]').addEventListener('click', more ? playNext : tournament.developer ? showDeveloper : () => showMenu());
  focusStage(0);
}

const keyboardRows = [
  [...'QWERTYUIOP'], [...'ASDFGHJKL'], [...'ZXCVBNM'],
  [...'ĄĆĘŁŃÓŚŹŻ'], [...'1234567890'], ['Spacja', 'Usuń', 'Gotowe'],
];

function openKeyboard(index) {
  const player = players[index];
  const dialog = document.createElement('dialog');
  dialog.className = 'pad-keyboard';
  dialog.innerHTML = `<h2>Pseudonim gracza ${index + 1}</h2><output aria-label="Wpisywany pseudonim"></output>
    <div class="key-grid">${keyboardRows.map((row, y) => `<div class="key-row">${row.map((key, x) => `<button type="button" data-key-row="${y}" data-key-col="${x}">${key}</button>`).join('')}</div>`).join('')}</div>
    <button class="back close-keyboard" type="button">Anuluj</button>`;
  app.append(dialog);
  keyboard = { dialog, index, value: player.isGenerated ? '' : player.name, row: 0, col: 0 };
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeKeyboard();
  });
  dialog.addEventListener('click', event => {
    const key = event.target.closest('[data-key-row]');
    if (key) pressKey(key.textContent);
    if (event.target.closest('.close-keyboard')) closeKeyboard();
  });
  dialog.showModal();
  paintKeyboard();
}

function paintKeyboard() {
  const { dialog, value, row, col } = keyboard;
  dialog.querySelector('output').value = value || '…';
  dialog.querySelector(`[data-key-row="${row}"][data-key-col="${col}"]`).focus({ preventScroll: true });
}

function pressKey(key) {
  if (key === 'Gotowe') {
    commitName(keyboard.index, keyboard.value);
    closeKeyboard();
    return;
  }
  if (key === 'Usuń') keyboard.value = [...keyboard.value].slice(0, -1).join('');
  else {
    const letter = key === 'Spacja' ? ' ' : keyboard.value && !keyboard.value.endsWith(' ') ? key.toLowerCase() : key;
    keyboard.value = (keyboard.value + letter).slice(0, 24);
  }
  paintKeyboard();
}

function closeKeyboard() {
  keyboard.dialog.close();
  keyboard.dialog.remove();
  keyboard = undefined;
}

function control(index, command) {
  if (keyboard) {
    if (index !== keyboard.index) return;
    if (command === 'back') closeKeyboard();
    else if (command === 'start') pressKey('Gotowe');
    else if (command === 'confirm') pressKey(keyboardRows[keyboard.row][keyboard.col]);
    else if (!command.startsWith('category')) {
      if (command === 'up' || command === 'down') {
        keyboard.row = (keyboard.row + (command === 'up' ? -1 : 1) + keyboardRows.length) % keyboardRows.length;
        keyboard.col = Math.min(keyboard.col, keyboardRows[keyboard.row].length - 1);
      } else {
        const length = keyboardRows[keyboard.row].length;
        keyboard.col = (keyboard.col + (command === 'left' ? -1 : 1) + length) % length;
      }
      paintKeyboard();
    }
    return;
  }
  if (screen === 'pong' || screen === 'race' || screen === 'arcade') return activeScreen.command(index, command);
  if (index !== 0 && (screen !== 'setup' || command === 'start' || command === 'back')) return;
  if (screen === 'setup' && document.activeElement?.matches(`[data-player="${index}"] input`)) {
    document.activeElement.blur();
  }
  if (command === 'back') return goBack();
  if (screen === 'menu') {
    if (command === 'up' || command === 'down') {
      setMenuSelection(activeMenu + (command === 'up' ? -1 : 1));
      menuItems()[activeMenu].focus({ preventScroll: true });
    } else if (command === 'confirm' || command === 'start') menuItems()[activeMenu].click();
    return;
  }
  if (screen === 'wheel') {
    if (command === 'confirm' || command === 'start') activeScreen.continue();
    return;
  }
  if (screen === 'options' || screen === 'developer' || screen === 'result') {
    const items = stageItems();
    const index = stageIndex(items);
    if (command === 'up' || command === 'down') focusStage(index + (command === 'up' ? -1 : 1));
    else if (items[index]?.hasAttribute('data-count-row')) {
      if (command === 'left' || command === 'right' || command === 'confirm') changeGameCount(command === 'left' ? -1 : 1);
    } else if (command === 'confirm' || command === 'start') items[index]?.click();
    return;
  }
  if (screen !== 'setup') return;
  if (command === 'start') return start();
  if (command === 'categoryPrev' || command === 'categoryNext') {
    return selectCategory(index, categories[index] + (command === 'categoryPrev' ? -1 : 1));
  }
  const row = selections[index];
  if (command === 'up' || command === 'down') {
    const steps = availableSteps(index);
    const next = steps.indexOf(row) + (command === 'up' ? -1 : 1);
    return selectRow(index, steps[(next + steps.length) % steps.length]);
  }
  if (row === START_STEP) {
    if (command === 'confirm' && index === 0) start();
    return;
  }
  if (row === SHUFFLE_STEP) {
    if (command === 'confirm') shufflePlayer(index);
    return;
  }
  if (row === 0 && command === 'confirm') return openKeyboard(index);
  if (row === 0) return;
  const field = row === TEAM_STEP ? 'teamPair' : sections[categories[index]].fields[row - 1][0];
  change(index, field, command === 'left' ? -1 : 1);
}

function updatePadStatus() {
  updateStartPrompt();
  const label = app.querySelector('[data-pad-count]');
  const count = pads.filter(index => index !== undefined).length;
  if (label) label.textContent = `${count}/2 padów`;
  app.querySelectorAll('[data-player]').forEach((panel, index) => {
    panel.classList.toggle('has-pad', pads[index] !== undefined);
  });
}

function gamepadAxis(value = 0) {
  return Math.abs(value) > .16 ? Math.sign(value) * (Math.abs(value) - .16) / .84 : 0;
}

function analogButton(button) {
  return button?.value ?? Number(Boolean(button?.pressed));
}

function pollGamepads() {
  let devices;
  try {
    devices = Array.from(navigator.getGamepads?.() || []).filter(pad => pad?.connected);
  } catch (error) {
    if (error.name === 'SecurityError') return;
    throw error;
  }
  let changed = false;
  for (let slot = 0; slot < pads.length; slot++) {
    const assigned = pads[slot];
    if (assigned !== undefined && !devices.some(pad => pad.index === assigned)) {
      previousButtons.delete(assigned);
      pads[slot] = undefined;
      changed = true;
    }
  }
  for (const pad of devices) {
    if (pads.includes(pad.index)) continue;
    const slot = pads[0] === undefined ? 0 : pads[1] === undefined ? 1 : -1;
    if (slot !== -1) {
      pads[slot] = pad.index;
      changed = true;
    }
  }
  if (changed) updatePadStatus();
  const axes = [0, 0];
  const drive = [idleDrive, idleDrive];
  const arcade = [idleArcade, idleArcade];
  for (const pad of devices) {
    const index = pads.indexOf(pad.index);
    if (index === -1) continue;
    const pressed = button => Boolean(pad.buttons[button]?.pressed);
    const buttons = {
      back: pressed(1), confirm: pressed(0), start: pressed(9),
      categoryPrev: pressed(4), categoryNext: pressed(5),
      up: pressed(12) || pad.axes[1] < -.57, down: pressed(13) || pad.axes[1] > .57,
      left: pressed(14) || pad.axes[0] < -.57, right: pressed(15) || pad.axes[0] > .57,
    };
    axes[index] = pressed(12) || pressed(13)
      ? Number(pressed(13)) - Number(pressed(12))
      : gamepadAxis(pad.axes[1]);
    drive[index] = {
      turn: pressed(14) || pressed(15) ? Number(pressed(15)) - Number(pressed(14)) : gamepadAxis(pad.axes[0]),
      gas: Math.max(Number(pressed(12)), analogButton(pad.buttons[7])),
      brake: Math.max(Number(pressed(13)), analogButton(pad.buttons[6])),
      nitro: pressed(0),
    };
    arcade[index] = {
      x: drive[index].turn, y: axes[index], aimX: gamepadAxis(pad.axes[2]), aimY: gamepadAxis(pad.axes[3]), action: pressed(0), attack: pressed(2), dash: pressed(5),
    };
    const previous = previousButtons.get(pad.index) || {};
    const command = Object.keys(buttons).find(key => buttons[key] && !previous[key]);
    previousButtons.set(pad.index, buttons);
    if (command) control(index, command);
  }
  if (screen === 'pong') activeScreen.setAxes(axes);
  if (screen === 'race') activeScreen.setInputs(drive);
  if (screen === 'arcade') activeScreen.setInputs(arcade);
  requestAnimationFrame(pollGamepads);
}

document.addEventListener('keydown', event => {
  if (screen === 'pong' || screen === 'race' || screen === 'arcade' || event.defaultPrevented || event.isComposing || event.target instanceof HTMLInputElement || keyboard) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    goBack();
  }
  if (['menu', 'options', 'developer', 'result'].includes(screen) && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
    event.preventDefault();
    control(0, event.key === 'ArrowUp' ? 'up' : 'down');
  }
  if (screen === 'options' && event.target.closest('[data-count-row]') && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    event.preventDefault();
    changeGameCount(event.key === 'ArrowLeft' ? -1 : 1);
  }
  if (screen === 'setup' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    const row = event.target.closest('[data-field]');
    if (!row) return;
    event.preventDefault();
    change(Number(row.closest('[data-player]').dataset.player), row.dataset.field, event.key === 'ArrowLeft' ? -1 : 1);
  }
});

playIntro().then(() => {
  showMenu();
  requestAnimationFrame(pollGamepads);
});
