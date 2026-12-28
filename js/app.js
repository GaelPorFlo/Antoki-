// Antoki · página principal: el plato se abre como teléfono y señala cada parte de la app
{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const suave = v => { v = lim(v); return v * v * (3 - 2 * v); };
  const mezcla = (a, b, t) => a + (b - a) * t;

  const viaje = $('#inicio'), escena = $('#escena'), pieza = $('#pieza'), foco = $('#foco'), rollo = $('#rollo'), cara = $('#cara');
  const textos = $$('#textos article'), pantallas = $$('.pant');
  // Qué señalar en cada paso: pantalla y recuadro [x, y, ancho, alto] sobre una captura de 390 x 844
  const FOCOS = [null, [0, 8, 280, 374, 182], [0, 10, 463, 370, 104], [0, 13, 570, 125, 90], [1, 8, 104, 374, 360]];
  const ULTIMO = textos.length - 1;
  let tel, plato, yPortada, altoPant, visible, meta = 0, ahora = 0, andando = false, abre = quieto ? 1 : 0, paso = -1;

  const medir = () => {
    const W = innerWidth, H = escena.offsetHeight, chico = W <= 800;
    const w = chico ? Math.min(300, W * 0.74) : Math.min(350, (H - 110) * 0.462, W * 0.34), h = w * 844 / 390;
    const arriba = chico ? Math.max(...textos.slice(1).map(a => a.offsetHeight)) + 86 + 26 : 0;
    tel = { x: chico ? W / 2 : Math.min(W * 0.73, W / 2 + 330), y: chico ? arriba + h / 2 : H / 2 + 26, w, h };
    yPortada = chico ? Math.max(tel.y, textos[0].offsetHeight + 86 + 30 + h / 2) : tel.y;
    const d = chico ? w : Math.min(H * 0.6, W * 0.34);
    plato = { x: tel.x, y: chico ? yPortada - h / 2 + d / 2 : tel.y, w: d, h: d };
    altoPant = w * 0.94 * 844 / 390;
    visible = chico ? H - arriba - 14 : Infinity;
    pieza.style.setProperty('--w', w * 0.94 + 'px');
  };

  const pintar = () => {
    const t = suave(abre), s = pieza.style;
    const w = mezcla(plato.w, tel.w, t), h = mezcla(plato.h, tel.h, t), borde = w * mezcla(0.183, 0.03, t);
    // En pantallas bajitas la app se desliza dentro del teléfono para que se vea lo que se señala
    const f = q => { const r = FOCOS[q]; return r && visible < tel.h ? Math.max(0, (r[2] + r[4] + 20) / 844 * tel.h - visible) : 0; };
    const a = Math.floor(ahora), b = Math.min(ULTIMO, a + 1);
    const y = mezcla(yPortada, tel.y, suave(ahora));
    rollo.style.transform = `translateY(${-mezcla(f(a), f(b), suave((ahora - a - 0.2) / 0.6))}px)`;
    s.width = w + 'px'; s.height = h + 'px';
    s.transform = `translate3d(${mezcla(plato.x, tel.x, t) - w / 2}px,${mezcla(plato.y, y, t) - h / 2}px,0)`;
    s.borderRadius = mezcla(w / 2, w * 0.15, t) + 'px';
    s.setProperty('--borde', borde + 'px'); s.setProperty('--t', t.toFixed(3)); s.setProperty('--cara', w - borde * 2 + 'px');
    pantallas[0].style.visibility = t > 0.12 ? '' : 'hidden';
    cara.style.opacity = 1 - lim((t - 0.1) / 0.35);
    const n = Math.round(ahora);
    if (n !== paso) {
      paso = n;
      textos.forEach((x, i) => { x.classList.toggle('on', i === n); x.inert = i !== n; });
      const r = FOCOS[n];
      pantallas.forEach((x, i) => x.classList.toggle('on', i === (r ? r[0] : 0)));
      foco.classList.toggle('on', !!r);
      if (r) { const k = altoPant / 844; foco.style.left = r[1] * k + 'px'; foco.style.top = r[2] * k + 'px'; foco.style.width = r[3] * k + 'px'; foco.style.height = r[4] * k + 'px'; }
    }
  };

  // Sigue al scroll con un poco de inercia para que se sienta suave
  const cuadro = () => {
    ahora += (meta - ahora) * 0.16;
    if (Math.abs(meta - ahora) < 0.001) { ahora = meta; andando = false; }
    pintar();
    if (andando) requestAnimationFrame(cuadro);
  };
  const leer = () => {
    meta = lim((scrollY - viaje.offsetTop) / (viaje.offsetHeight - innerHeight)) * (ULTIMO + 0.4);
    meta = Math.min(meta, ULTIMO);
    if (quieto) { ahora = meta = Math.round(meta); pintar(); return; }
    if (!andando) { andando = true; requestAnimationFrame(cuadro); }
  };
  const iniciar = () => { medir(); paso = -1; leer(); pintar(); };
  addEventListener('scroll', leer, { passive: true });
  addEventListener('resize', iniciar);
  iniciar();
  document.fonts?.ready.then(iniciar);

  // Al cargar, el plato sonríe y se abre como teléfono
  if (!quieto) {
    const t0 = performance.now() + 900;
    const abrir = t => { abre = lim((t - t0) / 1100); pintar(); if (abre < 1) requestAnimationFrame(abrir); };
    requestAnimationFrame(abrir);
  }

  if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
