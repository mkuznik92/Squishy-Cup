export function mountMatchPause(root, { players, onPause, onResume, onForfeit }) {
  const dialog = root.querySelector('.match-dialog');
  const events = new AbortController();
  const options = { signal: events.signal };
  let owner = 0;
  let confirming = false;
  let selected = 0;

  function actions() {
    return [...dialog.querySelectorAll('button')];
  }

  function chooseAction(next) {
    const buttons = actions();
    selected = (next + buttons.length) % buttons.length;
    buttons[selected].focus({ preventScroll: true });
  }

  function paint() {
    if (confirming) {
      dialog.innerHTML = `<h2 id="match-dialog-title">Poddać mecz?</h2>
        <p data-forfeit-label></p>
        <button type="button" class="secondary menu-item" data-pause="cancel">Anuluj</button>
        <button type="button" class="primary menu-item" data-pause="give-up">Poddaj mecz</button>`;
      dialog.querySelector('[data-forfeit-label]').textContent = `P${owner + 1} · ${players[owner].name}`;
    } else {
      dialog.innerHTML = `<h2 id="match-dialog-title">Pauza</h2>
        <button type="button" class="primary menu-item" data-pause="resume">Wznów grę</button>
        <button type="button" class="secondary menu-item" data-pause="forfeit">Poddaj się</button>`;
    }
    if (!dialog.open) dialog.showModal();
    chooseAction(0);
  }

  function pause(index) {
    if (dialog.open) return;
    onPause();
    owner = index;
    confirming = false;
    paint();
  }

  function resume() {
    dialog.close();
    onResume();
  }

  function activate(action, index) {
    if (confirming && index !== owner) return;
    if (action === 'resume') resume();
    else if (action === 'forfeit') {
      owner = index;
      confirming = true;
      paint();
    } else if (action === 'cancel') {
      confirming = false;
      paint();
    } else if (action === 'give-up') {
      dialog.close();
      onForfeit(owner);
    }
  }

  function command(index, key) {
    if (!dialog.open) {
      if (key === 'start' || key === 'back') pause(index);
      return;
    }
    if (confirming && index !== owner) return;
    if (key === 'up' || key === 'down') chooseAction(selected + (key === 'up' ? -1 : 1));
    else if (key === 'confirm') activate(actions()[selected].dataset.pause, index);
    else if (key === 'start' || key === 'back') {
      if (confirming) activate('cancel', index);
      else resume();
    }
  }

  dialog.addEventListener('click', event => {
    const action = event.target.closest('[data-pause]')?.dataset.pause;
    if (action) activate(action, owner);
  }, options);
  dialog.addEventListener('focusin', event => {
    const index = actions().indexOf(event.target);
    if (index !== -1) selected = index;
  }, options);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    command(owner, 'back');
  }, options);
  root.querySelector('[data-match-pause]').addEventListener('click', () => pause(0), options);

  return {
    get paused() { return dialog.open; },
    command,
    dispose() {
      events.abort();
      if (dialog.open) dialog.close();
    },
  };
}
