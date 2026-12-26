// More than this hidden is the on-screen keyboard, not just the browser's own bars.
const KEYBOARD_MIN_PX = 150;

/**
 * Keeps #root exactly over the part of the page that can be seen (index.css: `--visible-top`, `--visible-height`).
 * An on-screen keyboard covers the page without resizing it, and iOS then also pushes the page up.
 * While a keyboard is open, <html> has `data-keyboard`, for styles that save height.
 */
export default function trackVisibleArea() {
  const view = window.visualViewport;
  if (!view) return;
  const html = document.documentElement;
  const update = () => {
    // Zoomed in by the user: they look at a part of the page, its size stays.
    if (Math.abs(view.scale - 1) > 0.01) return;
    html.style.setProperty('--visible-top', `${view.offsetTop}px`);
    html.style.setProperty('--visible-height', `${view.height}px`);
    html.toggleAttribute('data-keyboard', html.clientHeight - view.height > KEYBOARD_MIN_PX);
  };
  view.addEventListener('resize', update);
  view.addEventListener('scroll', update);
  update();
}
