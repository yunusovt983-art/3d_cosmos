(() => {
  'use strict';

  // A deep link should land at once. Smooth scrolling is for in-page clicks,
  // not for the first paint of an anchor URL.
  if (location.hash) {
    document.documentElement.style.scrollBehavior = 'auto';
    window.addEventListener('load', () => {
      window.requestAnimationFrame(() => { document.documentElement.style.scrollBehavior = ''; });
    }, { once: true });
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Hero orrery — a deliberately schematic view: it shows the order of the
  // orbits and a quiet sense of motion, not ephemeris positions.
  const svg = document.getElementById('orrery-system');
  const orbitLayer = document.getElementById('orbit-lines');
  const bodyLayer = document.getElementById('orbit-bodies');
  const NS = 'http://www.w3.org/2000/svg';
  const CX = 330;
  const CY = 290;
  const R_MIN = 64;
  const R_MAX = 290;
  const A_MAX = 30.07;
  const bodies = [
    { slug: 'mercury', name: 'Меркурий', a: 0.387, size: 13, phase: 0.85 },
    { slug: 'venus', name: 'Венера', a: 0.723, size: 17, phase: 2.5 },
    { slug: 'earth', a: 1.0, size: 18, phase: 4.12 },
    { slug: 'mars', name: 'Марс', a: 1.524, size: 14, phase: 1.15 },
    { slug: 'jupiter', name: 'Юпитер', a: 5.203, size: 29, phase: 5.05 },
    { slug: 'saturn', name: 'Сатурн', a: 9.537, size: 25, phase: 3.16 },
    { slug: 'uranus', name: 'Уран', a: 19.19, size: 19, phase: 0.6 },
    { slug: 'neptune', name: 'Нептун', a: 30.07, size: 20, phase: 4.68 },
  ];

  if (svg && orbitLayer && bodyLayer) {
    const orbitRadius = (a) => R_MIN + (R_MAX - R_MIN) * Math.sqrt(a / A_MAX);
    const motion = [];

    bodies.forEach((body) => {
      const r = orbitRadius(body.a);
      const ry = r * 0.43;

      const orbit = document.createElementNS(NS, 'ellipse');
      orbit.setAttribute('class', `orrery__orbit${body.a > 10 ? ' orrery__orbit--outer' : ''}`);
      orbit.setAttribute('cx', String(CX));
      orbit.setAttribute('cy', String(CY));
      orbit.setAttribute('rx', r.toFixed(1));
      orbit.setAttribute('ry', ry.toFixed(1));
      orbitLayer.appendChild(orbit);

      const group = document.createElementNS(NS, 'g');
      group.setAttribute('class', 'orrery__planet');
      const image = document.createElementNS(NS, 'image');
      image.setAttribute('href', `cosmos/orb-${body.slug}.webp`);
      image.setAttribute('width', String(body.size));
      image.setAttribute('height', String(body.size));
      image.setAttribute('x', String(-body.size / 2));
      image.setAttribute('y', String(-body.size / 2));
      const title = document.createElementNS(NS, 'title');
      title.textContent = body.name || body.slug;
      group.appendChild(title);
      group.appendChild(image);
      bodyLayer.appendChild(group);

      motion.push({
        group,
        r,
        ry,
        phase: body.phase,
        speed: 0.11 / Math.pow(body.a, 1.5),
      });
    });

    const place = (seconds) => {
      for (const { group, r, ry, phase, speed } of motion) {
        const angle = phase + seconds * speed;
        const x = CX + Math.cos(angle) * r;
        const y = CY + Math.sin(angle) * ry;
        group.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      }
    };

    let time = 0;
    let last = 0;
    let visible = true;
    let frame = 0;

    place(0);

    if (!reduceMotion.matches) {
      const tick = (now) => {
        if (!visible) {
          frame = 0;
          return;
        }
        if (last) time += Math.min(now - last, 64) / 1000;
        last = now;
        place(time);
        frame = window.requestAnimationFrame(tick);
      };

      const start = () => {
        if (frame) return;
        last = 0;
        frame = window.requestAnimationFrame(tick);
      };

      const stop = () => {
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
      };

      if ('IntersectionObserver' in window) {
        const visibility = new IntersectionObserver((entries) => {
          visible = entries[0].isIntersecting;
          if (visible) start();
          else stop();
        }, { threshold: 0.02 });
        visibility.observe(svg);
      } else {
        start();
      }
    }
  }

  // Soft reveal for sections below the fold. Content is visible by default,
  // so a failed script or disabled JS never hides the page.
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const items = Array.from(document.querySelectorAll('[data-reveal]'));
    if (items.length) {
      document.documentElement.classList.add('reveal-on');
      const reveal = new IntersectionObserver((entries, observer) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
      items.forEach((item) => reveal.observe(item));
    }
  }
})();
