(() => {
  const controls = document.querySelectorAll('.product-cart-action');
  if (!controls.length) return;

  const failureText = 'Could not add this piece to your cart. Please try again.';

  function refresh() {
    const cart = window.monfloerCart;
    if (!cart) return;
    for (const control of controls) {
      control.querySelector('button').textContent = cart.t('Add to cart');
      const feedback = control.querySelector('[role="status"]');
      if (feedback.textContent) feedback.textContent = cart.t(failureText);
      control.hidden = false;
    }
  }

  for (const control of controls) {
    const button = control.querySelector('button');
    const feedback = control.querySelector('[role="status"]');
    button.addEventListener('click', async () => {
      if (button.hasAttribute('aria-busy')) return;
      const cart = window.monfloerCart;
      button.setAttribute('aria-busy', 'true');
      feedback.textContent = '';
      try {
        const added = await cart.add(button.dataset.addProduct, button.dataset.cartMarket);
        if (added) cart.open(button);
        else feedback.textContent = cart.t(failureText);
      } catch {
        feedback.textContent = cart.t(failureText);
      } finally {
        button.removeAttribute('aria-busy');
      }
    });
  }

  window.addEventListener('monfloer-cart-ready', refresh);
  window.addEventListener('monfloer-language-ready', refresh);
  refresh();
})();
