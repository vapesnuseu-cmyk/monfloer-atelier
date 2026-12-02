(() => {
  const control = document.querySelector('.product-cart-action');
  if (!control) return;
  const button = control.querySelector('button');
  const feedback = control.querySelector('[role="status"]');
  const failureText = 'Could not add this piece to your cart. Please try again.';

  function refresh() {
    const cart = window.monfloerCart;
    if (!cart) return;
    button.textContent = cart.t('Add to cart');
    if (feedback.textContent) feedback.textContent = cart.t(failureText);
    control.hidden = false;
  }

  button.addEventListener('click', async () => {
    if (button.hasAttribute('aria-busy')) return;
    const cart = window.monfloerCart;
    button.setAttribute('aria-busy', 'true');
    feedback.textContent = '';
    try {
      if (await cart.add(button.dataset.addProduct)) cart.open(button);
      else feedback.textContent = cart.t(failureText);
    } catch {
      feedback.textContent = cart.t(failureText);
    } finally {
      button.removeAttribute('aria-busy');
    }
  });

  window.addEventListener('monfloer-cart-ready', refresh);
  window.addEventListener('monfloer-language-ready', refresh);
  refresh();
})();
