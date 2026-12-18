// Antoki · animaciones de scroll de la página informativa (sin Supabase por ahora)
{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Pasos de la historia: pantalla preliminar + texto
  const steps = [
    { img: '3A-momento-bienvenida', t: 'Encuentra el mejor platillo de tu ciudad.', d: 'No el mejor restaurante en general: el mejor taco, la mejor birria, el mejor café. Calificado por gente como tú.' },
    { img: '2A-platillo-inicio', t: 'Rankings por platillo, cada semana.', d: 'Los platillos mejor calificados suben solos. Un gran platillo puede poner en el mapa a un lugar pequeño.' },
    { img: '2B-platillo-resenas', t: 'Reseñas que sí ayudan a decidir.', d: 'Sabor, precio, porción y atención, con un resumen claro. La comunidad marca las opiniones útiles y reporta las falsas.' },
    { img: '2C-platillo-resenar', t: 'Calificar toma segundos.', d: 'En lugar de estrellas, platitos sonrientes. Tres pasos y listo, sin formularios eternos.' },
    { img: '3C-momento-restaurante', t: 'Tu restaurante, con lo que hay que pedir.', d: 'Tu perfil muestra tus platillos estrella, ordenados por lo que dice la gente.' }
  ];
  const src = n => `img/ui/${n}.webp`;
  $('#steps').innerHTML = steps.map((s, i) => `
    <div class="step${i ? '' : ' on'}" data-i="${i}">
      <span class="num">${i + 1} de ${steps.length}</span>
      <h3>${s.t}</h3>
      <p>${s.d}</p>
      <div class="phone"><img src="${src(s.img)}" alt="" loading="lazy" width="600" height="1298"></div>
    </div>`).join('');
  $('#storyPhone').innerHTML = steps.map((s, i) =>
    `<img src="${src(s.img)}" alt="" width="600" height="1298"${i ? ' loading="lazy"' : ' class="on"'}>`).join('');

  // Galería: otras direcciones en exploración
  const gal = [
    ['1A-buscador-inicio', 'Buscador primero', '¿Qué se te antoja hoy?'],
    ['1B-buscador-resultados', 'Resultados', 'La mejor birria de la ciudad'],
    ['3B-momento-inicio', 'Por momento del día', 'Desayuno, comida o cena'],
    ['1C-buscador-ciudad', 'Elige tu ciudad', 'Pensada para todo México'],
    ['2B-platillo-resenas', 'Página del platillo', 'Calificación por aspecto']
  ];
  $('#track').innerHTML = gal.map(([f, t, d]) => `
    <div class="slide"><figure>
      <div class="phone"><span class="badge">Preliminar</span><img src="${src(f)}" alt="Pantalla preliminar: ${t}" loading="lazy" width="600" height="1298"></div>
      <figcaption><b>${t}</b>${d}</figcaption>
    </figure></div>`).join('');
  const track = $('#track');
  const slideBy = dir => {
    const w = track.querySelector('.slide').getBoundingClientRect().width + 24;
    track.scrollBy({ left: dir * w, behavior: reduce ? 'auto' : 'smooth' });
  };
  $('#galPrev').addEventListener('click', () => slideBy(-1));
  $('#galNext').addEventListener('click', () => slideBy(1));
  track.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); slideBy(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); slideBy(-1); }
  });

  // Frase: separar en palabras
  const wordsEl = $('#words');
  const hl = ['antojo.', 'mejor'];
  wordsEl.innerHTML = wordsEl.textContent.trim().split(/\s+/)
    .map(w => `<span${hl.includes(w) ? ' class="hl"' : ''}>${w}</span> `).join('');
  const words = $$('span', wordsEl);

  // Aparición al entrar en pantalla
  const revealObs = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); revealObs.unobserve(e.target); }
  }), { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
  $$('.reveal').forEach(el => revealObs.observe(el));

  // Paso activo de la historia
  const stepEls = $$('.step');
  const phoneImgs = $$('#storyPhone img');
  const stepObs = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const i = +e.target.dataset.i;
    stepEls.forEach((s, j) => s.classList.toggle('on', j === i));
    phoneImgs.forEach((im, j) => im.classList.toggle('on', j === i));
  }), { rootMargin: '-45% 0px -45% 0px' });
  stepEls.forEach(s => stepObs.observe(s));

  // Progreso de scroll (--p) en secciones .scrub
  const scrubs = $$('.scrub');
  const nav = $('#nav');
  const clamp = v => Math.min(1, Math.max(0, v));
  let ticking = false;
  // El teléfono de la portada arranca justo debajo del texto, sin taparlo
  const heroTxt = $('.hero-txt'), heroPhone = $('.hero-phone');
  const placePhone = () => {
    const vh = innerHeight, ph = heroPhone.offsetHeight;
    const txtBottom = heroTxt.offsetTop + heroTxt.offsetHeight;
    const top = Math.max(txtBottom + 40, vh * 0.6);
    heroPhone.style.setProperty('--off', Math.max(0, top - (vh - ph)) + 'px');
  };
  const update = () => {
    ticking = false;
    const vh = innerHeight;
    nav.classList.toggle('solid', scrollY > 20);
    if (reduce) return;
    for (const el of scrubs) {
      const r = el.getBoundingClientRect();
      let p;
      if (el.id === 'futuro') p = clamp((vh * 0.75 - r.top) / (r.height * 0.7));
      else p = clamp(-r.top / Math.max(1, r.height - vh));
      el.style.setProperty('--p', p.toFixed(4));
      if (el.classList.contains('statement')) {
        const lit = Math.round(clamp(p * 1.25) * words.length);
        words.forEach((w, i) => w.classList.toggle('on', i < lit));
      }
    }
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { placePhone(); onScroll(); });
  if (!reduce) { placePhone(); document.fonts?.ready.then(placePhone); }
  update();
}
