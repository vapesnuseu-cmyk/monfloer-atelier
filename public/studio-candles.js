(() => {
  const studio = document.querySelector('[data-studio-candles]');
  if (!studio) return;

  const group = studio.querySelector('.candle-markers');
  const buttons = Array.from(group.querySelectorAll('button'));
  function select(chosen) {
    for (const button of buttons) {
      const selected = chosen === button;
      button.setAttribute('aria-pressed', String(selected));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
    }
  }
  for (const button of buttons) {
    button.addEventListener('click', () => select(button));
  }
  select(buttons[0]);
  group.hidden = false;
})();
