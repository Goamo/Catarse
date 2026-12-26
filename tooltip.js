// Единая Wii-style система подсказок для панели 3D-управления.
// Подсказка вынесена в body и позиционируется по viewport, поэтому её
// не обрезают контейнеры панели и старые псевдоэлементы CSS.
export function setupDrawingPlaneTooltips() {
  const dock = document.getElementById('drawingPlaneTools');
  if (!dock) return;

  const tooltip = document.createElement('div');
  tooltip.className = 'catarse-tooltip';
  tooltip.id = 'catarseDrawingTooltip';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.hidden = true;
  document.body.append(tooltip);

  let active = null;
  let hideTimer = 0;
  let touchTimer = 0;

  const controls = () => [...dock.querySelectorAll('[data-custom-tooltip]')];
  // Native title popups must never compete with this single tooltip layer.
  // Clean every descendant, not only the controls already marked for tooltips.
  const cleanNativeTitles = () => {
    dock.removeAttribute('title');
    dock.querySelectorAll('[title]').forEach(el => el.removeAttribute('title'));
  };
  cleanNativeTitles();
  const observer = new MutationObserver(cleanNativeTitles);
  observer.observe(dock, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });

  function hide() {
    active = null;
    tooltip.hidden = true;
    tooltip.textContent = '';
    clearTimeout(hideTimer);
    clearTimeout(touchTimer);
  }

  function show(el, temporary = false) {
    const text = el?.dataset?.tooltip?.trim();
    if (!text) return hide();
    clearTimeout(hideTimer);
    clearTimeout(touchTimer);
    active = el;
    tooltip.textContent = text;
    tooltip.hidden = false;

    // Сначала измеряем подсказку, затем выбираем свободную сторону.
    const target = el.getBoundingClientRect();
    const tip = tooltip.getBoundingClientRect();
    const gap = 9;
    const above = target.top >= tip.height + gap + 8;
    const top = above ? target.top - tip.height - gap : target.bottom + gap;
    const left = Math.max(8, Math.min(
      target.left + target.width / 2 - tip.width / 2,
      window.innerWidth - tip.width - 8
    ));
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${Math.max(8, Math.min(top, window.innerHeight - tip.height - 8))}px`;
    tooltip.dataset.placement = above ? 'top' : 'bottom';

    if (temporary) touchTimer = window.setTimeout(hide, 1800);
  }

  function controlFrom(target) {
    const el = target instanceof Element ? target.closest('[data-custom-tooltip]') : null;
    return el && dock.contains(el) ? el : null;
  }

  dock.addEventListener('pointerover', event => {
    if (event.pointerType === 'touch') return;
    const el = controlFrom(event.target);
    if (el && el !== active) show(el);
  });
  dock.addEventListener('pointerout', event => {
    if (event.pointerType === 'touch') return;
    const from = controlFrom(event.target);
    const to = controlFrom(event.relatedTarget);
    if (from && from !== to && !from.contains(event.relatedTarget)) {
      if (!from.matches(':focus-within')) hide();
    }
  });
  dock.addEventListener('focusin', event => {
    // Touch browsers focus buttons after pointerdown. The touch handler above
    // already displays a short-lived hint; do not turn it into a sticky one.
    if (window.matchMedia('(pointer: coarse)').matches) return;
    const el = controlFrom(event.target);
    if (el) show(el);
  });
  dock.addEventListener('focusout', event => {
    if (window.matchMedia('(pointer: coarse)').matches) return;
    const from = controlFrom(event.target);
    const to = controlFrom(event.relatedTarget);
    if (from && from !== to && !from.contains(event.relatedTarget)) {
      if (!from.matches(':hover')) hide();
    }
  });
  dock.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return;
    const el = controlFrom(event.target);
    if (el) show(el, true);
  });
  window.addEventListener('resize', () => { if (active) show(active); }, { passive: true });
  window.addEventListener('scroll', hide, true);
}
