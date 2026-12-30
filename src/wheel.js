const segmentColors = ['#ff875e', '#b69bff', '#6ee6be', '#ffd273', '#fb8bb9', '#8eb9ff'];

export function mountWheel(root, eligible, order, start) {
  const wheel = root.querySelector('.wheel');
  const list = root.querySelector('.draw-order');
  const status = root.querySelector('[data-draw-status]');
  const continueButton = root.querySelector('[data-draw-next]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let pool = [...eligible];
  let rotation = 0;
  let timer;
  let animation;

  function pickNext(index) {
    if (index >= order.length) {
      status.textContent = 'Kolejność gotowa';
      continueButton.disabled = false;
      continueButton.focus({ preventScroll: true });
      return;
    }
    const selected = order[index];
    const sector = 360 / pool.length;
    wheel.style.background = `conic-gradient(${pool.map((_, i) => `${segmentColors[i % segmentColors.length]} ${i * sector}deg ${(i + 1) * sector}deg`).join(',')})`;
    wheel.replaceChildren(...pool.map((game, i) => {
      const label = document.createElement('span');
      const angle = (i + .5) * sector * Math.PI / 180;
      label.textContent = game.short ?? game.name;
      if (pool.length > 1) {
        label.style.left = `${50 + 31 * Math.sin(angle)}%`;
        label.style.top = `${50 - 31 * Math.cos(angle)}%`;
      }
      return label;
    }));
    status.textContent = `Losowanie gry ${index + 1} z ${order.length}`;
    const stop = 360 - (pool.indexOf(selected) + .5) * sector;
    const target = 360 * (Math.floor(rotation / 360) + 4) + stop;
    const duration = motion.matches ? 100 : Math.max(620, Math.min(2300, 6300 / order.length));
    wheel.classList.toggle('wheel-dense', pool.length >= 8);
    if (!motion.matches) {
      animation = wheel.animate([{ transform: `rotate(${rotation}deg)` }, { transform: `rotate(${target}deg)` }], {
        duration, easing: 'cubic-bezier(.11,.68,.10,1)',
      });
    }
    timer = setTimeout(() => {
      rotation = target;
      // The prize stops under the pointer. Keep the labels upright once the wheel is stationary.
      wheel.style.transform = `rotate(${rotation}deg)`;
      for (const label of wheel.children) label.style.rotate = `${-rotation}deg`;
      status.textContent = selected.name;
      const item = document.createElement('li');
      item.textContent = selected.name;
      list.append(item);
      list.scrollTop = list.scrollHeight;
      pool = pool.filter(game => game.id !== selected.id);
      timer = setTimeout(() => pickNext(index + 1), motion.matches ? 70 : order.length > 4 ? 235 : 575);
    }, duration);
  }

  continueButton.addEventListener('click', start);
  pickNext(0);
  return {
    continue() { if (!continueButton.disabled) continueButton.click(); },
    dispose() {
      clearTimeout(timer);
      animation?.cancel();
    },
  };
}
