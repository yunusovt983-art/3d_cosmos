// Article illustrations open a live scene. Only allocate WebGL while it is in use.
const scenes = {
  galaxy: ['Млечный Путь', 'galaxy.html?scene=galaxy'],
  blackhole: ['Стрелец A*', 'galaxy.html?scene=blackhole'],
  atmosphere: ['Атмосфера Земли', '/3d_harness/atmosphere.html'],
  engine: ['РД-0410', '/3d_harness/video-to-3d/'],
};

function openScene(trigger, image, key) {
  const [name, url] = scenes[key];
  const main = document.querySelector('main');
  const viewer = document.createElement('div');
  viewer.className = 'article-viewer';
  viewer.setAttribute('role', 'dialog');
  viewer.setAttribute('aria-modal', 'true');
  viewer.setAttribute('aria-label', name);
  viewer.innerHTML = `
    <iframe hidden></iframe>
    <img>
    <div class="scene-progress" role="status">Загружаем 3D-сцену…</div>
    <div class="scene-actions">
      <button type="button" class="scene-swap">Снимок</button>
      <button type="button" class="scene-close">Закрыть ×</button>
    </div>`;
  const frame = viewer.querySelector('iframe');
  const photo = viewer.querySelector('img');
  const progress = viewer.querySelector('.scene-progress');
  const swap = viewer.querySelector('.scene-swap');
  const close = viewer.querySelector('.scene-close');
  photo.src = image.src;
  photo.alt = image.alt;
  frame.title = name;
  let ready = false;
  let snapshot = false;
  let native = false;
  let poll;
  const previousTop = trigger.getBoundingClientRect().top;
  const events = new AbortController();
  const options = {signal: events.signal};

  function dispose() {
    if (!viewer.isConnected) return;
    events.abort();
    clearInterval(poll);
    clearTimeout(deadline);
    viewer.remove();
    main.inert = false;
    document.documentElement.classList.remove('article-open');
    trigger.focus({preventScroll: true});
    window.scrollBy({top: trigger.getBoundingClientRect().top - previousTop, behavior: 'instant'});
  }
  function exit() {
    if (document.fullscreenElement === viewer) document.exitFullscreen().catch(dispose);
    else dispose();
  }
  function escape(e) {
    if (e.key === 'Escape') exit();
  }
  function display() {
    photo.hidden = ready && !snapshot;
    frame.hidden = snapshot;
    progress.hidden = ready || snapshot;
    swap.textContent = snapshot ? '3D-модель' : 'Снимок';
  }
  function loaded() {
    ready = true;
    clearTimeout(deadline);
    clearInterval(poll);
    display();
  }
  const deadline = setTimeout(() => {
    progress.textContent = 'Сцена загружается дольше обычного. Пока доступен снимок.';
  }, 20000);

  frame.addEventListener('load', () => {
    // All three GitHub Pages projects share the same origin.
    const doc = frame.contentDocument;
    if (!doc) { loaded(); return; }
    doc.addEventListener('keydown', escape, options);
    const check = () => {
      if (key === 'engine') return doc.documentElement.dataset.ready === '1';
      if (key === 'atmosphere') return doc.querySelector('#msg')?.style.opacity === '0';
      return doc.querySelector('#infoTable')?.rows.length > 0;
    };
    clearInterval(poll);
    poll = setInterval(() => {
      if (check()) loaded();
      else if (doc.querySelector('#status.error') || doc.querySelector('#msg')?.textContent.startsWith('Ошибка') ||
               doc.querySelector('#err')?.style.display === 'flex') {
        clearInterval(poll);
        clearTimeout(deadline);
        progress.textContent = '3D-сцена недоступна. Показан снимок.';
      }
    }, 120);
  }, options);

  close.onclick = exit;
  swap.onclick = () => { snapshot = !snapshot; display(); };
  document.addEventListener('keydown', escape, options);
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement === viewer) native = true;
    else if (native) dispose();
  }, options);
  frame.src = url;
  document.body.append(viewer);
  main.inert = true;
  document.documentElement.classList.add('article-open');
  display();
  close.focus({preventScroll:true});
  // Fixed layout remains available on iOS and in embedded browsers.
  if (document.fullscreenEnabled && viewer.requestFullscreen) viewer.requestFullscreen().catch(() => {});
}

for (const image of document.querySelectorAll('.figure img[data-scene]')) {
  const key = image.dataset.scene;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'scene-preview';
  button.setAttribute('aria-label', scenes[key][0] + ' — открыть 3D на весь экран');
  button.setAttribute('aria-haspopup','dialog');
  const badge = document.createElement('span');
  badge.textContent = '⛶  3D на весь экран';
  image.replaceWith(button);
  button.append(image, badge);
  button.onclick = () => openScene(button, image, key);
}
