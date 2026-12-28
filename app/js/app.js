// Antoki · app web v3 (fase 1: reseñas por platillo). Rediseño con transiciones, animaciones y modo oscuro.
(function () {
  'use strict';
  const api = window.ANTOKI_API, D = window.ANTOKI_DEMO;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const vista = $('#vista'), fijo = $('#fijo');
  const FORM_RESTAURANTES = 'https://docs.google.com/forms/d/e/1FAIpQLSdzVbqhWZOs2Dn0nxz_Y-uakiUyD7AHdv-hH9KhXOomZeOcBQ/viewform';
  const VERSION = '3.0 demo';
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Estado ----------
  const S = {
    cat: null, porId: {}, rest: {}, catPorId: {}, guardados: new Set(), usuario: null,
    ubic: api.LS.leer('ubicacion', null), // { lat, lng } solo si la persona la compartió
    vistosElige: [], borrador: null, dir: 'tab', pila: [], scrolls: {}, vistas: new Set(),
    buscar: { q: '', c: '', m: '', filtros: [], modo: api.LS.leer('buscar.modo', 'mapa') }
  };

  // ---------- Utilidades ----------
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const ico = (n, cls = '') => `<svg class="ico ${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const uno = n => (Math.round(n * 10) / 10).toFixed(1);
  const miles = n => n.toLocaleString('es-MX');
  const dinero = n => '$' + miles(n);
  const precioTxt = p => dinero(p.precio) + (p.unidad ? ` ${p.unidad}` : '');
  const signos = n => '$'.repeat(n || 1);
  const plural = (n, s, p = s + 's') => `${miles(n)} ${n === 1 ? s : p}`;
  const vibrar = (ms = 8) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

  function plato(lleno = true, cls = '') {
    return `<svg class="plato ${lleno ? '' : 'apagado'} ${cls}" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" class="p1"/><circle cx="16" cy="16" r="9.5" class="p2"/><path d="M11 16.5c1.4 2.6 3 3.6 5 3.6s3.6-1 5-3.6" class="p3"/></svg>`;
  }
  const platos = (cal, cls = '') => `<span class="platos ${cls}" role="img" aria-label="${uno(cal)} de 5">${[1, 2, 3, 4, 5].map(i => plato(i <= Math.round(cal))).join('')}</span>`;
  const califMini = (st) => st.total ? `<span class="cal">${plato()}${uno(st.prom)}</span>` : `<span class="cal nueva">Nuevo</span>`;

  function hace(fecha) {
    const d = (Date.now() - new Date(fecha)) / 864e5;
    if (d < 1 / 24) return 'hace un momento';
    if (d < 1) return `hace ${Math.max(1, Math.round(d * 24))} h`;
    if (d < 2) return 'ayer';
    if (d < 7) return `hace ${Math.round(d)} días`;
    if (d < 30) { const s = Math.round(d / 7); return `hace ${s} semana${s > 1 ? 's' : ''}`; }
    const m = Math.round(d / 30); return m < 12 ? `hace ${m} mes${m > 1 ? 'es' : ''}` : 'hace más de un año';
  }

  function toast(txt, icono = '✓') {
    const a = $('#aviso');
    a.classList.remove('ver'); void a.offsetWidth;
    a.innerHTML = `<i aria-hidden="true">${icono}</i><span>${esc(txt)}</span>`; a.classList.add('ver');
    clearTimeout(toast.t); toast.t = setTimeout(() => a.classList.remove('ver'), 2600);
  }

  // ---------- Hora y horarios ----------
  const momentoActual = (d = new Date()) => D.MOMENTOS.find(m => d.getHours() >= m.desde && d.getHours() < m.hasta) || D.MOMENTOS[0];
  const aMin = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
  function hora12(h) {
    let [a, b] = h.split(':').map(Number); const pm = a >= 12 && a < 24; a = a % 12 || 12;
    return `${a}${b ? ':' + String(b).padStart(2, '0') : ''} ${pm ? 'pm' : 'am'}`;
  }
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  function saludo() {
    const h = new Date().getHours();
    return h < 6 ? 'Buenas noches' : h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  }

  function estado(r, ahora = new Date()) {
    const dia = ahora.getDay(), min = ahora.getHours() * 60 + ahora.getMinutes();
    for (const h of r.horario || []) {
      const a = aMin(h.a), c = aMin(h.c), cruza = c <= a;
      if (h.d.includes(dia) && min >= a && (cruza || min < c)) return { abierto: true, txt: `Abierto hasta ${hora12(h.c)}`, cierraPronto: !cruza && c - min <= 45 };
      const ayer = (dia + 6) % 7;
      if (cruza && h.d.includes(ayer) && min < c) return { abierto: true, txt: `Abierto hasta ${hora12(h.c)}`, cierraPronto: c - min <= 45 };
    }
    for (let k = 0; k < 7; k++) {
      const d = (dia + k) % 7;
      const hoy = (r.horario || []).filter(h => h.d.includes(d) && (k > 0 || aMin(h.a) > min)).sort((x, y) => aMin(x.a) - aMin(y.a))[0];
      if (hoy) return { abierto: false, txt: `Abre ${k === 0 ? 'hoy' : k === 1 ? 'mañana' : 'el ' + DIAS[d]} ${hora12(hoy.a)}` };
    }
    return { abierto: false, txt: 'Cerrado' };
  }

  // ---------- Distancia ----------
  function km(a, b) {
    const R = 6371, r = x => x * Math.PI / 180;
    const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const dist = r => S.ubic ? km(S.ubic, r) : null;
  const distTxt = k => k == null ? '' : k < 1 ? `${Math.max(50, Math.round(k * 1000 / 50) * 50)} m` : `${uno(k)} km`;
  const ciudad = () => (S.cat.ciudades.find(c => c.activa) || { nombre: 'Morelia', lat: 19.7026, lng: -101.1923 });

  function pedirUbicacion() {
    return new Promise(res => {
      if (!navigator.geolocation) { toast('Tu navegador no comparte ubicación', '📍'); return res(false); }
      navigator.geolocation.getCurrentPosition(p => {
        S.ubic = { lat: p.coords.latitude, lng: p.coords.longitude };
        if (km(S.ubic, ciudad()) > 40) toast('Estás lejos de Morelia', '📍');
        api.LS.guardar('ubicacion', S.ubic); res(true);
      }, () => { toast('No pudimos ver tu ubicación', '📍'); res(false); }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 });
    });
  }

  // ---------- Catálogo ----------
  async function cargar() {
    S.cat = await api.catalogo();
    S.porId = Object.fromEntries(S.cat.platillos.map(p => [p.id, p]));
    S.catPorId = Object.fromEntries(S.cat.categorias.map(c => [c.id, c]));
    S.rest = {};
    for (const r of S.cat.restaurantes) {
      r.platillos = S.cat.platillos.filter(p => p.restaurante === r.id).sort((a, b) => b.stats.puntaje - a.stats.puntaje);
      const total = r.platillos.reduce((s, p) => s + p.stats.total, 0);
      const prom = total ? r.platillos.reduce((s, p) => s + p.stats.prom * p.stats.total, 0) / total : 0;
      r.stats = { total, prom, puntaje: api.ponderado(prom, total) };
      r.color = (S.catPorId[(r.platillos[0] || {}).categoria] || {}).color || 'crema';
      S.rest[r.id] = r;
    }
    S.guardados = await api.guardados();
  }
  const rankeados = (lista) => lista.slice().sort((a, b) => b.stats.puntaje - a.stats.puntaje);
  const deMomento = (m) => S.cat.platillos.filter(p => (S.catPorId[p.categoria] || {}).momentos?.includes(m.id));
  const catsDelMomento = () => { const m = momentoActual(); return S.cat.categorias.filter(c => c.momentos.includes(m.id)).concat(S.cat.categorias.filter(c => !c.momentos.includes(m.id))); };
  const unoPorLugar = (lista, n) => { const v = new Set(), out = []; for (const p of lista) if (!v.has(p.restaurante) && out.length < n) { v.add(p.restaurante); out.push(p); } return out; };

  // ---------- Piezas de interfaz ----------
  const colorDe = c => (S.catPorId[c] || {}).color || 'crema';
  const tile = (p, cls = '') => `<span class="tile t-${colorDe(p.categoria)} ${cls}" aria-hidden="true">${p.emoji}</span>`;
  const insFundador = (corto) => `<span class="ins fundador ${corto ? 'solo' : ''}" ${corto ? 'aria-label="Fundador"' : ''}>${ico('estrella')}${corto ? '' : 'Fundador'}</span>`;
  const logo = () => `<span class="logo" aria-label="Antoki">Ant<span class="logo-o">${plato()}</span>ki</span>`;
  const oscuro = () => document.documentElement.dataset.tema === 'oscuro';
  const botonCiudad = () => `<button class="pildora" data-accion="ciudad">${ico('pin')}${esc(ciudad().nombre)}${ico('abajo', 'mini')}</button>`;
  const botonTema = () => `<button class="redondo" data-accion="tema" aria-label="Cambiar a modo ${oscuro() ? 'claro' : 'oscuro'}">${ico(oscuro() ? 'sol' : 'luna')}</button>`;
  const botonGuardar = (clave, cls = 'redondo') => {
    const g = S.guardados.has(clave);
    return `<button class="${cls} ${g ? 'activo' : ''}" data-accion="guardar" data-clave="${esc(clave)}" aria-pressed="${g}" aria-label="${g ? 'Quitar de guardados' : 'Guardar'}">${ico(g ? 'guardado' : 'guardar')}</button>`;
  };
  const vacio = (emoji, titulo, txt, boton = '') => `<div class="vacio"><span class="vacio-e" aria-hidden="true">${emoji}</span><h2>${titulo}</h2><p>${txt}</p>${boton}</div>`;
  const seg = (items, cls = '') => `<div class="seg ${cls}" role="group"><span class="seg-luz" aria-hidden="true"></span>${items.join('')}</div>`;

  function encabezado({ titulo = '', atras = true, derecha = '', cls = '' } = {}) {
    return `<header class="enc ${derecha ? 'con-der' : ''} ${cls}">
      ${atras ? `<button class="redondo ${cls.includes('flota') ? 'vidrio' : ''}" data-accion="atras" aria-label="Atrás">${ico('atras')}</button>` : '<span></span>'}
      <h1 class="enc-t">${titulo}</h1>
      <span class="enc-d">${derecha}</span>
    </header>`;
  }

  function filaPlatillo(p, i) {
    const r = S.rest[p.restaurante], k = dist(r), est = estado(r);
    return `<a class="fila ${i != null ? 'con-pos' : ''}" href="#/p/${esc(p.id)}">
      ${i != null ? `<span class="pos ${i === 0 ? 'oro' : ''}">${i + 1}</span>` : ''}
      ${tile(p)}
      <span class="fila-txt"><b>${esc(p.nombre)}</b><small><i class="punto ${est.abierto ? 'si' : ''}" aria-label="${est.abierto ? 'Abierto' : 'Cerrado'}"></i><span>${esc(r.nombre)}${k != null ? ' · ' + distTxt(k) : ''}</span></small></span>
      <span class="fila-cal">${califMini(p.stats)}<small>${miles(p.stats.total)}</small></span>
    </a>`;
  }
  function filaRest(r) {
    const est = estado(r), k = dist(r);
    return `<a class="fila" href="#/r/${esc(r.id)}">
      <span class="tile t-${r.color}" aria-hidden="true">${r.emoji}</span>
      <span class="fila-txt"><b>${esc(r.nombre)}</b><small><i class="punto ${est.abierto ? 'si' : ''}"></i><span>${esc(r.colonia)}${k != null ? ' · ' + distTxt(k) : ''}</span>${r.fundador ? insFundador(true) : ''}</small></span>
      <span class="fila-cal">${califMini(r.stats)}<small>${miles(r.stats.total)}</small></span>
    </a>`;
  }
  function tarjetaP(p, cls = '') {
    const r = S.rest[p.restaurante], est = estado(r), k = dist(r);
    return `<a class="tarjeta-p ${cls}" href="#/p/${esc(p.id)}">
      <span class="tp-foto g-${colorDe(p.categoria)}"><span aria-hidden="true">${p.emoji}</span>${califMini(p.stats)}${r.fundador ? `<span class="ins vidrio">${ico('estrella')}Fundador</span>` : ''}</span>
      <span class="tp-txt"><b>${esc(p.nombre)}</b><small><i class="punto ${est.abierto ? 'si' : ''}"></i>${esc(r.nombre)}${k != null ? ' · ' + distTxt(k) : ''}</small></span>
    </a>`;
  }

  // ======================================================================
  // VISTAS
  // ======================================================================

  // ---- 0. Bienvenida (solo la primera vez) ----
  function vBienvenida() {
    const g = gustos();
    const flotan = [['🌮', '8%', '14%'], ['🍣', '70%', '6%'], ['☕', '82%', '58%'], ['🍔', '4%', '64%'], ['🍨', '44%', '84%'], ['🍜', '62%', '78%']];
    return `<div class="pag bienvenida">
      <button class="bv-saltar" data-accion="fin-bienvenida">Saltar</button>
      <div class="bv-pasos" id="bvPasos">
        <section class="bv-paso">
          <div class="bv-arte"><span class="bv-plato">${plato()}</span>${flotan.map(([e, x, y], i) => `<span class="bv-emoji" style="left:${x};top:${y};--i:${i}" aria-hidden="true">${e}</span>`).join('')}</div>
          <h1>Lo mejor de tu ciudad, platillo por platillo.</h1>
          <p>No reseñamos restaurantes completos: te decimos qué pedir en cada lugar.</p>
        </section>
        <section class="bv-paso">
          <div class="bv-arte"><div class="bv-tarjeta"><span class="tile t-rosa">🌮</span><b>Tacos al pastor</b><small>${platos(4.6, 'chicos')} 4.6 · 1,204 reseñas</small></div></div>
          <h1>Califica con platitos, en 30 segundos.</h1>
          <p>Tocas de 1 a 5 platitos, eliges lo que aplique y listo. Mientras más reseñas, más subes de nivel.</p>
        </section>
        <section class="bv-paso">
          <h1>¿Qué te gusta comer?</h1>
          <p>Toca los que quieras. Con eso te recomendamos cosas desde el inicio.</p>
          <div class="chips bv-gustos">${S.cat.categorias.map(c => `<button class="chip ${(g[c.id] || 0) > 0 ? 'activo' : ''}" data-accion="gusto" data-c="${c.id}">${c.emoji} ${esc(c.nombre)}</button>`).join('')}</div>
        </section>
      </div>
      <div class="bv-abajo">
        <div class="bv-puntos" id="bvPuntos"><i class="ver"></i><i></i><i></i></div>
        <button class="boton primario ancho" data-accion="bv-siguiente" id="bvBoton">Siguiente</button>
        ${api.modo === 'demo' ? '<p class="bv-nota">Versión demo: restaurantes y reseñas ficticios.</p>' : ''}
      </div>
    </div>`;
  }

  // ---- 1. Abrir: ¿Qué se te antoja? ----
  function vAntojo() {
    const m = momentoActual();
    const cats = catsDelMomento().slice(0, 6);
    const u = api.usuario();
    return `<div class="pag antojo">
      <div class="top">${logo()}<a class="enlace-s" href="#/">Saltar${ico('der')}</a></div>
      <p class="saludo">${m.emoji} ${saludo()}${u ? ', ' + esc(u.nombre.split(' ')[0]) : ''}</p>
      <h1 class="titulo">${esc(m.pregunta)}</h1>
      <a class="elige-hero" href="#/elige">
        <span class="dado">${ico('dado')}</span>
        <span><b>Elige por mí</b><small>Desliza y decide en segundos</small></span>
        ${ico('flecha')}
      </a>
      <div class="sec"><div class="sec-t"><h2>O elige tu antojo</h2></div>
        <div class="rejilla-antojos">${cats.map(c => `<a class="antojo-c t-${c.color}" href="#/elige/${c.id}"><span aria-hidden="true">${c.emoji}</span>${esc(c.nombre)}</a>`).join('')}</div>
      </div>
      <div class="saltar-abajo"><a class="boton suave chico" href="#/">Ver todo en el inicio</a></div>
    </div>`;
  }

  // ---- 2. Elige por mí: tarjetas para deslizar (derecha = se me antoja, izquierda = nel) ----
  const gustos = () => api.LS.leer('gustos', {});
  function sumarGusto(cat, n) {
    const g = gustos(); g[cat] = Math.max(-6, Math.min(12, (g[cat] || 0) + n)); api.LS.guardar('gustos', g);
  }
  const categoriasFavoritas = () => Object.entries(gustos()).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k]) => k);

  function armarMazo(catId) {
    const m = momentoActual(), g = gustos();
    let base = S.cat.platillos.filter(p => p.stats.total >= 3);
    base = catId ? base.filter(p => p.categoria === catId) : base.filter(p => (S.catPorId[p.categoria].momentos || []).includes(m.id));
    let abiertos = base.filter(p => estado(S.rest[p.restaurante]).abierto);
    const todosCerrados = !abiertos.length;
    if (todosCerrados) abiertos = base;
    const vistos = new Set(S.vistosElige);
    const puntua = p => {
      const k = dist(S.rest[p.restaurante]);
      return p.stats.puntaje + (catId ? 0 : (g[p.categoria] || 0) * 0.06) + (k != null ? Math.max(0, 1 - k / 6) * 0.5 : 0) + Math.random() * 0.45;
    };
    const lista = abiertos.filter(p => !vistos.has(p.id)).map(p => [p, puntua(p)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const orden = rankeados(abiertos);
    S.mazo = { cat: catId || '', lista, i: 0, todosCerrados, total: abiertos.length, top: new Set(orden.slice(0, Math.max(3, Math.ceil(orden.length / 4))).map(p => p.id)), primero: orden[0] && orden[0].id };
  }

  function motivo(p) {
    const r = S.rest[p.restaurante], est = estado(r), k = dist(r), m = momentoActual(), cat = S.catPorId[p.categoria];
    const partes = [S.mazo.top.has(p.id) ? (S.mazo.cat ? `De lo mejor en ${cat.nombre.toLowerCase()}` : `De lo mejor ${m.nombre.toLowerCase()}`) : 'Muy buenas reseñas'];
    if (k != null && k < 15) partes.push(`a ${distTxt(k)} de ti`);
    if (p.stats.repetiria >= 50) partes.push(`${Math.round(p.stats.repetiria / 10)} de cada 10 lo repetirían`);
    return partes.join(' · ');
  }

  function cartaHTML(p, arriba) {
    const r = S.rest[p.restaurante], est = estado(r), k = dist(r), m = momentoActual(), cat = S.catPorId[p.categoria];
    const insignia = S.mazo.primero === p.id ? `🔥 Nº1 ${S.mazo.cat ? 'en ' + esc(cat.nombre) : esc(m.nombre.toLowerCase())}` : `${cat.emoji} ${esc(cat.nombre)}`;
    const pista = arriba && !api.LS.leer('elige.pista', false);
    return `<article class="carta-elige ${arriba ? 'arriba' : 'atras'} ${pista ? 'pista' : ''}" data-id="${esc(p.id)}" ${arriba ? 'tabindex="0" aria-label="' + esc(p.nombre + ', ' + r.nombre) + '. Desliza a la derecha si se te antoja, a la izquierda para ver otro."' : 'aria-hidden="true"'}>
      <span class="sello si">¡Se me antoja!</span><span class="sello no">Nel</span>
      <div class="carta-foto g-${cat.color}">
        <span class="ins vidrio">${insignia}</span>
        ${r.fundador ? insFundador() : ''}
        <span class="carta-emoji" aria-hidden="true">${p.emoji}</span>
      </div>
      <div class="carta-cuerpo">
        <div class="carta-fila"><h2>${esc(p.nombre)}</h2><span class="cal grande">${plato()}${uno(p.stats.prom)}</span></div>
        <p class="carta-lugar">${esc(r.nombre)} · ${k != null ? distTxt(k) : esc(r.colonia)} · ${precioTxt(p)}</p>
        <p class="carta-cita" data-cita="${esc(p.id)}">${esc(motivo(p))}</p>
        <div class="chips">
          <span class="chip ${est.abierto ? 'verde' : ''}">${est.abierto ? 'Abierto ahora' : esc(est.txt)}</span>
          <span class="chip">${miles(p.stats.total)} reseñas</span>
          ${p.etiquetas.includes('vegetariano') ? '<span class="chip">🥬 Vegetariano</span>' : ''}
        </div>
      </div>
    </article>`;
  }

  function vElige(catId) {
    if (!S.mazo || S.mazo.cat !== (catId || '') || S.mazo.i >= S.mazo.lista.length) armarMazo(catId);
    const fav = categoriasFavoritas();
    const cats = catsDelMomento().sort((a, b) => (fav.includes(b.id) ? 1 : 0) - (fav.includes(a.id) ? 1 : 0));
    const { lista, i } = S.mazo;
    const actual = lista[i], sig = lista[i + 1];
    const nGuard = [...S.guardados].filter(c => c.startsWith('p:')).length;
    return `<div class="pag elige">
      <header class="enc con-der"><button class="redondo" data-accion="atras" aria-label="Cerrar">${ico('cerrar')}</button><h1 class="enc-t">Elige por mí</h1><span class="enc-d"><a class="mis" href="#/guardados?t=p" aria-label="Mis antojos guardados">${ico('guardado')}<b id="nGuard">${nGuard}</b></a></span></header>
      <p class="elige-pregunta">¿Qué tipo de comida?</p>
      <div class="desliza tipos">
        <a class="chip ${!catId ? 'activo' : ''}" href="#/elige" data-reemplaza="1">✨ Lo que sea</a>
        ${cats.map(c => `<a class="chip ${catId === c.id ? 'activo' : ''}" href="#/elige/${c.id}" data-reemplaza="1">${c.emoji} ${esc(c.nombre)}</a>`).join('')}
      </div>
      ${S.mazo.todosCerrados && actual ? `<p class="alerta-oscura">A esta hora casi todo está cerrado: te mostramos lo mejor para cuando abra.</p>` : ''}
      <div class="mazo" id="mazo">
        ${actual ? (sig ? cartaHTML(sig, false) : '') + cartaHTML(actual, true)
          : `<div class="mazo-fin"><span aria-hidden="true">🍽️</span><h2>${S.mazo.total ? 'Ya viste todo' : 'Nada por aquí todavía'}</h2><p>${S.mazo.total ? 'Prueba otro tipo de comida o vuelve a empezar.' : 'Aún no hay suficientes reseñas de esto.'}</p>${S.mazo.total ? '<button class="boton amarillo" data-accion="reiniciar-mazo">Volver a empezar</button>' : ''}</div>`}
      </div>
      ${actual ? `<div class="botones-swipe">
        <button class="sw no" data-accion="swipe" data-dir="no" aria-label="Nel, otro"><b>${ico('cerrar')}</b>Nel</button>
        <button class="sw si" data-accion="swipe" data-dir="si" aria-label="Se me antoja"><b>${ico('corazon')}</b>Se me antoja</button>
        <button class="sw ya" data-accion="swipe" data-dir="ya" aria-label="Ya lo probé, reseñar"><b>${ico('palomita')}</b>Ya lo probé</button>
      </div>
      <p class="pie-elige">Desliza la tarjeta · tócala para ver reseñas${S.ubic ? '' : ' · <button class="enlace" data-accion="ubicacion">Usar mi ubicación</button>'}</p>` : ''}
    </div>`;
  }

  async function ponerCita() {
    const el = $('.carta-elige.arriba .carta-cita'); if (!el) return;
    const id = el.dataset.cita;
    const rs = (await api.resenas(id)).filter(x => x.texto && x.calificacion >= 4).sort((a, b) => b.acuerdo - a.acuerdo);
    const el2 = $(`.carta-elige.arriba .carta-cita[data-cita="${CSS.escape(id)}"]`);
    if (el2 && rs[0]) { el2.classList.add('con-cita'); el2.innerHTML = `“${esc(rs[0].texto)}”<small>${esc(rs[0].autor)}</small>`; }
  }

  function decidir(dir) {
    const carta = $('.carta-elige.arriba'); if (!carta || carta.dataset.saliendo) return;
    const p = S.porId[carta.dataset.id];
    carta.dataset.saliendo = '1';
    carta.style.transform = '';
    carta.classList.remove('pista');
    carta.classList.add(dir === 'no' ? 'sale-izq' : dir === 'si' ? 'sale-der' : 'sale-arriba');
    api.LS.guardar('elige.pista', true);
    vibrar(dir === 'si' ? 14 : 8);
    S.vistosElige.push(p.id);
    sumarGusto(p.categoria, dir === 'si' ? 2 : dir === 'ya' ? 1 : -1);
    const atras = $('.carta-elige.atras');
    if (atras) { atras.style.transition = 'transform .45s var(--resorte), opacity .3s'; atras.style.transform = 'none'; atras.style.opacity = '1'; }
    setTimeout(() => {
      S.mazo.i++;
      if (dir === 'si') { if (!S.guardados.has('p:' + p.id)) { S.guardados.add('p:' + p.id); api.guardar('p:' + p.id, true).catch(() => {}); } mostrarAntojo(p); }
      else if (dir === 'ya') { S.borrador = null; location.hash = '#/resenar/' + p.id; }
      else render();
    }, 300);
  }

  function mostrarAntojo(p) {
    const r = S.rest[p.restaurante], est = estado(r);
    pintar(`<div class="pag elige match">
      ${confeti()}
      <span class="match-circ" aria-hidden="true"></span>
      <span class="match-emoji" aria-hidden="true">${p.emoji}</span>
      <h1>¡Se te antojó!</h1>
      <p class="match-txt"><b>${esc(p.nombre)}</b> en <b>${esc(r.nombre)}</b>.<br>Lo guardamos en tus antojos.</p>
      <p class="match-estado ${est.abierto ? 'si' : ''}">${ico('reloj')} ${esc(est.txt)}</p>
      <div class="match-botones">
        <a class="boton primario ancho" href="${rutaMapa(r)}" target="_blank" rel="noopener">${ico('ruta')} Cómo llegar</a>
        <a class="boton suave ancho" href="#/p/${esc(p.id)}">Ver reseñas del platillo</a>
        <button class="boton suave ancho" data-accion="seguir-eligiendo">Seguir viendo opciones</button>
      </div>
    </div>`, 'adelante');
  }

  function activarMazo() {
    ponerCita();
    const carta = $('.carta-elige.arriba'); if (!carta) return;
    let x0 = 0, y0 = 0, dx = 0, dy = 0, t0 = 0, arrastrando = false;
    const mover = () => {
      carta.style.transform = `translate(${dx}px, ${dy * 0.25}px) rotate(${dx / 16}deg)`;
      carta.style.setProperty('--si', Math.max(0, Math.min(1, dx / 80)));
      carta.style.setProperty('--no', Math.max(0, Math.min(1, -dx / 80)));
    };
    carta.addEventListener('pointerdown', e => {
      if (e.target.closest('a,button') || carta.dataset.saliendo) return;
      arrastrando = true; x0 = e.clientX; y0 = e.clientY; dx = dy = 0; t0 = Date.now();
      carta.setPointerCapture(e.pointerId); carta.classList.add('arrastra'); carta.classList.remove('pista');
    });
    carta.addEventListener('pointermove', e => { if (!arrastrando) return; dx = e.clientX - x0; dy = e.clientY - y0; mover(); });
    const soltar = () => {
      if (!arrastrando) return; arrastrando = false; carta.classList.remove('arrastra');
      const rapido = Math.abs(dx) / Math.max(1, Date.now() - t0) > 0.6 && Math.abs(dx) > 40;
      if (Math.abs(dx) > 100 || rapido) decidir(dx > 0 ? 'si' : 'no');
      else if (Math.abs(dx) < 6 && Math.abs(dy) < 6) location.hash = '#/p/' + carta.dataset.id;
      else { dx = dy = 0; carta.style.transform = ''; carta.style.setProperty('--si', 0); carta.style.setProperty('--no', 0); }
    };
    carta.addEventListener('pointerup', soltar);
    carta.addEventListener('pointercancel', soltar);
  }
  document.addEventListener('keydown', e => {
    if (!$('.carta-elige.arriba') || !$('#hoja').hidden || /input|textarea/i.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowRight') decidir('si');
    if (e.key === 'ArrowLeft') decidir('no');
  });
  const rutaMapa = r => `https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lng}`;

  // ---- 3. Inicio ----
  function vInicio() {
    const m = momentoActual(), u = api.usuario();
    const populares = rankeados(S.cat.platillos).slice(0, 5);
    const fundadores = rankeados(S.cat.restaurantes.filter(r => r.fundador));
    const delMomento = rankeados(deMomento(m)).sort((a, b) => estado(S.rest[b.restaurante]).abierto - estado(S.rest[a.restaurante]).abierto);
    const momento = unoPorLugar(delMomento, 8);
    return `<div class="pag inicio">
      <div class="top">${logo()}<span class="top-d">${botonTema()}${botonCiudad()}</span></div>
      <p class="saludo">${m.emoji} ${saludo()}${u ? ', ' + esc(u.nombre.split(' ')[0]) : ''}</p>
      <h1 class="titulo">${esc(m.pregunta)}</h1>
      <a class="buscador-falso" href="#/buscar?enfoca=1">${ico('lupa')}Tacos, café, sushi, una colonia…</a>
      <div class="desliza cats-p">${catsDelMomento().map(c => `<a class="cat-p" href="#/buscar?c=${c.id}"><span class="t-${c.color}" aria-hidden="true">${c.emoji}</span>${esc(c.nombre.replace('Ramen y asiática', 'Asiática').replace('Postres y nieves', 'Postres').replace('Birria y pozole', 'Birria'))}</a>`).join('')}</div>
      <a class="elige-hero" href="#/elige"><span class="dado">${ico('dado')}</span><span><b>¿Indeciso? Elige por mí</b><small>Desliza tarjetas y encuentra tu antojo</small></span>${ico('flecha')}</a>
      ${S.instalar ? `<div class="sec"><button class="nota" data-accion="instalar"><span class="tile t-azul">📲</span><span><b>Instala Antoki</b><small>Abre más rápido y funciona sin señal</small></span>${ico('der')}</button></div>` : ''}
      ${seccionParaTi()}
      <section class="sec">
        <div class="sec-t"><h2>Lo más rico en Antoki</h2><span style="display:flex;align-items:center;gap:2px"><button class="explica" data-accion="como-ordenamos" aria-label="¿Cómo ordenamos?">${ico('info')}</button><a class="enlace-s" href="#/populares">Ver todo${ico('der')}</a></span></div>
        <div class="lista">${populares.map(filaPlatillo).join('')}</div>
      </section>
      ${momento.length ? `<section class="sec">
        <div class="sec-t"><h2>${esc(m.nombre)} ${m.emoji}</h2><a class="enlace-s" href="#/buscar?m=${m.id}">Ver más${ico('der')}</a></div>
        <div class="carrusel">${momento.map(p => tarjetaP(p)).join('')}</div>
      </section>` : ''}
      <section class="sec">
        <div class="sec-t"><h2>Fundadores</h2><a class="enlace-s" href="#/fundadores">Qué es${ico('der')}</a></div>
        <p class="sec-sub">Los primeros lugares que creyeron en Antoki</p>
        <div class="carrusel circulos">${fundadores.map(r => `<a class="circulo toque" href="#/r/${esc(r.id)}"><span class="aro-f t-${r.color}"><span aria-hidden="true">${r.emoji}</span><i>${ico('estrella')}</i></span><b>${esc(r.nombre.replace(/^(Taquería|Carnitas|Mariscos|Birriería|Nieves|Café|Cafetería) /, ''))}</b></a>`).join('')}</div>
      </section>
      <div class="sec"><a class="nota toque" href="${FORM_RESTAURANTES}" target="_blank" rel="noopener"><span class="tile t-crema">🏪</span><span><b>¿Tienes un restaurante?</b><small>Regístralo gratis y sé de los fundadores</small></span>${ico('der')}</a></div>
      <p class="pie-app">Antoki ${VERSION}${api.modo === 'demo' ? ' · datos ficticios' : ''} · <a href="#/ajustes">Ajustes</a> · <a href="../aviso-de-privacidad.html">Privacidad</a></p>
    </div>`;
  }

  function seccionParaTi() {
    const fav = categoriasFavoritas().slice(0, 3);
    if (!fav.length) {
      return `<section class="sec"><div class="gustos-caja">
        <h3>Te recomendamos según tus gustos</h3>
        <p>¿Qué tipo de comida te gusta? Toca los que quieras.</p>
        <div class="chips">${S.cat.categorias.slice(0, 10).map(c => `<button class="chip chico" data-accion="gusto" data-c="${c.id}">${c.emoji} ${esc(c.nombre)}</button>`).join('')}</div>
        <button class="boton oscuro chico" data-accion="listo-gustos">Ver mis recomendaciones</button>
      </div></section>`;
    }
    const nombres = fav.map(c => S.catPorId[c].nombre.toLowerCase());
    const frase = nombres.length > 1 ? nombres.slice(0, -1).join(', ') + ' y ' + nombres.slice(-1) : nombres[0];
    const lista = unoPorLugar(rankeados(S.cat.platillos.filter(p => fav.includes(p.categoria))), 6);
    return `<section class="sec">
      <div class="sec-t"><h2>Para ti</h2><button class="enlace-s" data-accion="editar-gustos">Mis gustos${ico('der')}</button></div>
      <p class="sec-sub">Porque te gusta${fav.length > 1 ? 'n' : ''} ${esc(frase)}</p>
      <div class="carrusel">${lista.map(p => tarjetaP(p, 'ancha')).join('')}</div>
    </section>`;
  }

  // ---- Populares y Fundadores ----
  function vPopulares(params) {
    const c = params.get('c') || '';
    const lista = rankeados(S.cat.platillos.filter(p => !c || p.categoria === c)).slice(0, 30);
    return `<div class="pag">
      ${encabezado({ titulo: 'Lo más rico', cls: 'auto-t', derecha: `<button class="redondo" data-accion="como-ordenamos" aria-label="¿Cómo ordenamos?">${ico('info')}</button>` })}
      <div class="cabeza-pag"><h1 class="titulo">Lo más rico</h1><p class="bajada">Ordenado por calificación y cuántas reseñas tiene.</p></div>
      <div class="desliza" style="margin-bottom:16px">
        <a class="chip ${!c ? 'activo' : ''}" href="#/populares" data-reemplaza="1">Todos</a>
        ${S.cat.categorias.map(x => `<a class="chip ${c === x.id ? 'activo' : ''}" href="#/populares?c=${x.id}" data-reemplaza="1">${x.emoji} ${esc(x.nombre)}</a>`).join('')}
      </div>
      ${lista.length ? `<div class="lista">${lista.map(filaPlatillo).join('')}</div>` : vacio('🍽️', 'Sin platillos', 'Aún no hay platillos en esta categoría.')}
    </div>`;
  }

  function vFundadores() {
    const lista = rankeados(S.cat.restaurantes.filter(r => r.fundador));
    return `<div class="pag">
      ${encabezado({ titulo: 'Fundadores', cls: 'auto-t' })}
      <div class="cabeza-pag"><h1 class="titulo">Fundadores</h1><p class="bajada">Los primeros 100 restaurantes que se unan a Antoki llevan esta insignia para siempre. No cambia su calificación: solo reconoce que creyeron desde el inicio.</p></div>
      <div class="lista">${lista.map(filaRest).join('')}</div>
      <a class="boton suave ancho" style="margin-top:18px" href="${FORM_RESTAURANTES}" target="_blank" rel="noopener">${ico('tienda')} Registrar mi restaurante</a>
    </div>`;
  }

  // ---- 4. Buscar (mapa y lista) ----
  const FILTROS = [
    ['abierto', 'Abierto ahora', (p, r) => estado(r).abierto, true],
    ['cal45', '4.5 o más', p => p.stats.prom >= 4.5, true],
    ['barato', 'Económico $', (p, r) => r.precio === 1, true],
    ['fundador', 'Fundadores', (p, r) => r.fundador],
    ['vegetariano', 'Vegetariano', p => p.etiquetas.includes('vegetariano')],
    ['cerca', 'A menos de 3 km', (p, r) => dist(r) != null && dist(r) <= 3]
  ];
  const POPULARES_BUSQ = ['Tacos al pastor', 'Carnitas', 'Chilaquiles', 'Café', 'Sushi', 'Hamburguesa', 'Pozole', 'Nieve'];

  function resultados(b = S.buscar) {
    const q = norm(b.q).trim();
    let lista = S.cat.platillos.filter(p => {
      const r = S.rest[p.restaurante], c = S.catPorId[p.categoria];
      if (b.c && p.categoria !== b.c) return false;
      if (b.m && !(c.momentos || []).includes(b.m)) return false;
      for (const f of FILTROS) if (b.filtros.includes(f[0]) && !f[2](p, r)) return false;
      if (q) {
        const texto = norm([p.nombre, r.nombre, c.nombre, r.colonia, p.descripcion, p.etiquetas.join(' ')].join(' '));
        return q.split(/\s+/).every(w => texto.includes(w));
      }
      return true;
    });
    return b.filtros.includes('cerca') ? lista.sort((x, y) => dist(S.rest[x.restaurante]) - dist(S.rest[y.restaurante])) : rankeados(lista);
  }
  const nFiltros = (b = S.buscar) => (b.c ? 1 : 0) + (b.m ? 1 : 0) + b.filtros.length;

  function vBuscar(params) {
    const b = S.buscar;
    if (params.has('c')) { b.c = params.get('c'); b.q = ''; b.m = ''; }
    if (params.has('m')) { b.m = params.get('m'); b.q = ''; b.c = ''; }
    if (params.has('f')) b.filtros = params.get('f').split(',').filter(Boolean);
    if (params.has('q')) b.q = params.get('q');
    if (params.has('c') || params.has('m') || params.has('f') || params.has('q')) history.replaceState(null, '', '#/buscar');
    const mapaM = b.modo === 'mapa';
    const controles = `
      <div class="barra-busca">
        <label class="buscador">${ico('lupa')}<input id="q" type="search" placeholder="Platillo, lugar o colonia" value="${esc(b.q)}" autocomplete="off" enterkeyhint="search" aria-label="Buscar"><button class="limpiar ${b.q ? '' : 'oculto'}" data-accion="limpiar-q" aria-label="Borrar búsqueda">${ico('cerrar')}</button></label>
        <button class="btn-filtros toque" data-accion="filtros" aria-label="Filtros">${ico('filtro')}${nFiltros() ? `<b>${nFiltros()}</b>` : ''}</button>
      </div>
      <div class="buscar-fila2">
        ${seg([`<button data-accion="modo" data-modo="mapa" aria-pressed="${mapaM}">${ico('mapa')}Mapa</button>`, `<button data-accion="modo" data-modo="lista" aria-pressed="${!mapaM}">${ico('lista')}Lista</button>`])}
        <div class="desliza" id="chipsRapidos">${chipsRapidos()}</div>
      </div>`;
    if (mapaM) return `<div class="pag buscar con-mapa"><div class="flotante">${controles}</div><div id="resultados"></div></div>`;
    return `<div class="pag buscar">
      <div class="cabeza-pag"><h1 class="titulo">Buscar</h1></div>
      ${controles}
      <div id="resultados"></div>
    </div>`;
  }

  function chipsRapidos() {
    const b = S.buscar, c = S.catPorId[b.c], m = D.MOMENTOS.find(x => x.id === b.m);
    const activos = [];
    if (c) activos.push(`<button class="chip activo" data-accion="quitar-f" data-f="c">${c.emoji} ${esc(c.nombre)} ${ico('cerrar', 'mini')}</button>`);
    if (m) activos.push(`<button class="chip activo" data-accion="quitar-f" data-f="m">${m.emoji} ${esc(m.nombre)} ${ico('cerrar', 'mini')}</button>`);
    FILTROS.filter(f => b.filtros.includes(f[0])).forEach(f => activos.push(`<button class="chip activo" data-accion="quitar-f" data-f="${f[0]}">${f[1]} ${ico('cerrar', 'mini')}</button>`));
    const rapidos = FILTROS.filter(f => f[3] && !b.filtros.includes(f[0])).map(f => `<button class="chip" data-accion="filtro" data-f="${f[0]}">${f[0] === 'cal45' ? plato() : ''}${f[1]}</button>`);
    return activos.concat(c ? [] : [`<button class="chip" data-accion="elegir-cat">Antojo ${ico('abajo', 'mini')}</button>`]).concat(rapidos).join('');
  }
  function refrescarControles() {
    const cr = $('#chipsRapidos'); if (cr) cr.innerHTML = chipsRapidos();
    const bf = $('.btn-filtros'); if (bf) bf.innerHTML = ico('filtro') + (nFiltros() ? `<b>${nFiltros()}</b>` : '');
  }

  let mapa = null, capaMarcas = null, restSel = null;
  function dibujarMorelia() {
    const M = window.ANTOKI_MAPA_MORELIA, m = $('#mapa');
    if (!M || !mapa || !m || m.dataset.ilustrado) return;
    m.dataset.ilustrado = '1';
    const os = oscuro();
    const capa = L.layerGroup().addTo(mapa);
    M.parques.forEach(x => L.polygon(x.puntos, { stroke: false, fillColor: os ? '#1c2a1b' : '#d9efcf', fillOpacity: 1, interactive: false }).addTo(capa));
    const finas = [], centro = [];
    for (let la = 19.664; la <= 19.724; la += 0.0036) finas.push([[la, -101.228], [la, -101.146]]);
    for (let lo = -101.228; lo <= -101.146; lo += 0.0036) finas.push([[19.664, lo], [19.724, lo]]);
    for (let la = 19.6975; la <= 19.7075; la += 0.0012) centro.push([[la, -101.2010], [la, -101.1840]]);
    for (let lo = -101.2010; lo <= -101.1840; lo += 0.0013) centro.push([[19.6975, lo], [19.7075, lo]]);
    L.polyline(finas, { color: os ? '#221b17' : '#ece4da', weight: 2, interactive: false }).addTo(capa);
    L.polyline(centro, { color: os ? '#2a221d' : '#ffffff', weight: 3, interactive: false }).addTo(capa);
    L.polyline(M.rio, { color: os ? '#17283a' : '#cde3f5', weight: 7, interactive: false, className: 'mapa-calle' }).addTo(capa);
    M.calles.filter(c => !c.g).forEach(c => L.polyline(c.p, { color: os ? '#33291f' : '#ffffff', weight: 5, interactive: false, className: 'mapa-calle' }).addTo(capa));
    M.calles.filter(c => c.g).forEach(c => {
      L.polyline(c.p, { color: os ? '#241b15' : '#e8d8c4', weight: 11, interactive: false, className: 'mapa-calle' }).addTo(capa);
      L.polyline(c.p, { color: os ? '#43362b' : '#fff7ea', weight: 8, interactive: false, className: 'mapa-calle' }).addTo(capa);
    });
    M.etiquetas.forEach(e => L.marker(e.p, { interactive: false, keyboard: false, zIndexOffset: -1000, icon: L.divIcon({ className: '', html: `<span class="colonia-txt ${e.tipo || ''}">${esc(e.t)}</span>`, iconSize: null }) }).addTo(capa));
    S.mapaIlustrado = true;
    const pie = $('#mapaPie'); if (pie && !pie.querySelector('.nota-mapa')) pie.insertAdjacentHTML('afterbegin', '<span class="nota-mapa">Mapa ilustrado aproximado</span>');
  }

  function pintarResultados() {
    const cont = $('#resultados'); if (!cont) return;
    const b = S.buscar, lista = resultados();
    if (b.modo === 'lista') {
      if (mapa) { mapa.remove(); mapa = null; }
      const q = norm(b.q).trim();
      if (!q && !nFiltros()) {
        cont.innerHTML = `<div class="sugeridas">
          <h3>Lo que más se busca</h3>
          <div class="chips">${POPULARES_BUSQ.map(t => `<button class="chip suave" data-accion="buscar-txt" data-q="${esc(t)}">${ico('lupa', 'mini')}${esc(t)}</button>`).join('')}</div>
          <h3>Explora por antojo</h3>
          <div class="rejilla-cats">${S.cat.categorias.map(c => `<button class="cat-g t-${c.color}" data-accion="poner-cat" data-c="${c.id}"><span aria-hidden="true">${c.emoji}</span>${esc(c.nombre)}</button>`).join('')}</div>
        </div>`;
        return;
      }
      const lugares = q ? S.cat.restaurantes.filter(r => norm(r.nombre + ' ' + r.colonia).includes(q)).slice(0, 4) : [];
      cont.innerHTML = `${lugares.length ? `<p class="conteo"><span>Lugares</span></p><div class="lista">${lugares.map(filaRest).join('')}</div>` : ''}
        <p class="conteo"><span>${plural(lista.length, 'platillo')}</span><span>${b.filtros.includes('cerca') ? 'Más cercanos primero' : 'Mejor calificados primero'}</span></p>
        ${lista.length ? `<div class="lista">${lista.slice(0, 60).map(p => filaPlatillo(p)).join('')}</div>` : vacio('🔎', 'Sin resultados', 'Prueba con otra palabra o quita algún filtro.', `<button class="boton suave" data-accion="sugerir">Sugerir un platillo o lugar</button>`)}`;
      return;
    }
    // Mapa
    const porRest = new Map();
    for (const p of lista) { if (!porRest.has(p.restaurante)) porRest.set(p.restaurante, []); porRest.get(p.restaurante).push(p); }
    let nuevo = false;
    if (!cont.querySelector('#mapa')) {
      cont.innerHTML = `<div id="mapa" class="mapa" aria-label="Mapa de restaurantes"></div><div class="mapa-pie" id="mapaPie"></div>`;
      if (mapa) { mapa.remove(); mapa = null; }
    }
    if (!window.L) { $('#mapa').innerHTML = '<p class="sin-mapa">No se pudo cargar el mapa. Usa la vista de lista.</p>'; return; }
    if (!mapa) {
      nuevo = true;
      const centro = S.ubic && km(S.ubic, ciudad()) < 30 ? S.ubic : ciudad();
      mapa = L.map('mapa', { zoomControl: false, attributionControl: true }).setView([centro.lat, centro.lng], 14);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' })
        .once('tileerror', () => dibujarMorelia()).addTo(mapa);
      if (S.ubic) L.circleMarker([S.ubic.lat, S.ubic.lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#2f7cf6', fillOpacity: 1 }).addTo(mapa);
      capaMarcas = L.layerGroup().addTo(mapa);
      mapa.on('click', () => { if (restSel) { restSel = null; pintarResultados(); } });
    }
    capaMarcas.clearLayers();
    const puntos = []; let i = 0;
    for (const [rid, ps] of porRest) {
      const r = S.rest[rid], mejor = ps[0], sel = restSel === rid;
      const icon = L.divIcon({ className: '', html: `<span class="marca ${sel ? 'sel' : ''} ${estado(r).abierto ? '' : 'cerrado'}" style="--i:${nuevo || pintarResultados.ajustar ? i++ : 0}">${plato()}${mejor.stats.total ? uno(mejor.stats.prom) : 'Nuevo'}</span>`, iconSize: null });
      const mk = L.marker([r.lat, r.lng], { icon, keyboard: true, title: r.nombre, zIndexOffset: sel ? 1000 : 0 }).addTo(capaMarcas);
      mk.on('click', (e) => { L.DomEvent.stopPropagation(e); restSel = rid; vibrar(); pintarResultados(); mapa.panTo([r.lat, r.lng], { animate: true }); });
      puntos.push([r.lat, r.lng]);
    }
    mapa.invalidateSize();
    if (!restSel && puntos.length && pintarResultados.ajustar) {
      if (nFiltros() || b.q) mapa.fitBounds(puntos, { paddingTopLeft: [40, 170], paddingBottomRight: [40, 150], maxZoom: 16 });
      else { const c = S.ubic && km(S.ubic, ciudad()) < 30 ? S.ubic : ciudad(); mapa.setView([c.lat, c.lng], 14); }
    }
    pintarResultados.ajustar = false;
    setTimeout(() => mapa && mapa.invalidateSize(), 60);
    const pie = $('#mapaPie'), nota = S.mapaIlustrado ? '<span class="nota-mapa">Mapa ilustrado aproximado</span>' : '';
    if (restSel && porRest.has(restSel)) {
      const r = S.rest[restSel], est = estado(r), k = dist(r);
      const pedidos = r.platillos.slice().sort((a, b) => b.stats.total - a.stats.total).slice(0, 3);
      pie.innerHTML = `${nota}<div class="mapa-carta">
        <div class="mc-top"><span class="tile t-${r.color}" aria-hidden="true">${r.emoji}</span><div style="min-width:0"><b>${esc(r.nombre)}</b><small><i class="punto ${est.abierto ? 'si' : ''}"></i>${k != null ? distTxt(k) + ' · ' : ''}${esc(est.txt)}</small></div>${califMini(r.stats)}</div>
        <ol class="mc-menu">${pedidos.map((p, i) => `<li><a href="#/p/${esc(p.id)}"><span class="pos ${i === 0 ? 'oro' : ''}">${i + 1}</span><span>${esc(p.nombre)}</span>${califMini(p.stats)}<span class="precio">${dinero(p.precio)}</span></a></li>`).join('')}</ol>
        <div class="mc-botones"><a class="boton oscuro" href="#/r/${esc(r.id)}">Ver restaurante</a>${botonGuardar('r:' + r.id)}<button class="redondo" data-accion="cerrar-carta" aria-label="Cerrar">${ico('cerrar')}</button></div>
      </div>`;
    } else {
      pie.innerHTML = `${nota}<span class="mapa-pista">${porRest.size ? `${plural(porRest.size, 'lugar', 'lugares')} <small>· toca uno para ver qué pedir</small>` : 'Ningún lugar con estos filtros'}</span>`;
    }
  }

  function hojaFiltros() {
    const t = S.tmpF = { c: S.buscar.c, m: S.buscar.m, filtros: S.buscar.filtros.slice(), q: S.buscar.q };
    const cuerpo = () => `
      <div class="grupo-f"><h3>Tipo de comida</h3><div class="chips">${S.cat.categorias.map(c => `<button class="chip ${t.c === c.id ? 'activo' : ''}" data-accion="tf" data-k="c" data-v="${c.id}">${c.emoji} ${esc(c.nombre)}</button>`).join('')}</div></div>
      <div class="grupo-f"><h3>Momento del día</h3><div class="chips">${D.MOMENTOS.map(m => `<button class="chip ${t.m === m.id ? 'activo' : ''}" data-accion="tf" data-k="m" data-v="${m.id}">${m.emoji} ${esc(m.nombre)}</button>`).join('')}</div></div>
      <div class="grupo-f"><h3>Preferencias</h3><div class="chips">${FILTROS.map(f => `<button class="chip ${t.filtros.includes(f[0]) ? 'activo' : ''}" data-accion="tf" data-k="f" data-v="${f[0]}">${f[1]}</button>`).join('')}</div></div>
      <div class="pie-f"><button class="boton suave" data-accion="tf-limpiar">Limpiar</button><button class="boton primario" data-accion="tf-aplicar">Ver ${plural(resultados(t).length, 'platillo')}</button></div>`;
    hoja(`<h2>Filtros</h2><div class="filtros-h" id="filtrosH">${cuerpo()}</div>`);
    hojaFiltros.pintar = () => { const el = $('#filtrosH'); if (el) el.innerHTML = cuerpo(); };
  }

  // ---- Restaurante ----
  function vRestaurante(id) {
    const r = S.rest[id];
    if (!r) return vNoEncontrado();
    const est = estado(r), k = dist(r), hoy = new Date().getDay();
    const SERV = { llevar: '🥡 Para llevar', domicilio: '🛵 A domicilio', terraza: '🌿 Terraza', mascotas: '🐶 Pet friendly', estacionamiento: '🅿️ Estacionamiento', tarjeta: '💳 Tarjeta', wifi: '📶 Wifi', vegetariano: '🥬 Vegetariano' };
    const pedido = r.platillos.slice().sort((a, b) => b.stats.total - a.stats.total)[0];
    const horario = [1, 2, 3, 4, 5, 6, 0].map(d => {
      const hs = r.horario.filter(h => h.d.includes(d));
      return `<li class="${d === hoy ? 'hoy' : ''}"><span>${DIAS[d][0].toUpperCase() + DIAS[d].slice(1)}</span><span>${hs.length ? hs.map(h => `${hora12(h.a)} – ${hora12(h.c)}`).join(', ') : 'Cerrado'}</span></li>`;
    }).join('');
    return {
      html: `<div class="pag detalle con-cta">
      ${encabezado({ titulo: esc(r.nombre), cls: 'flota', derecha: `<button class="redondo vidrio" data-accion="compartir" data-titulo="${esc(r.nombre)}" aria-label="Compartir">${ico('compartir')}</button>${botonGuardar('r:' + r.id, 'redondo vidrio')}` })}
      <div class="det-hero g-${r.color}"><span class="gran-emoji" aria-hidden="true">${r.emoji}</span></div>
      <div class="det-cuerpo">
        <h1>${esc(r.nombre)}</h1>
        <div class="det-meta">${r.fundador ? insFundador() : ''}<span class="ins">${esc(r.colonia)}</span><span class="ins">${signos(r.precio)}</span>${k != null ? `<span class="ins">${distTxt(k)}</span>` : ''}<span class="ins ${est.abierto ? 'verde' : ''}">${esc(est.txt)}</span></div>
        ${r.descripcion ? `<p class="det-desc">${esc(r.descripcion)}</p>` : ''}
        <div class="cal-caja"><span class="num-g">${r.stats.total ? uno(r.stats.prom) : '–'}</span><div class="cal-der">${platos(r.stats.prom)}<small>${plural(r.stats.total, 'reseña')} de sus platillos</small></div></div>
        <div class="acciones-r">
          <a class="accion-r" href="${rutaMapa(r)}" target="_blank" rel="noopener">${ico('ruta')}Cómo llegar</a>
          ${r.telefono ? `<a class="accion-r" href="tel:${esc(r.telefono)}">${ico('telefono')}Llamar</a>` : `<button class="accion-r" data-accion="compartir" data-titulo="${esc(r.nombre)}">${ico('compartir')}Compartir</button>`}
          <a class="accion-r" href="#/resenar?r=${esc(r.id)}">${ico('lapiz')}Reseñar</a>
        </div>
        <section class="sec">
          <div class="sec-t"><h2>Lo que hay que pedir</h2></div>
          <div class="lista">${r.platillos.map((p, i) => `<a class="fila con-pos" href="#/p/${esc(p.id)}"><span class="pos ${i === 0 ? 'oro' : ''}">${i + 1}</span>${tile(p)}<span class="fila-txt"><b>${esc(p.nombre)}</b><small><span>${precioTxt(p)}</span>${p === pedido ? '<em class="ins rojo">Lo más pedido</em>' : ''}</small></span><span class="fila-cal">${califMini(p.stats)}<small>${miles(p.stats.total)}</small></span></a>`).join('')}</div>
          <button class="enlace-s" style="margin:12px 6px 0" data-accion="sugerir" data-rest="${esc(r.nombre)}">¿Falta un platillo? Sugiérelo${ico('der')}</button>
        </section>
        <section class="sec">
          <div class="sec-t"><h2>Información</h2></div>
          <div class="opciones info-r" style="background:var(--sup);box-shadow:var(--sombra-s)">
            <details class="desp"><summary class="opcion">${ico('reloj')}<span>${esc(est.txt)}<small>Horario de la semana</small></span><span class="der">${ico('abajo', 'gira')}</span></summary><ul class="horario">${horario}</ul></details>
            <a class="opcion" href="${rutaMapa(r)}" target="_blank" rel="noopener">${ico('pin')}<span>${esc(r.direccion || r.colonia + ', ' + ciudad().nombre)}${api.modo === 'demo' ? '<small>Ubicación aproximada (demo)</small>' : ''}</span><span class="der">${ico('der')}</span></a>
            ${r.telefono ? `<a class="opcion" href="tel:${esc(r.telefono)}">${ico('telefono')}<span>${esc(r.telefono)}</span><span class="der">${ico('der')}</span></a>` : ''}
          </div>
          ${r.servicios.length ? `<div class="chips" style="margin-top:12px">${r.servicios.map(s => `<span class="chip chico suave">${SERV[s] || esc(s)}</span>`).join('')}</div>` : ''}
        </section>
        <div class="sec"><a class="nota toque" href="${FORM_RESTAURANTES}" target="_blank" rel="noopener"><span class="tile t-gris">🏪</span><span><b>¿Es tu restaurante?</b><small>Reclámalo o corrige sus datos</small></span>${ico('der')}</a></div>
      </div>
    </div>`,
      fijo: `<div class="cta-fija"><a class="boton primario" href="#/resenar?r=${esc(r.id)}">${ico('lapiz')} Reseñar un platillo de aquí</a></div>`
    };
  }

  // ---- 5. Platillo ----
  async function vPlatillo(id, params) {
    const p = S.porId[id];
    if (!p) return vNoEncontrado();
    const r = S.rest[p.restaurante], est = estado(r);
    let resenas = await api.resenas(id);
    const st = api.resumen(resenas);
    const orden = params.get('o') || 'utiles';
    if (orden === 'utiles') resenas.sort((a, b) => (b.acuerdo + b.encanta + (b.texto ? 5 : 0)) - (a.acuerdo + a.encanta + (a.texto ? 5 : 0)));
    if (orden === 'recientes') resenas.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
    if (orden === 'foto') resenas = resenas.filter(x => x.foto);
    const limite = Number(params.get('n')) || 12;
    const mia = resenas.find(x => x.mia) || null;
    const etiquetas = Object.entries(st.etiquetas).filter(([e]) => e !== 'Lo repetiría').sort((a, b) => b[1] - a[1]).slice(0, 4);
    const max = Math.max(1, ...st.dist);
    const conTexto = resenas.filter(x => x.texto || x.foto || x.mia);
    const cat = S.catPorId[p.categoria];
    return {
      html: `<div class="pag detalle con-cta">
      ${encabezado({ titulo: esc(p.nombre), cls: 'flota', derecha: `<button class="redondo vidrio" data-accion="compartir" data-titulo="${esc(p.nombre + ' en ' + r.nombre)}" aria-label="Compartir">${ico('compartir')}</button>${botonGuardar('p:' + p.id, 'redondo vidrio')}` })}
      <div class="det-hero g-${cat.color}"><span class="gran-emoji" aria-hidden="true">${p.emoji}</span></div>
      <div class="det-cuerpo">
        <h1>${esc(p.nombre)}</h1>
        <a class="det-lugar" href="#/r/${esc(r.id)}">${esc(r.nombre)}${ico('der')}</a>
        <div class="det-meta"><span class="ins">${precioTxt(p)}</span><span class="ins">${cat.emoji} ${esc(cat.nombre)}</span>${p.etiquetas.includes('vegetariano') ? '<span class="ins">🥬 Vegetariano</span>' : ''}${p.etiquetas.includes('picante') ? '<span class="ins">🌶️ Pica</span>' : ''}<span class="ins ${est.abierto ? 'verde' : ''}">${esc(est.txt)}</span></div>
        ${p.descripcion ? `<p class="det-desc">${esc(p.descripcion)}</p>` : ''}
        <div class="cal-caja">
          <span class="num-g">${st.total ? uno(st.prom) : '–'}</span>
          <div class="cal-der">${platos(st.prom)}<small>${plural(st.total, 'reseña')}</small></div>
          ${st.total ? `<div class="barras">${[5, 4, 3, 2, 1].map((n, i) => `<div class="barra-c"><span>${n}</span><i><b style="width:${Math.round(100 * st.dist[n - 1] / max)}%;--i:${i}"></b></i><small>${st.dist[n - 1]}</small></div>`).join('')}</div>` : ''}
        </div>
        ${st.total ? `<div class="chips dicen"><span class="chip chico verde">🔁 ${st.repetiria}% lo repetiría</span>${etiquetas.map(([e, n]) => `<span class="chip chico suave">${esc(e)} · ${Math.round(100 * n / st.total)}%</span>`).join('')}</div>` : ''}
        <section class="sec">
          <div class="sec-t"><h2>Reseñas</h2></div>
          ${seg([['utiles', 'Más útiles'], ['recientes', 'Recientes'], ['foto', 'Con foto']].map(([k, t]) => `<button data-accion="orden-p" data-o="${k}" aria-selected="${orden === k}">${t}</button>`))}
          <div class="resenas" style="margin-top:12px">
            ${conTexto.slice(0, limite).map(tarjetaResena).join('') || vacio(orden === 'foto' ? '📷' : '✍️', orden === 'foto' ? 'Aún no hay fotos' : 'Aún no hay reseñas escritas', orden === 'foto' ? 'Sé la primera persona en subir una foto de este platillo.' : 'Cuéntale a la gente qué tal está.')}
          </div>
          ${conTexto.length > limite ? `<button class="boton suave ancho" style="margin-top:12px" data-accion="mas-resenas" data-n="${limite + 20}">Ver más reseñas</button>` : ''}
          ${resenas.length > conTexto.length ? `<p class="sec-nota centro">Además, ${plural(resenas.length - conTexto.length, 'persona')} solo dejaron su calificación.</p>` : ''}
        </section>
      </div>
    </div>`,
      fijo: `<div class="cta-fija"><a class="boton primario" href="#/resenar/${esc(p.id)}">${ico(mia ? 'lapiz' : 'mas')} ${mia ? 'Actualizar mi reseña' : 'Reseñar este platillo'}</a></div>`
    };
  }

  const inicial = t => ([...String(t || '?').normalize('NFC').trim()][0] || '?').toLocaleUpperCase('es-MX');
  const COLORES_AV = ['crema', 'azul', 'rosa', 'verde', 'gris'];
  const TEXTOS_CAL = ['', 'Malo', 'Regular', 'Bueno', '¡Muy bueno!', '¡Increíble!'];
  function tarjetaResena(x) {
    const nivel = D.NIVELES[Math.min(5, x.nivel || 0)];
    const mr = x.misReacciones || {};
    const color = COLORES_AV[(x.autor || '').length % COLORES_AV.length];
    return `<article class="resena" data-id="${esc(x.id)}" ${x.mia ? 'data-mia="1"' : ''}>
      <div class="r-top">
        <span class="avatar t-${color}" aria-hidden="true">${esc(inicial(x.autor))}</span>
        <div class="r-quien"><b>${esc(x.autor)}${x.mia ? ' <span class="tenue">(tú)</span>' : ''}</b>
          <span class="r-ins"><span class="ins">Nv ${nivel.n} · ${esc(nivel.nombre)}</span>${x.fundador ? insFundador() : ''}</span></div>
        <span class="r-der"><button class="redondo chico" data-accion="menu-resena" aria-label="Más opciones">${ico('puntos')}</button></span>
      </div>
      <div class="r-cal">${platos(x.calificacion, 'chicos')}<small>${TEXTOS_CAL[x.calificacion]} · ${hace(x.fecha)}</small></div>
      ${x.texto ? `<p class="r-texto">${esc(x.texto)}</p>` : ''}
      ${x.foto ? `<img class="r-foto" src="${esc(x.foto)}" alt="Foto de la reseña de ${esc(x.autor)}" loading="lazy">` : ''}
      ${x.etiquetas.length ? `<div class="r-etq">${x.etiquetas.map(e => `<span>${esc(e)}</span>`).join('')}</div>` : ''}
      <div class="r-acciones">
        <button class="reac ${mr.acuerdo ? 'activo' : ''}" data-accion="reaccion" data-tipo="acuerdo" aria-pressed="${!!mr.acuerdo}" aria-label="De acuerdo">${ico('pulgar')}De acuerdo <span>${x.acuerdo}</span></button>
        <button class="reac ${mr.encanta ? 'activo' : ''}" data-accion="reaccion" data-tipo="encanta" aria-pressed="${!!mr.encanta}" aria-label="Me encantó tu opinión">${ico(mr.encanta ? 'corazon' : 'corazon-l')}Me encantó <span>${x.encanta}</span></button>
      </div>
      ${x.origen === 'formulario' ? '<p class="sec-nota">Reseña recibida por formulario</p>' : ''}
    </article>`;
  }

  // ---- 6. Reseñar paso a paso ----
  function encPaso(n, accionAtras = 'atras') {
    return `<header class="paso-enc">
      <button class="redondo" data-accion="${accionAtras}" aria-label="${n === 1 ? 'Cerrar' : 'Atrás'}">${ico(n === 1 && accionAtras === 'atras' ? 'cerrar' : 'atras')}</button>
      <div class="progreso" aria-hidden="true">${[1, 2, 3].map(i => `<i class="${i <= n ? 'lleno' : ''}"></i>`).join('')}</div>
      <span class="paso-n">${n} de 3</span>
    </header>`;
  }

  async function vResenar(id, params) {
    if (!id) return vElegirPlatillo(params);
    const p = S.porId[id];
    if (!p) return vNoEncontrado();
    if (!S.borrador || S.borrador.platillo !== id) {
      S.borrador = { platillo: id, calificacion: 0, etiquetas: [], texto: '', foto: null, paso: 2 };
      const mia = api.usuario() ? (await api.misResenas()).find(x => x.platillo === id) : null;
      if (mia) Object.assign(S.borrador, { calificacion: mia.calificacion, etiquetas: (mia.etiquetas || []).slice(), texto: mia.texto || '', foto: mia.foto || null, editando: true });
    }
    return S.borrador.paso === 3 ? pasoDetalles() : pasoCalificar();
  }

  function pasoCalificar(cls = '') {
    const B = S.borrador, p = S.porId[B.platillo], r = S.rest[p.restaurante];
    return `<div class="pag resenar">
      ${encPaso(2)}
      <div class="paso ${cls}">
        <div class="elegido">${tile(p)}<span><b>${esc(p.nombre)}</b><small>${esc(r.nombre)}</small></span><a class="enlace" href="#/resenar" data-accion="cambiar-platillo">Cambiar</a></div>
        <h1 class="paso-t">${B.editando ? '¿Cambió tu opinión?' : '¿Qué tal estuvo?'}</h1>
        <p class="paso-b">Toca de 1 a 5 platitos.</p>
        <div class="platos-g" role="radiogroup" aria-label="Calificación">
          ${[1, 2, 3, 4, 5].map(n => `<button role="radio" class="${n <= B.calificacion ? 'lleno' : ''}" aria-checked="${B.calificacion === n}" aria-label="${n}: ${TEXTOS_CAL[n]}" data-accion="calificar" data-n="${n}">${plato(n <= B.calificacion)}</button>`).join('')}
        </div>
        <p class="cal-txt ${B.calificacion ? '' : 'tenue'}" id="calTxt">${B.calificacion ? `<span>${TEXTOS_CAL[B.calificacion]}</span>` : '1 es malo, 5 es increíble'}</p>
      </div>
      <div class="paso-pie"><button class="boton primario ancho" data-accion="paso-3" ${B.calificacion ? '' : 'disabled'}>Siguiente${ico('flecha')}</button></div>
    </div>`;
  }

  function pasoDetalles(cls = '') {
    const B = S.borrador, p = S.porId[B.platillo];
    return `<div class="pag resenar">
      ${encPaso(3, 'paso-2')}
      <div class="paso ${cls}">
        <button class="elegido" data-accion="paso-2" style="width:100%;text-align:left">${tile(p)}<span><b>${esc(p.nombre)}</b><small>${platos(B.calificacion, 'chicos')} ${TEXTOS_CAL[B.calificacion]}</small></span><span class="enlace">Cambiar</span></button>
        <h1 class="paso-t">¿Algo más?</h1>
        <p class="paso-b">Todo es opcional, pero ayuda mucho a los demás.</p>
        <div class="chips">${D.ETIQUETAS_RESENA.map(e => `<button class="chip ${B.etiquetas.includes(e) ? 'activo' : ''}" data-accion="etiqueta" data-e="${esc(e)}" aria-pressed="${B.etiquetas.includes(e)}">${esc(e)}</button>`).join('')}</div>
        <div class="extras">
          <label class="foto-btn ${B.foto ? 'con' : ''}">${B.foto ? `<img src="${esc(B.foto)}" alt="Tu foto">` : `${ico('camara')}Foto`}<input type="file" id="foto" accept="image/*" hidden></label>
          <textarea id="frase" class="frase" maxlength="280" placeholder="Cuéntalo en una frase…" aria-label="Tu reseña en una frase">${esc(B.texto)}</textarea>
        </div>
        <p class="contador" id="contador">${B.texto.length}/280</p>
        <p class="reglas">Una reseña por platillo; si vuelves, la puedes actualizar. Reseña lo que comiste tú, sin insultos.</p>
      </div>
      <div class="paso-pie"><button class="boton primario ancho" data-accion="publicar">${B.editando ? 'Guardar cambios' : 'Publicar reseña'}</button></div>
    </div>`;
  }

  function vElegirPlatillo(params) {
    const rid = params.get('r');
    const q = params.get('q') || '';
    let lista = rid ? (S.rest[rid] || { platillos: [] }).platillos : S.cat.platillos;
    if (q) lista = lista.filter(p => norm(p.nombre + ' ' + S.rest[p.restaurante].nombre).includes(norm(q)));
    if (S.ubic && !rid && !q) lista = lista.slice().sort((a, b) => dist(S.rest[a.restaurante]) - dist(S.rest[b.restaurante]));
    else if (!rid) lista = rankeados(lista);
    return `<div class="pag resenar">
      ${encPaso(1)}
      <h1 class="paso-t">¿Qué comiste?</h1>
      <p class="paso-b">${rid ? 'En ' + esc(S.rest[rid] ? S.rest[rid].nombre : '') : S.ubic && !q ? 'Te mostramos primero lo que está cerca.' : 'Busca el platillo o el lugar.'}</p>
      <label class="buscador">${ico('lupa')}<input id="qPlatillo" type="search" placeholder="Platillo o restaurante" value="${esc(q)}" autocomplete="off" data-rest="${esc(rid || '')}"></label>
      <div id="listaPlatillos" style="margin-top:14px">${listaParaResenar(lista)}</div>
      <button class="enlace-s" style="margin:14px auto 0;display:flex" data-accion="sugerir">¿No está? Sugiere el platillo${ico('der')}</button>
    </div>`;
  }
  const listaParaResenar = lista => lista.length ? `<div class="lista">${lista.slice(0, 25).map(p => `<a class="fila" href="#/resenar/${esc(p.id)}">${tile(p)}<span class="fila-txt"><b>${esc(p.nombre)}</b><small><span>${esc(S.rest[p.restaurante].nombre)}${S.ubic ? ' · ' + distTxt(dist(S.rest[p.restaurante])) : ''}</span></small></span>${ico('der', 'tenue')}</a>`).join('')}</div>` : vacio('🔎', 'No lo encontramos', 'Puede que aún no esté en Antoki.');

  // ---- Emblemas ----
  function emblemas(mias, stats, u) {
    const de = cats => mias.filter(x => S.porId[x.platillo] && cats.includes(S.porId[x.platillo].categoria)).length;
    const hora = x => new Date(x.fecha).getHours();
    const colonias = new Set(mias.map(x => S.porId[x.platillo] && S.rest[S.porId[x.platillo].restaurante].colonia).filter(Boolean));
    return [
      ['🍽️', 'Primer bocado', 'Publica tu primera reseña', mias.length >= 1],
      ['🌮', 'Taquero', '3 reseñas de tacos', de(['tacos']) >= 3],
      ['🫔', 'Michoacano de corazón', '3 reseñas de comida michoacana o carnitas', de(['michoacana', 'carnitas']) >= 3],
      ['☕', 'Cafetero', '3 reseñas de café', de(['cafe']) >= 3],
      ['🍨', 'Dulcero', '3 reseñas de postres', de(['postres']) >= 3],
      ['🦐', 'Mar adentro', '2 reseñas de mariscos o sushi', de(['mariscos', 'sushi']) >= 2],
      ['🌙', 'Noctámbulo', '2 reseñas después de las 10 pm', mias.filter(x => hora(x) >= 22 || hora(x) < 5).length >= 2],
      ['🌅', 'Madrugador', '2 reseñas antes de las 10 am', mias.filter(x => hora(x) >= 5 && hora(x) < 10).length >= 2],
      ['📷', 'Buen ojo', '3 reseñas con foto', mias.filter(x => x.foto).length >= 3],
      ['🗺️', 'Explorador', 'Reseña en 5 colonias distintas', colonias.size >= 5],
      ['✍️', 'Pluma de oro', '10 reseñas', mias.length >= 10],
      ['👍', 'Muy útil', 'Recibe 25 “de acuerdo”', stats.acuerdo >= 25],
      ['⭐', 'Fundador', 'Unirte antes del lanzamiento', !!(u && u.fundador)]
    ];
  }
  const avance = (puntos, n) => { const sig = D.NIVELES[n.n + 1]; return sig ? Math.max(0, Math.min(1, (puntos - n.desde) / (sig.desde - n.desde))) : 1; };

  // ---- 7. Perfil ----
  async function vPerfil() {
    const u = api.usuario();
    if (!u) {
      return `<div class="pag perfil">
        <div class="top"><span></span><a class="redondo" href="#/ajustes" aria-label="Ajustes">${ico('engrane')}</a></div>
        <div class="unete"><span class="avatar grande">${plato()}</span><h1>Únete a Antoki</h1><p>Reseña tus platillos favoritos, sube de nivel, gana emblemas y guarda tus antojos en todos tus dispositivos.</p><button class="boton primario ancho" data-accion="entrar">Entrar o crear cuenta</button></div>
        <section class="sec"><div class="sec-t"><h2>Así subes de nivel</h2></div>
          <ol class="niveles">${D.NIVELES.map(n => `<li><span class="nv">${n.n}</span><b>${esc(n.nombre)}</b><small>${miles(n.desde)} pts</small></li>`).join('')}</ol>
          <p class="sec-nota">10 puntos por reseña y 1 por cada “de acuerdo” que recibes. No por dar buenas calificaciones.</p>
        </section>
      </div>`;
    }
    const [stats, mias] = await Promise.all([api.misStats(), api.misResenas()]);
    const n = stats.nivel, sig = D.NIVELES[n.n + 1];
    const faltan = sig ? sig.desde - stats.puntos : 0, pct = avance(stats.puntos, n);
    const emb = emblemas(mias, stats, u), ganados = emb.filter(e => e[3]).length;
    const C = 2 * Math.PI * 58;
    return `<div class="pag perfil">
      <div class="top"><span></span><a class="redondo" href="#/ajustes" aria-label="Ajustes">${ico('engrane')}</a></div>
      <div class="perfil-cab">
        <div class="aro-nivel">
          <svg class="aro" viewBox="0 0 126 126" aria-hidden="true"><defs><linearGradient id="gradNivel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc23d"/><stop offset="1" stop-color="#e0412a"/></linearGradient></defs><circle class="fondo-a" cx="63" cy="63" r="58"/><circle class="lleno-a" cx="63" cy="63" r="58" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-offset="${C * (1 - pct)}"/></svg>
          <span class="avatar grande">${esc(inicial(u.nombre))}</span>
          <span class="nv-badge">Nv ${n.n}</span>
        </div>
        <h1>${esc(u.nombre)}</h1>
        <p class="nivel-nom">${esc(n.nombre)}${u.fundador ? ' ' + insFundador() : ''}</p>
      </div>
      <div class="stats3"><div><b>${stats.resenas}</b><small>reseñas</small></div><div><b>${stats.acuerdo}</b><small>de acuerdo</small></div><div><b>${stats.encanta}</b><small>me encantó</small></div></div>
      <div class="camino">
        <div class="fila-n"><span>${sig ? `Camino a ${esc(sig.nombre)}` : '¡Nivel máximo!'}</span><small>${sig ? `faltan ${plural(faltan, 'punto')}` : ''}</small></div>
        <div class="barra-n"><b data-de="${Math.round(pct * 100)}%"></b></div>
        <p>Subes con reseñas y con los “de acuerdo” que recibes, no por dar buenas calificaciones.</p>
      </div>
      <section class="sec"><div class="sec-t"><h2>Emblemas</h2><span class="enlace-s">${ganados} de ${emb.length}</span></div>
        <div class="rejilla-emb">${emb.map(([e, t, d, ok]) => `<button class="emb ${ok ? '' : 'bloq'}" data-accion="emblema" data-e="${e}" data-t="${esc(t)}" data-d="${esc(d)}" data-ok="${ok}"><span aria-hidden="true">${e}</span>${esc(t)}</button>`).join('')}</div>
      </section>
      <section class="sec"><div class="sec-t"><h2>Mis reseñas</h2></div>
        ${mias.length ? `<div class="lista">${mias.map(x => { const p = S.porId[x.platillo]; return p ? `<a class="fila" href="#/p/${esc(p.id)}">${tile(p)}<span class="fila-txt"><b>${esc(p.nombre)}</b><small><span>${esc(S.rest[p.restaurante].nombre)} · ${hace(x.fecha)}</span></small></span>${platos(x.calificacion, 'chicos')}</a>` : ''; }).join('')}</div>` : vacio('✍️', 'Aún no reseñas', 'Tu primera reseña te da el emblema Primer bocado.', '<a class="boton primario" href="#/resenar">Reseñar algo</a>')}
      </section>
    </div>`;
  }

  // ---- Guardados ----
  function vGuardados(params) {
    const t = params.get('t') || 'p';
    const claves = [...S.guardados];
    const ps = claves.filter(c => c.startsWith('p:')).map(c => S.porId[c.slice(2)]).filter(Boolean);
    const rs = claves.filter(c => c.startsWith('r:')).map(c => S.rest[c.slice(2)]).filter(Boolean);
    const cartaP = p => { const r = S.rest[p.restaurante]; return `<div class="g-carta" data-clave="p:${esc(p.id)}"><a href="#/p/${esc(p.id)}"><span class="tp-foto g-${colorDe(p.categoria)}" aria-hidden="true">${p.emoji}</span><span class="tp-txt"><b>${esc(p.nombre)}</b><small>${esc(r.nombre)}</small>${califMini(p.stats)}</span></a><span style="display:block;padding:0 12px 12px"><a class="g-resena" href="#/resenar/${esc(p.id)}">${ico('lapiz')}¿Ya fuiste? Reseña</a></span>${botonGuardar('p:' + p.id, 'redondo vidrio')}</div>`; };
    const cartaR = r => { const est = estado(r); return `<div class="g-carta" data-clave="r:${esc(r.id)}"><a href="#/r/${esc(r.id)}"><span class="tp-foto g-${r.color}" aria-hidden="true">${r.emoji}</span><span class="tp-txt"><b>${esc(r.nombre)}</b><small>${esc(est.abierto ? 'Abierto' : est.txt)} · ${esc(r.colonia)}</small>${califMini(r.stats)}</span></a>${botonGuardar('r:' + r.id, 'redondo vidrio')}</div>`; };
    const cuerpo = t === 'p'
      ? (ps.length ? `<div class="rejilla-g">${ps.map(cartaP).join('')}</div>` : vacio('😋', 'Aún no guardas antojos', 'Toca el ícono de guardar en un platillo, o desliza a la derecha en Elige por mí.', '<a class="boton primario" href="#/elige">Elige por mí</a>'))
      : (rs.length ? `<div class="rejilla-g">${rs.map(cartaR).join('')}</div>` : vacio('📍', 'Sin lugares guardados', 'Guarda restaurantes para ir después.', '<a class="boton primario" href="#/buscar">Ver el mapa</a>'));
    return `<div class="pag guardados">
      <div class="cabeza-pag"><h1 class="titulo">Guardados</h1></div>
      ${seg([`<button data-accion="tab-g" data-t="p" aria-selected="${t === 'p'}">Platillos · ${ps.length}</button>`, `<button data-accion="tab-g" data-t="r" aria-selected="${t === 'r'}">Lugares · ${rs.length}</button>`])}
      <div style="margin-top:16px">${cuerpo}</div>
      ${!api.usuario() && (ps.length || rs.length) ? `<p class="sec-nota centro" style="margin-top:18px">Se guardan en este dispositivo. <button class="enlace" data-accion="entrar">Entra</button> para no perderlos.</p>` : ''}
    </div>`;
  }

  // ---- Ajustes ----
  function vAjustes() {
    const tema = api.LS.leer('tema', 'auto'), u = api.usuario();
    const abrir = api.LS.leer('abrirAntojo', true);
    return `<div class="pag ajustes">
      ${encabezado({ titulo: 'Ajustes', cls: 'auto-t' })}
      <div class="cabeza-pag"><h1 class="titulo">Ajustes</h1></div>
      <section class="grupo"><h3>Apariencia</h3>
        ${seg([['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].map(([k, t]) => `<button role="radio" aria-checked="${tema === k}" data-accion="poner-tema" data-t="${k}">${t}</button>`))}
        <p class="sec-nota">Automático sigue el modo de tu celular.</p>
      </section>
      <section class="grupo"><h3>Al abrir la app</h3>
        <div class="opciones"><label class="interruptor"><span>Preguntarme qué se me antoja</span><input type="checkbox" id="abrirAntojo" ${abrir ? 'checked' : ''}><i></i></label></div>
      </section>
      <section class="grupo"><h3>Cuenta</h3><div class="opciones">
        ${u ? `<button class="opcion" data-accion="renombrar">${ico('persona')}<span>Tu nombre</span><span class="der">${esc(u.nombre)}${ico('der')}</span></button><button class="opcion" data-accion="salir">${ico('atras')}<span>Cerrar sesión</span></button>` : `<button class="opcion" data-accion="entrar">${ico('persona')}<span>Entrar o crear cuenta</span><span class="der">${ico('der')}</span></button>`}
        <button class="opcion" data-accion="ciudad">${ico('pin')}<span>Ciudad</span><span class="der">${esc(ciudad().nombre)}${ico('der')}</span></button>
        <button class="opcion" data-accion="${S.ubic ? 'olvidar-ubicacion' : 'ubicacion'}">${ico('mapa')}<span>Ubicación</span><span class="der">${S.ubic ? 'Activada' : 'Desactivada'}${ico('der')}</span></button>
        <button class="opcion" data-accion="editar-gustos">${ico('corazon-l')}<span>Mis gustos</span><span class="der">${categoriasFavoritas().length || 'Ninguno'}${ico('der')}</span></button>
      </div></section>
      <section class="grupo"><h3>App</h3><div class="opciones">
        <button class="opcion" data-accion="instalar">${ico('celular')}<span>Instalar en este celular</span><span class="der">${ico('der')}</span></button>
        <button class="opcion" data-accion="ver-bienvenida">${ico('chispa')}<span>Ver la bienvenida otra vez</span><span class="der">${ico('der')}</span></button>
        <a class="opcion" href="${FORM_RESTAURANTES}" target="_blank" rel="noopener">${ico('tienda')}<span>Registrar un restaurante</span><span class="der">${ico('der')}</span></a>
        <a class="opcion" href="../aviso-de-privacidad.html">${ico('escudo')}<span>Aviso de privacidad</span><span class="der">${ico('der')}</span></a>
        ${api.modo === 'demo' ? `<button class="opcion peligro" data-accion="borrar-demo">${ico('basura')}<span>Borrar mis datos de la demo</span></button>` : ''}
      </div></section>
      <p class="pie-app">Antoki ${VERSION} · ${api.modo === 'demo' ? 'Modo demo: datos ficticios guardados en este dispositivo' : 'Conectado a la base de datos'}</p>
    </div>`;
  }

  const vNoEncontrado = () => `<div class="pag">${encabezado()}${vacio('🫥', 'No encontramos esto', 'Puede que se haya movido o ya no exista.', '<a class="boton primario" href="#/">Ir al inicio</a>')}</div>`;

  // ======================================================================
  // HOJAS (ventanas que suben desde abajo; se cierran tocando afuera, con la X o arrastrando hacia abajo)
  // ======================================================================
  let alCerrarHoja = null, fichaHoja = 0;
  function hoja(html, { alCerrar } = {}) {
    const h = $('#hoja'), v = $('#velo'), abierta = !h.hidden && h.classList.contains('ver');
    fichaHoja++;
    h.innerHTML = `<div class="hoja-asa" data-arrastre="1"><i></i></div><button class="hoja-x" data-accion="cerrar-hoja" aria-label="Cerrar">${ico('cerrar')}</button><div class="hoja-c">${html}</div>`;
    h.style.transform = '';
    if (!abierta) {
      h.hidden = false; v.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => { h.classList.add('ver'); v.classList.add('ver'); }));
    } else { const c = h.querySelector('.hoja-c'); c.style.animation = 'aparecer .3s ease both'; }
    alCerrarHoja = alCerrar || null;
    const f = h.querySelector('.hoja-c input:not([type=hidden]), .hoja-c textarea');
    if (f) setTimeout(() => f.focus({ preventScroll: true }), 420);
    vibrar(6);
  }
  function cerrarHoja() {
    const h = $('#hoja'), v = $('#velo'); if (h.hidden) return;
    const yo = ++fichaHoja;
    h.style.transform = ''; h.classList.remove('ver', 'arrastra'); v.classList.remove('ver');
    setTimeout(() => { if (yo !== fichaHoja) return; h.hidden = true; v.hidden = true; h.innerHTML = ''; }, 420);
    const f = alCerrarHoja; alCerrarHoja = null; f && f();
  }
  // Arrastrar la hoja hacia abajo para cerrarla
  (function () {
    const h = $('#hoja'); let y0 = 0, dy = 0, t0 = 0, activo = false;
    h.addEventListener('pointerdown', e => {
      const c = h.querySelector('.hoja-c');
      const zona = e.target.closest('[data-arrastre]') || (e.target.closest('.hoja-c > h2') && c && c.scrollTop <= 0);
      if (!zona) return;
      activo = true; y0 = e.clientY; dy = 0; t0 = Date.now(); h.classList.add('arrastra'); h.setPointerCapture(e.pointerId);
    });
    h.addEventListener('pointermove', e => { if (!activo) return; dy = Math.max(0, e.clientY - y0); h.style.transform = `translateY(${dy}px)`; });
    const fin = () => {
      if (!activo) return; activo = false; h.classList.remove('arrastra');
      const v = dy / Math.max(1, Date.now() - t0);
      if (dy > 110 || (v > 0.5 && dy > 30)) cerrarHoja(); else h.style.transform = '';
    };
    h.addEventListener('pointerup', fin); h.addEventListener('pointercancel', fin);
  })();

  function hojaEntrar(despues) {
    const demo = api.modo === 'demo';
    hoja(`<h2>Entra a Antoki</h2>
      ${demo ? `<p class="bajada">En la demo solo te pedimos un nombre. Así aparecerá en tus reseñas.</p>
        <form id="fEntrar" class="form"><label>Tu nombre<input name="nombre" required maxlength="40" placeholder="Ej. Gael P." autocomplete="nickname"></label>
        <button class="boton primario ancho">Continuar</button></form>`
      : `<p class="bajada">Te mandamos un enlace y un código a tu correo. Sin contraseñas.</p>
        <form id="fEntrar" class="form"><label>Tu correo<input name="correo" type="email" required placeholder="tu@correo.com" autocomplete="email"></label>
        <button class="boton primario ancho">Enviarme el enlace</button></form>`}
      <p class="legal">Al continuar aceptas el <a href="../aviso-de-privacidad.html">aviso de privacidad</a>. Tu correo nunca se muestra en público.</p>`);
    $('#fEntrar').addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(e.target), btn = e.target.querySelector('button');
      btn.disabled = true;
      try {
        if (demo) {
          await api.entrar({ nombre: fd.get('nombre') });
          S.usuario = api.usuario(); cerrarHoja(); toast(`¡Hola, ${S.usuario.nombre}!`, '👋'); despues ? despues() : render();
        } else {
          const correo = fd.get('correo');
          await api.entrar({ correo });
          hojaCodigo(correo, despues);
        }
      } catch (err) { btn.disabled = false; toast('No se pudo: ' + err.message, '⚠️'); }
    });
  }
  function hojaCodigo(correo, despues) {
    hoja(`<h2>Revisa tu correo</h2><p class="bajada">Enviamos un enlace a <b>${esc(correo)}</b>. Ábrelo en este dispositivo o escribe aquí el código de 6 dígitos.</p>
      <form id="fCodigo" class="form"><label>Código<input name="codigo" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autocomplete="one-time-code" placeholder="123456" style="letter-spacing:.3em;font-weight:700;text-align:center;font-size:22px"></label><button class="boton primario ancho">Entrar</button></form>`);
    $('#fCodigo').addEventListener('submit', async e => {
      e.preventDefault();
      const btn = e.target.querySelector('button'); btn.disabled = true;
      try {
        await api.entrar({ correo, codigo: new FormData(e.target).get('codigo') });
        S.usuario = api.usuario(); cerrarHoja();
        if (!S.usuario.nombre || S.usuario.nombre === 'Sin nombre') hojaNombre(despues); else { toast('¡Listo!', '👋'); despues ? despues() : render(); }
      } catch (err) { btn.disabled = false; toast('Código incorrecto o vencido', '⚠️'); }
    });
  }
  function hojaNombre(despues) {
    hoja(`<h2>¿Cómo te llamamos?</h2><p class="bajada">Así aparecerás en tus reseñas. Puedes usar tu nombre y la inicial de tu apellido.</p>
      <form id="fNombre" class="form"><label>Nombre<input name="nombre" required maxlength="40" value="${esc(api.usuario() && api.usuario().nombre !== 'Sin nombre' ? api.usuario().nombre : '')}"></label><button class="boton primario ancho">Guardar</button></form>`);
    $('#fNombre').addEventListener('submit', async e => {
      e.preventDefault();
      await api.renombrar(new FormData(e.target).get('nombre'));
      S.usuario = api.usuario(); cerrarHoja(); toast('Nombre guardado'); despues ? despues() : render();
    });
  }
  function hojaCiudad() {
    hoja(`<h2>Elige tu ciudad</h2><p class="bajada">Empezamos en Morelia. Pronto, más ciudades de México.</p>
      <div class="opciones sin-ico">${S.cat.ciudades.map(c => `<button class="opcion" data-accion="${c.activa ? 'cerrar-hoja' : 'avisame'}" data-c="${esc(c.nombre)}"><span><b>${esc(c.nombre)}</b><small>${esc(c.estado || '')}</small></span><span class="der">${c.activa ? ico('palomita', 'rojo') : '<span class="ins">Próximamente</span>'}</span></button>`).join('')}</div>`);
  }
  function hojaSugerir(rest) {
    hoja(`<h2>Sugiere un platillo o lugar</h2><p class="bajada">Lo revisamos y lo agregamos para que lo puedas reseñar.</p>
      <form id="fSug" class="form">
        <label>Platillo<input name="platillo" required maxlength="80" placeholder="Ej. Tacos de birria"></label>
        <label>Restaurante<input name="restaurante" required maxlength="80" value="${esc(rest || '')}" placeholder="Nombre del lugar"></label>
        <label>Dónde está (opcional)<input name="nota" maxlength="200" placeholder="Colonia, calle…"></label>
        <button class="boton primario ancho">Enviar sugerencia</button>
      </form>`);
    $('#fSug').addEventListener('submit', async e => {
      e.preventDefault(); const fd = new FormData(e.target);
      try { await api.sugerir({ platillo: fd.get('platillo'), restaurante: fd.get('restaurante'), nota: fd.get('nota') }); cerrarHoja(); toast('¡Gracias! Lo revisaremos pronto', '🙌'); }
      catch (err) { toast('No se pudo enviar: ' + err.message, '⚠️'); }
    });
  }
  function hojaMenuResena(id) {
    const tarjeta = $(`.resena[data-id="${CSS.escape(id)}"]`);
    if (tarjeta && tarjeta.dataset.mia) {
      const pid = (ruta().partes[1]) || '';
      hoja(`<h2>Tu reseña</h2><div class="opciones" style="margin-top:12px"><a class="opcion" href="#/resenar/${esc(pid)}">${ico('lapiz')}<span>Editar reseña</span><span class="der">${ico('der')}</span></a><button class="opcion peligro" data-accion="borrar-resena" data-id="${esc(id)}">${ico('basura')}<span>Borrar reseña</span></button></div>`);
      return;
    }
    hoja(`<h2>Reportar reseña</h2><p class="bajada">¿Qué tiene de malo? Con varios reportes, la reseña se oculta mientras la revisamos.</p>
      <div class="opciones sin-ico">${['Es falsa o spam', 'Es ofensiva', 'No habla de este platillo', 'Tiene datos personales', 'Otra cosa'].map(m => `<button class="opcion" data-accion="reportar" data-id="${esc(id)}" data-m="${esc(m)}"><span>${esc(m)}</span><span class="der">${ico('der')}</span></button>`).join('')}</div>`);
  }
  function hojaComoOrdenamos() {
    hoja(`<h2>¿Cómo ordenamos?</h2>
      <p class="bajada">No basta con tener 5.0. Contamos la calificación <b>y</b> cuántas reseñas tiene.</p>
      <div class="ejemplo"><div class="gana"><b>${plato()}4.8</b>500 reseñas</div><span>›</span><div><b>${plato()}5.0</b>3 reseñas</div></div>
      <p class="sec-nota">Un platillo con pocas reseñas empieza cerca del promedio y va subiendo (o bajando) mientras más gente lo califica. Así nadie llega al primer lugar con tres reseñas de sus amigos.</p>
      <button class="boton oscuro ancho" data-accion="cerrar-hoja">Entendido</button>`);
  }
  function hojaInstalar() {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (S.instalar) { S.instalar.prompt(); S.instalar.userChoice.finally(() => { S.instalar = null; render(); }); return; }
    hoja(`<h2>Instala Antoki</h2><p class="bajada">Queda como app en tu pantalla de inicio.</p>${ios
      ? '<ol class="pasos-txt"><li>Toca el botón <b>Compartir</b> de Safari (el cuadro con la flecha).</li><li>Elige <b>Agregar a pantalla de inicio</b>.</li><li>Toca <b>Agregar</b>. Listo.</li></ol>'
      : '<ol class="pasos-txt"><li>Abre el menú del navegador (⋮).</li><li>Elige <b>Instalar app</b> o <b>Agregar a pantalla de inicio</b>.</li><li>En computadora, busca el ícono de instalar en la barra de direcciones.</li></ol>'}
      <button class="boton oscuro ancho" data-accion="cerrar-hoja">Entendido</button>`);
  }
  function hojaGustos() {
    const g = gustos();
    hoja(`<h2>Mis gustos</h2><p class="bajada">Toca lo que te gusta. También aprendemos de lo que eliges al deslizar.</p><div class="chips">${S.cat.categorias.map(c => `<button class="chip ${(g[c.id] || 0) > 0 ? 'activo' : ''}" data-accion="gusto" data-c="${c.id}">${c.emoji} ${esc(c.nombre)}</button>`).join('')}</div><button class="boton oscuro ancho" data-accion="cerrar-hoja">Listo</button>`, { alCerrar: () => render() });
  }

  // ---- Celebración después de publicar ----
  function confeti(n = 34) {
    const colores = ['#ffc23d', '#e0412a', '#ff8a4c', '#3ddc84', '#7aa8ff', '#ff7ab6'];
    let s = '';
    for (let i = 0; i < n; i++) {
      const x = Math.random() * 100, dx = (Math.random() - .5) * 160, r = (Math.random() - .5) * 900;
      s += `<i style="--x:${x}%;--dx:${dx}px;--r:${r}deg;--c:${colores[i % colores.length]};--d:${(Math.random() * .5).toFixed(2)}s;--t:${(1.8 + Math.random() * 1.4).toFixed(2)}s"></i>`;
    }
    return `<div class="confeti" aria-hidden="true">${s}</div>`;
  }
  async function celebrar(p, editada, antes, statsAntes) {
    const [stats, mias] = await Promise.all([api.misStats(), api.misResenas()]);
    const u = api.usuario();
    const nuevos = emblemas(mias, stats, u).filter(e => e[3] && !antes.includes(e[1]));
    const subio = stats.nivel.n > statsAntes.nivel.n, sig = D.NIVELES[stats.nivel.n + 1];
    const deAntes = subio ? 0 : avance(statsAntes.puntos, statsAntes.nivel), ahora = avance(stats.puntos, stats.nivel);
    vibrar([12, 60, 18]);
    pintar(`<div class="pag celebra">
      ${confeti()}
      <span class="cel-plato">${plato()}</span>
      <h1>${editada ? '¡Reseña actualizada!' : '¡Gracias por tu reseña!'}</h1>
      <p>Ayudas a que más gente sepa qué pedir en ${esc(S.rest[p.restaurante].nombre)}.</p>
      ${!editada ? `<p class="puntos-g">+<span id="cuenta">0</span><small>puntos</small></p>` : ''}
      <div class="nivel-cel"><div class="fila-n"><span>${subio ? '🎊 ¡Subiste a ' : ''}Nv ${stats.nivel.n} · ${esc(stats.nivel.nombre)}${subio ? '!' : ''}</span><small>${sig ? `${miles(stats.puntos)}/${miles(sig.desde)}` : 'Máximo'}</small></div><div class="barra-n"><b id="barraCel" style="--de:${Math.round(deAntes * 100)}%" data-a="${Math.round(ahora * 100)}%"></b></div></div>
      ${nuevos.map((e, i) => `<p class="logro" style="--i:${i}">${e[0]} Nuevo emblema: <b>${esc(e[1])}</b></p>`).join('')}
      <div class="cel-botones">
        <a class="boton primario ancho" href="#/resenar">Reseñar otro platillo</a>
        <a class="boton suave ancho" href="#/p/${esc(p.id)}">Ver el platillo</a>
        <a class="enlace-s" style="justify-content:center;margin-top:4px" href="#/perfil">Ver mi perfil${ico('der')}</a>
      </div>
    </div>`, 'adelante', () => {
      setTimeout(() => { const b = $('#barraCel'); if (b) b.style.width = b.dataset.a; }, 900);
      const c = $('#cuenta');
      if (c) setTimeout(() => { let k = 0; const t = setInterval(() => { k++; c.textContent = k; if (k >= 10) clearInterval(t); }, 55); }, 450);
    });
  }

  // ======================================================================
  // ACCIONES (un solo escuchador para toda la app)
  // ======================================================================
  function moverSeg(btn) {
    const s = btn.closest('.seg'); if (!s) return;
    $$('button, a', s).forEach(b => ['aria-pressed', 'aria-selected', 'aria-checked'].forEach(a => b.hasAttribute(a) && b.setAttribute(a, b === btn)));
    ajustarSegs();
  }
  function ajustarSegs(sinAnim) {
    $$('.seg').forEach(s => {
      const luz = s.querySelector('.seg-luz'), act = s.querySelector('[aria-pressed="true"],[aria-selected="true"],[aria-checked="true"]');
      if (!luz || !act) return;
      if (sinAnim) luz.style.transition = 'none';
      luz.style.width = act.offsetWidth + 'px'; luz.style.transform = `translateX(${act.offsetLeft - 4}px)`;
      if (sinAnim) requestAnimationFrame(() => { luz.style.transition = ''; });
    });
  }
  const silenciar = vt => { vt.ready.catch(() => {}); vt.finished.catch(() => {}); return vt; };
  const luego = (fn, ms = 200) => setTimeout(fn, reducido ? 0 : ms);

  async function accion(el) {
    const a = el.dataset.accion, b = S.buscar;
    switch (a) {
      case 'atras': if (S.pila.length > 1) history.back(); else location.hash = '#/'; break;
      case 'cerrar-hoja': cerrarHoja(); break;
      case 'recargar': location.reload(); break;
      case 'tema': ponerTema(oscuro() ? 'claro' : 'oscuro'); el.innerHTML = ico(oscuro() ? 'sol' : 'luna'); el.querySelector('svg').classList.add('pop'); if (mapa) { mapa.remove(); mapa = null; } break;
      case 'poner-tema': moverSeg(el); luego(() => { ponerTema(el.dataset.t); render(); }); break;
      case 'ciudad': hojaCiudad(); break;
      case 'avisame': toast(`Te avisaremos cuando lleguemos a ${el.dataset.c}`, '🔔'); break;
      case 'como-ordenamos': hojaComoOrdenamos(); break;
      case 'instalar': hojaInstalar(); break;
      case 'ubicacion': if (await pedirUbicacion()) { toast('Listo, ya vemos lo que está cerca', '📍'); if (mapa) { mapa.remove(); mapa = null; } S.mazo = null; render(); } break;
      case 'olvidar-ubicacion': S.ubic = null; localStorage.removeItem('antoki.ubicacion'); toast('Olvidamos tu ubicación', '📍'); render(); break;
      case 'entrar': hojaEntrar(); break;
      case 'renombrar': hojaNombre(); break;
      case 'salir': await api.salir(); S.usuario = null; S.guardados = await api.guardados(); toast('Cerraste sesión', '👋'); render(); break;
      case 'borrar-demo': await api.borrarTodo(); localStorage.removeItem('antoki.gustos'); toast('Borramos tus datos de la demo', '🧹'); await cargar(); S.usuario = null; location.hash = '#/'; render(); break;
      case 'ver-bienvenida': location.hash = '#/bienvenida'; break;
      case 'fin-bienvenida': finBienvenida(); break;
      case 'bv-siguiente': {
        const c = $('#bvPasos'), i = Math.round(c.scrollLeft / c.clientWidth);
        if (i >= 2) finBienvenida(); else c.scrollTo({ left: (i + 1) * c.clientWidth, behavior: reducido ? 'auto' : 'smooth' });
        break;
      }
      case 'guardar': {
        const c = el.dataset.clave, on = !S.guardados.has(c);
        on ? S.guardados.add(c) : S.guardados.delete(c);
        api.guardar(c, on).catch(() => toast('No se pudo guardar', '⚠️'));
        vibrar(on ? 12 : 6);
        toast(on ? 'Guardado' : 'Quitado de guardados', on ? '🔖' : '↩︎');
        const carta = el.closest('.g-carta');
        if (carta && !on) { carta.classList.add('sale'); luego(() => render(), 340); break; }
        if (el.closest('#mapaPie')) { pintarResultados(); break; }
        el.classList.toggle('activo', on); el.setAttribute('aria-pressed', on); el.setAttribute('aria-label', on ? 'Quitar de guardados' : 'Guardar'); el.innerHTML = ico(on ? 'guardado' : 'guardar');
        break;
      }
      case 'compartir': {
        const datos = { title: el.dataset.titulo + ' · Antoki', text: `Mira ${el.dataset.titulo} en Antoki`, url: location.href };
        if (navigator.share) navigator.share(datos).catch(() => {});
        else { navigator.clipboard && navigator.clipboard.writeText(location.href).catch(() => {}); toast('Enlace copiado', '🔗'); }
        break;
      }
      // Buscar
      case 'modo': if (b.modo === el.dataset.modo) break; moverSeg(el); luego(() => { b.modo = el.dataset.modo; api.LS.guardar('buscar.modo', b.modo); restSel = null; render(); }); break;
      case 'filtro': {
        const f = el.dataset.f;
        if (f === 'cerca' && !S.ubic && !(await pedirUbicacion())) break;
        b.filtros = b.filtros.includes(f) ? b.filtros.filter(x => x !== f) : b.filtros.concat(f);
        vibrar(); restSel = null; refrescarControles(); pintarResultados.ajustar = true; pintarResultados(); break;
      }
      case 'quitar-f': {
        const f = el.dataset.f;
        if (f === 'c') b.c = ''; else if (f === 'm') b.m = ''; else b.filtros = b.filtros.filter(x => x !== f);
        restSel = null; refrescarControles(); pintarResultados.ajustar = true; pintarResultados(); break;
      }
      case 'limpiar-q': { b.q = ''; const q = $('#q'); if (q) { q.value = ''; q.focus(); } el.classList.add('oculto'); pintarResultados.ajustar = true; pintarResultados(); break; }
      case 'buscar-txt': { b.q = el.dataset.q; const q = $('#q'); if (q) q.value = b.q; $('.limpiar') && $('.limpiar').classList.remove('oculto'); pintarResultados(); break; }
      case 'poner-cat': b.c = el.dataset.c; if ($('#hoja').hidden === false) cerrarHoja(); restSel = null; refrescarControles(); pintarResultados.ajustar = true; pintarResultados(); break;
      case 'elegir-cat': hoja(`<h2>¿Qué se te antoja?</h2><div class="rejilla-cats en-hoja" style="margin-top:14px">${S.cat.categorias.map(c => `<button class="cat-g" data-accion="poner-cat" data-c="${c.id}"><span aria-hidden="true">${c.emoji}</span>${esc(c.nombre)}</button>`).join('')}</div>`); break;
      case 'filtros': hojaFiltros(); break;
      case 'tf': {
        const t = S.tmpF, k = el.dataset.k, v = el.dataset.v;
        if (k === 'f') t.filtros = t.filtros.includes(v) ? t.filtros.filter(x => x !== v) : t.filtros.concat(v);
        else t[k] = t[k] === v ? '' : v;
        vibrar(); hojaFiltros.pintar(); break;
      }
      case 'tf-limpiar': Object.assign(S.tmpF, { c: '', m: '', filtros: [] }); hojaFiltros.pintar(); break;
      case 'tf-aplicar': {
        const t = S.tmpF;
        if (t.filtros.includes('cerca') && !S.ubic && !(await pedirUbicacion())) t.filtros = t.filtros.filter(x => x !== 'cerca');
        Object.assign(b, { c: t.c, m: t.m, filtros: t.filtros }); cerrarHoja(); restSel = null; refrescarControles(); pintarResultados.ajustar = true; pintarResultados(); break;
      }
      case 'cerrar-carta': restSel = null; pintarResultados(); break;
      case 'sugerir': hojaSugerir(el.dataset.rest); break;
      // Platillo
      case 'orden-p': { moverSeg(el); const id = ruta().partes[1]; luego(() => { history.replaceState(null, '', `#/p/${id}?o=${el.dataset.o}`); S.hashActual = location.hash; render(); }); break; }
      case 'mas-resenas': { const { partes, params } = ruta(); params.set('n', el.dataset.n); history.replaceState(null, '', `#/p/${partes[1]}?${params}`); S.hashActual = location.hash; render(); break; }
      case 'reaccion': {
        if (!api.usuario()) { hojaEntrar(); break; }
        const card = el.closest('.resena'), id = card.dataset.id, tipo = el.dataset.tipo, on = !el.classList.contains('activo');
        if (card.dataset.mia) { toast('No puedes reaccionar a tu propia reseña', '🙃'); break; }
        el.classList.toggle('activo', on); el.setAttribute('aria-pressed', on);
        const n = el.querySelector('span'); n.textContent = Number(n.textContent) + (on ? 1 : -1);
        if (tipo === 'encanta') el.querySelector('svg').outerHTML = ico(on ? 'corazon' : 'corazon-l');
        vibrar(on ? 10 : 5);
        api.reaccionar(id, tipo, on).catch(err => toast('No se pudo: ' + err.message, '⚠️'));
        break;
      }
      case 'menu-resena': hojaMenuResena(el.closest('.resena').dataset.id); break;
      case 'reportar': {
        if (!api.usuario()) { cerrarHoja(); setTimeout(hojaEntrar, 300); break; }
        await api.reportar(el.dataset.id, el.dataset.m).then(() => { cerrarHoja(); toast('Gracias. La revisaremos', '🛡️'); const c = $(`.resena[data-id="${CSS.escape(el.dataset.id)}"]`); c && c.remove(); }).catch(err => toast('No se pudo: ' + err.message, '⚠️'));
        break;
      }
      case 'borrar-resena': await api.borrarResena(el.dataset.id); cerrarHoja(); toast('Reseña borrada', '🗑️'); S.borrador = null; await cargar(); render(); break;
      case 'emblema': hoja(`<div class="emb-grande ${el.dataset.ok === 'true' ? '' : 'bloq'}">${el.dataset.e}</div><h2 class="centro" style="padding:0">${esc(el.dataset.t)}</h2><p class="centro bajada" style="margin-top:6px">${el.dataset.ok === 'true' ? '¡Ya lo tienes! ' : 'Para ganarlo: '}${esc(el.dataset.d)}</p><button class="boton oscuro ancho" data-accion="cerrar-hoja">Cerrar</button>`); break;
      // Reseñar
      case 'cambiar-platillo': S.borrador = null; location.hash = '#/resenar'; break;
      case 'calificar': {
        const n = Number(el.dataset.n), B = S.borrador, primera = !B.calificacion;
        B.calificacion = n;
        $$('.platos-g button').forEach((x, i) => { x.innerHTML = plato(i < n); x.classList.toggle('lleno', i < n); x.setAttribute('aria-checked', i + 1 === n); x.classList.remove('salta'); if (i < n) { void x.offsetWidth; x.style.animationDelay = `${i * 40}ms`; x.classList.add('salta'); } });
        const t = $('#calTxt'); t.classList.remove('tenue'); t.innerHTML = `<span>${TEXTOS_CAL[n]}</span>`;
        $('[data-accion="paso-3"]').disabled = false; vibrar(10);
        if (primera) { const yo = B; setTimeout(() => { if (S.borrador === yo && yo.paso === 2 && ruta().partes[0] === 'resenar') irPaso(3); }, 750); }
        break;
      }
      case 'paso-3': irPaso(3); break;
      case 'paso-2': irPaso(2); break;
      case 'etiqueta': {
        const t = el.dataset.e, l = S.borrador.etiquetas;
        S.borrador.etiquetas = l.includes(t) ? l.filter(x => x !== t) : l.concat(t);
        el.classList.toggle('activo'); el.setAttribute('aria-pressed', S.borrador.etiquetas.includes(t)); vibrar(5); break;
      }
      case 'publicar': publicar(el); break;
      // Elige por mí
      case 'swipe': decidir(el.dataset.dir); break;
      case 'reiniciar-mazo': S.vistosElige = []; S.mazo = null; render(); break;
      case 'seguir-eligiendo': S.dir = 'atras'; render(true); break;
      case 'gusto': {
        const c = el.dataset.c, on = !el.classList.contains('activo');
        sumarGusto(c, on ? 3 : -(gustos()[c] || 0)); el.classList.toggle('activo', on); el.classList.add('pop'); setTimeout(() => el.classList.remove('pop'), 450); vibrar(5); break;
      }
      case 'listo-gustos': if (!categoriasFavoritas().length) toast('Toca al menos un tipo de comida', '👆'); else render(); break;
      case 'editar-gustos': hojaGustos(); break;
      case 'tab-g': moverSeg(el); luego(() => { history.replaceState(null, '', '#/guardados?t=' + el.dataset.t); S.hashActual = location.hash; render(); }); break;
    }
  }

  function irPaso(n) {
    S.borrador.paso = n;
    vista.innerHTML = n === 3 ? pasoDetalles() : pasoCalificar('atras-a');
    vista.scrollTop = 0; enlazarVista('resenar');
  }
  function finBienvenida() {
    api.LS.guardar('bienvenida', true);
    sessionStorage.setItem('antoki.abierta', '1');
    const destino = api.LS.leer('abrirAntojo', true) ? '#/antojo' : '#/';
    history.replaceState(null, '', destino); S.pila = [destino]; S.hashActual = destino; S.dir = 'adelante'; render(true);
  }

  async function publicar(btn) {
    const B = S.borrador;
    if (!B || !B.calificacion) return;
    if (!api.usuario()) { hojaEntrar(() => publicar(btn)); return; }
    btn.disabled = true; btn.innerHTML = 'Publicando…';
    try {
      const antes = await api.misStats(), misAntes = await api.misResenas();
      const ganadosAntes = emblemas(misAntes, antes, api.usuario()).filter(e => e[3]).map(e => e[1]);
      const { editada } = await api.publicar(B);
      const p = S.porId[B.platillo];
      S.borrador = null;
      await cargar();
      await celebrar(p, editada, ganadosAntes, antes);
    } catch (err) {
      btn.disabled = false; btn.textContent = 'Publicar reseña';
      toast('No se pudo publicar: ' + err.message, '⚠️');
    }
  }

  // Foto: se reduce a 1080 px y JPEG antes de guardarla o subirla.
  function reducirFoto(archivo, max = 1080) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(archivo);
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        res(c.toDataURL('image/jpeg', api.modo === 'demo' ? 0.6 : 0.8));
      };
      img.onerror = rej; img.src = url;
    });
  }

  function ponerTema(t) {
    api.LS.guardar('tema', t);
    const os = t === 'oscuro' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    const cambiar = () => {
      document.documentElement.dataset.tema = os ? 'oscuro' : 'claro';
      $('meta[name="theme-color"]').content = os ? '#100c0a' : '#fbf8f5';
    };
    if (document.startViewTransition && !reducido && S.listo && document.documentElement.dataset.tema !== (os ? 'oscuro' : 'claro')) {
      document.documentElement.dataset.dir = 'tema'; silenciar(document.startViewTransition(cambiar));
    } else cambiar();
  }

  // ======================================================================
  // RUTAS Y PINTADO (con transiciones entre pantallas)
  // ======================================================================
  function ruta() {
    let h = location.hash.slice(1) || '/';
    if (/^(access_token|error)=/.test(h)) {
      if (h.includes('otp_expired')) toast('El enlace ya venció. Pide uno nuevo desde Perfil', '⚠️');
      history.replaceState(null, '', location.pathname + '#/'); h = '/';
    }
    const [camino, qs] = h.split('?');
    return { partes: camino.split('/').filter(Boolean).map(decodeURIComponent), params: new URLSearchParams(qs || '') };
  }
  const SIN_BARRA = ['bienvenida', 'antojo', 'elige', 'resenar', 'p', 'r'];
  function moverLuz() {
    const a = $('#barra a.activo:not(.central)'), luz = $('#barraLuz');
    if (!a) { luz.classList.remove('ver'); return; }
    luz.style.transform = `translateX(${a.offsetLeft + a.offsetWidth / 2 - 31}px)`; luz.classList.add('ver');
  }

  function pintar(html, dir = 'adelante', despues) {
    S.dir = dir;
    const aplicar = () => { vista.innerHTML = html; fijo.innerHTML = ''; document.body.classList.add('sin-barra'); vista.scrollTop = 0; vista.classList.remove('desplazado'); despues && despues(); };
    if (document.startViewTransition && !reducido) { document.documentElement.dataset.dir = dir; silenciar(document.startViewTransition(aplicar)); }
    else aplicar();
  }

  let pintando = 0;
  async function render(anim = false) {
    const yo = ++pintando;
    const { partes, params } = ruta();
    const [r0, r1] = partes;
    let res;
    const esqueleto = anim && (r0 === 'p' || r0 === 'perfil') ? setTimeout(() => { if (yo === pintando) { vista.innerHTML = `<div class="pag"><div class="esq" style="height:260px;margin:0 -20px 20px;border-radius:0"></div><div class="esq" style="height:34px;width:70%"></div><div class="esq" style="height:18px;width:40%;margin-top:12px"></div><div class="esq" style="height:120px;margin-top:24px"></div></div>`; fijo.innerHTML = ''; } }, 140) : null;
    try {
      switch (r0) {
        case undefined: res = vInicio(); break;
        case 'bienvenida': res = vBienvenida(); break;
        case 'antojo': res = vAntojo(); break;
        case 'elige': res = vElige(r1); break;
        case 'populares': res = vPopulares(params); break;
        case 'fundadores': res = vFundadores(); break;
        case 'buscar': if (params.has('enfoca')) S.enfocar = true; res = vBuscar(params); break;
        case 'p': res = await vPlatillo(r1, params); break;
        case 'r': res = vRestaurante(r1); break;
        case 'resenar': res = await vResenar(r1, params); break;
        case 'guardados': res = vGuardados(params); break;
        case 'perfil': res = await vPerfil(); break;
        case 'ajustes': res = vAjustes(); break;
        default: res = vNoEncontrado();
      }
    } catch (err) {
      console.error(err);
      res = `<div class="pag">${vacio('😵', 'Algo salió mal', esc(err.message), '<button class="boton primario" data-accion="atras">Volver</button>')}</div>`;
    }
    clearTimeout(esqueleto);
    if (yo !== pintando) return;
    const out = typeof res === 'string' ? { html: res, fijo: '' } : res;
    const tab = { buscar: 'buscar', guardados: 'guardados', perfil: 'perfil', ajustes: 'perfil', resenar: 'resenar' }[r0] || (r0 ? '' : 'inicio');
    const aplicar = () => {
      const antes = vista.scrollTop;
      if (r0 !== 'buscar' && mapa) { mapa.remove(); mapa = null; }
      vista.innerHTML = out.html; fijo.innerHTML = out.fijo || '';
      $$('#barra a').forEach(a => a.classList.toggle('activo', a.dataset.tab === tab));
      document.body.classList.toggle('sin-barra', SIN_BARRA.includes(r0));
      moverLuz();
      const pag = vista.firstElementChild;
      if (anim && S.dir === 'tab' && pag && !pag.classList.contains('con-mapa')) { pag.classList.add('entra'); [...pag.children].forEach((c, i) => c.style.setProperty('--i', i)); }
      if (r0 === 'buscar') { if (anim) pintarResultados.ajustar = true; pintarResultados(); }
      enlazarVista(r0);
      vista.scrollTop = anim ? (S.dir === 'atras' ? (S.scrolls[location.hash || '#/'] || 0) : 0) : antes;
      revisarScroll();
    };
    const html = document.documentElement;
    if (anim && document.startViewTransition && !reducido && S.listo) {
      html.dataset.dir = S.dir; html.classList.remove('sin-vt');
      const vt = document.startViewTransition(aplicar); silenciar(vt);
      await vt.updateCallbackDone.catch(e => console.error(e));
    } else {
      if (anim && !reducido && S.listo) { html.dataset.dir = S.dir; html.classList.add('sin-vt'); }
      aplicar();
    }
  }

  function revisarScroll() {
    const lim = $('.det-hero') ? 200 : 8;
    vista.classList.toggle('desplazado', vista.scrollTop > lim);
  }

  function enlazarVista(r0) {
    ajustarSegs(true);
    const q = $('#q');
    if (q) {
      let t; q.addEventListener('input', () => {
        $('.limpiar') && $('.limpiar').classList.toggle('oculto', !q.value);
        clearTimeout(t); t = setTimeout(() => { S.buscar.q = q.value; restSel = null; pintarResultados.ajustar = true; pintarResultados(); }, 160);
      });
      q.addEventListener('keydown', e => { if (e.key === 'Enter') { q.blur(); if (S.buscar.modo === 'mapa' && q.value) { S.buscar.modo = 'lista'; render(); } } });
      if (S.enfocar) { S.enfocar = false; setTimeout(() => q.focus(), 380); }
    }
    const qp = $('#qPlatillo');
    if (qp) {
      let t; qp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => {
        const rid = qp.dataset.rest, txt = norm(qp.value);
        let lista = rid ? (S.rest[rid] || { platillos: [] }).platillos : S.cat.platillos;
        lista = txt ? rankeados(lista.filter(p => norm(p.nombre + ' ' + S.rest[p.restaurante].nombre).includes(txt))) : lista;
        $('#listaPlatillos').innerHTML = listaParaResenar(lista);
      }, 140); });
    }
    const frase = $('#frase');
    if (frase) frase.addEventListener('input', () => { S.borrador.texto = frase.value; $('#contador').textContent = `${frase.value.length}/280`; });
    const foto = $('#foto');
    if (foto) foto.addEventListener('change', async () => {
      const f = foto.files[0]; if (!f) return;
      try { S.borrador.foto = await reducirFoto(f); const l = foto.closest('label'); l.classList.add('con'); l.innerHTML = `<img src="${S.borrador.foto}" alt="Tu foto">`; l.appendChild(foto); vibrar(); }
      catch (e) { toast('No pudimos leer la foto', '⚠️'); }
    });
    if (r0 === 'elige') activarMazo();
    const bv = $('#bvPasos');
    if (bv) bv.addEventListener('scroll', () => {
      const i = Math.round(bv.scrollLeft / bv.clientWidth);
      $$('#bvPuntos i').forEach((x, k) => x.classList.toggle('ver', k === i));
      $('#bvBoton').textContent = i >= 2 ? '¡Empezar!' : 'Siguiente';
    }, { passive: true });
    const abrir = $('#abrirAntojo');
    if (abrir) abrir.addEventListener('change', () => { api.LS.guardar('abrirAntojo', abrir.checked); vibrar(); });
    const aro = $('.lleno-a'), bn = $('.camino .barra-n b');
    if (aro || bn) setTimeout(() => { if (aro) aro.style.strokeDashoffset = aro.dataset.offset; if (bn) bn.style.width = bn.dataset.de; }, 120);
  }

  // ---------- Arranque ----------
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-accion]');
    if (el) { e.preventDefault(); accion(el); return; }
    const a = e.target.closest('a[href^="#"]');
    if (a && a.dataset.reemplaza) { e.preventDefault(); history.replaceState(null, '', a.getAttribute('href')); S.hashActual = location.hash; S.pila[S.pila.length - 1] = location.hash; S.dir = 'tab'; S.mazo = null; render(true); return; }
    if (a && a.closest('#barra') && a.getAttribute('href') === (location.hash || '#/')) { e.preventDefault(); vista.scrollTo({ top: 0, behavior: reducido ? 'auto' : 'smooth' }); }
  });
  $('#velo').addEventListener('click', cerrarHoja);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#hoja').hidden) cerrarHoja(); });
  vista.addEventListener('scroll', revisarScroll, { passive: true });
  window.addEventListener('resize', () => { moverLuz(); ajustarSegs(true); });
  window.addEventListener('hashchange', () => {
    const h = location.hash || '#/';
    S.scrolls[S.hashActual] = vista.scrollTop;
    const base = h.split('?')[0];
    const raiz = ['#/', '#/buscar', '#/guardados', '#/perfil', '#/antojo', '#/bienvenida'].includes(base);
    if (S.pila.length > 1 && S.pila[S.pila.length - 2] === h) { S.pila.pop(); S.dir = 'atras'; }
    else if (raiz) { S.pila = [h]; S.dir = 'tab'; }
    else { S.pila.push(h); S.dir = 'adelante'; }
    S.hashActual = h;
    if (!$('#hoja').hidden) cerrarHoja();
    render(true);
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (api.LS.leer('tema', 'auto') === 'auto') ponerTema('auto'); });
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.instalar = e; if (!location.hash || location.hash === '#/') render(); });

  (async function inicio() {
    vista.innerHTML = `<div class="cargando">${logo()}<p>Cargando lo más rico…</p></div>`;
    ponerTema(api.LS.leer('tema', 'auto'));
    try {
      S.usuario = await api.alIniciar(async (u) => { S.usuario = u; S.guardados = await api.guardados(); render(); });
      await cargar();
    } catch (err) {
      vista.innerHTML = `<div class="pag">${vacio('📡', 'No pudimos conectar', 'Revisa tu internet e intenta de nuevo. ' + esc(err.message), '<button class="boton primario" data-accion="recargar">Reintentar</button>')}</div>`;
      return;
    }
    const enInicio = !location.hash || location.hash === '#/';
    const primera = !sessionStorage.getItem('antoki.abierta');
    sessionStorage.setItem('antoki.abierta', '1');
    if (!api.LS.leer('bienvenida', false) && enInicio) history.replaceState(null, '', '#/bienvenida');
    else if (primera && api.LS.leer('abrirAntojo', true) && enInicio) history.replaceState(null, '', '#/antojo');
    S.hashActual = location.hash || '#/'; S.pila = [S.hashActual]; S.dir = 'tab';
    S.listo = true;
    await render(true);
  })();

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
