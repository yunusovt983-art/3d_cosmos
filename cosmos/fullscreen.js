// Keep the original renderer and camera, including the current zoom and orbit.
(() => {
  const stage = document.getElementById('stage');
  if (!stage) return;
  if (stage.getAttribute('role') === 'img') stage.setAttribute('role', 'group');
  if (stage.querySelector('.panel, .ctl, #ladder') || stage.classList.contains('magnetic-stage')) {
    stage.classList.add('scene-center');
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'scene-toggle';
  button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path/></svg>';
  stage.append(button);
  let expanded = false;
  let scrollY = 0;
  function label() {
    button.title = expanded ? 'Выйти из полноэкранного режима' : 'На весь экран';
    button.setAttribute('aria-label', button.title);
    button.querySelector('path').setAttribute('d', expanded
      ? 'M5 5L19 19M19 5L5 19' : 'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15');
  }
  label();
  function show(on) {
    if (expanded === on) return;
    expanded = on;
    stage.classList.toggle('scene-expanded', on);
    document.documentElement.classList.toggle('scene-locked', on);
    label();
    button.focus({preventScroll:true});
    requestAnimationFrame(() => {
      // Some existing cameras listen only to window resize, not ResizeObserver.
      window.dispatchEvent(new Event('resize'));
      if (!expanded) window.scrollTo({top:scrollY, behavior:'instant'});
    });
  }
  async function enter() {
    if (expanded || document.fullscreenElement) return;
    scrollY = window.scrollY;
    if (document.fullscreenEnabled && stage.requestFullscreen) {
      try {
        await stage.requestFullscreen();
        return;
      } catch {
        // Embedded browsers and some phones only allow viewport-sized content.
      }
    }
    show(true);
  }
  function exit() {
    if (document.fullscreenElement === stage) document.exitFullscreen();
    else show(false);
  }
  document.addEventListener('fullscreenchange', () => show(document.fullscreenElement === stage));
  document.addEventListener('keydown', e => {
    if (expanded && e.key === 'Escape') exit();
  });
  // Galaxy listens on the parent and captures pointers for orbit gestures.
  button.addEventListener('pointerdown', e => e.stopPropagation());
  button.addEventListener('click', () => expanded ? exit() : enter());

  // A short primary tap may also select a planet. Let that handler run first.
  let start;
  stage.addEventListener('pointerdown', e => {
    start = !expanded && e.isPrimary && e.button === 0 && e.target instanceof HTMLCanvasElement
      ? {id:e.pointerId, x:e.clientX, y:e.clientY} : null;
  }, true);
  function moved(e) {
    return Math.hypot(e.clientX - start.x, e.clientY - start.y) > 5;
  }
  stage.addEventListener('pointermove', e => {
    if (start && start.id === e.pointerId && moved(e)) start = null;
  }, true);
  stage.addEventListener('pointercancel', () => { start = null; }, true);
  stage.addEventListener('pointerup', e => {
    const tap = start && start.id === e.pointerId && !moved(e);
    start = null;
    if (tap) enter();
  });
})();
