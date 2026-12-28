// Antoki · capa de datos.
// Dos modos con las mismas funciones:
//   - demo: datos de ejemplo + lo que hagas se guarda en este navegador (localStorage).
//   - supabase: base de datos real (ver PASOS-SUPABASE.md y la carpeta sql/).
(function () {
  'use strict';
  const CFG = window.ANTOKI_CONFIG || {};
  const D = window.ANTOKI_DEMO;
  const forzarDemo = /[?&]demo=1/.test(location.search);
  const conSupabase = !forzarDemo && CFG.supabaseUrl && CFG.supabaseKey && window.supabase;
  const sb = conSupabase ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true } }) : null;

  // Promedio ponderado: un platillo con pocas reseñas se acerca a 4.0 hasta que junta más.
  // Así 500 reseñas de 4.8 quedan arriba de 3 reseñas de 5.0.
  const M = 15, C = 4.0;
  const ponderado = (prom, n) => n ? (n * prom + M * C) / (n + M) : 0;

  function resumen(resenas) {
    const dist = [0, 0, 0, 0, 0], etiquetas = {};
    let suma = 0, repetiria = 0;
    for (const r of resenas) {
      dist[r.calificacion - 1]++;
      suma += r.calificacion;
      for (const e of r.etiquetas || []) etiquetas[e] = (etiquetas[e] || 0) + 1;
      if ((r.etiquetas || []).includes('Lo repetiría')) repetiria++;
    }
    const total = resenas.length, prom = total ? suma / total : 0;
    return { total, prom, dist, etiquetas, repetiria: total ? Math.round(100 * repetiria / total) : 0, puntaje: ponderado(prom, total) };
  }

  const nivelDe = puntos => D.NIVELES.reduce((a, n) => (puntos >= n.desde ? n : a), D.NIVELES[0]);

  // ---------------- MODO DEMO ----------------
  const LS = {
    leer(k, def) { try { const v = localStorage.getItem('antoki.' + k); return v ? JSON.parse(v) : def; } catch (e) { return def; } },
    guardar(k, v) { try { localStorage.setItem('antoki.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };

  function demo() {
    const semilla = D.generarResenas();
    const todas = () => {
      const mias = LS.leer('demo.resenas', []);
      const ids = new Set(mias.map(r => r.reemplaza).filter(Boolean));
      return semilla.filter(r => !ids.has(r.id)).concat(mias);
    };
    const usuario = () => LS.leer('demo.usuario', null);
    const reportadas = () => new Set(LS.leer('demo.reportes', []));

    function conReacciones(r) {
      const mis = LS.leer('demo.reacciones', {})[r.id] || {};
      return Object.assign({}, r, {
        mia: !!(usuario() && r.usuario === usuario().id),
        acuerdo: r.acuerdo + (mis.acuerdo ? 1 : 0),
        encanta: r.encanta + (mis.encanta ? 1 : 0),
        misReacciones: mis
      });
    }

    function stats() {
      const u = usuario();
      const mias = u ? LS.leer('demo.resenas', []).filter(r => r.usuario === u.id) : [];
      const acuerdo = mias.reduce((s, r) => s + r.acuerdo, 0), encanta = mias.reduce((s, r) => s + r.encanta, 0);
      const puntos = mias.length * 10 + acuerdo;
      return { resenas: mias.length, acuerdo, encanta, puntos, nivel: nivelDe(puntos) };
    }

    return {
      modo: 'demo',
      async catalogo() {
        const porPlatillo = {};
        const rep = reportadas();
        for (const r of todas()) if (!rep.has(r.id)) (porPlatillo[r.platillo] = porPlatillo[r.platillo] || []).push(r);
        const platillos = D.PLATILLOS.map(p => Object.assign({}, p, { stats: resumen(porPlatillo[p.id] || []) }));
        return { ciudades: D.CIUDADES, categorias: D.CATEGORIAS, restaurantes: D.RESTAURANTES.map(r => Object.assign({}, r)), platillos };
      },
      async resenas(platilloId) {
        const rep = reportadas();
        return todas().filter(r => r.platillo === platilloId && !rep.has(r.id)).map(conReacciones);
      },
      usuario,
      async alIniciar() { return usuario(); },
      async entrar({ nombre }) {
        const u = { id: 'local-' + Math.random().toString(36).slice(2, 10), nombre: nombre.trim().slice(0, 40), desde: new Date().toISOString(), fundador: true };
        LS.guardar('demo.usuario', u);
        return { listo: true, usuario: u };
      },
      async renombrar(nombre) { const u = usuario(); if (u) { u.nombre = nombre.trim().slice(0, 40); LS.guardar('demo.usuario', u); } },
      async salir() { localStorage.removeItem('antoki.demo.usuario'); },
      async publicar({ platillo, calificacion, etiquetas, texto, foto }) {
        const u = usuario();
        if (!u) throw new Error('Entra para publicar');
        const mias = LS.leer('demo.resenas', []);
        const previa = mias.find(r => r.usuario === u.id && r.platillo === platillo);
        const nueva = {
          id: previa ? previa.id : 'mia-' + Date.now().toString(36), platillo, calificacion, etiquetas, texto: (texto || '').trim().slice(0, 280),
          foto: foto || (previa && previa.foto) || null, autor: u.nombre, usuario: u.id, nivel: stats().nivel.n, fundador: u.fundador,
          acuerdo: previa ? previa.acuerdo : 0, encanta: previa ? previa.encanta : 0, fecha: new Date().toISOString(), origen: 'app'
        };
        const lista = mias.filter(r => r !== previa).concat(nueva);
        if (!LS.guardar('demo.resenas', lista)) {
          nueva.foto = null; // la foto no cupo en el almacenamiento del navegador
          LS.guardar('demo.resenas', mias.filter(r => r !== previa).concat(nueva));
        }
        return { editada: !!previa };
      },
      async reaccionar(resenaId, tipo, activo) {
        const todas = LS.leer('demo.reacciones', {});
        todas[resenaId] = Object.assign({}, todas[resenaId], { [tipo]: activo });
        LS.guardar('demo.reacciones', todas);
      },
      async reportar(resenaId) {
        const r = LS.leer('demo.reportes', []); r.push(resenaId); LS.guardar('demo.reportes', r);
      },
      async borrarResena(resenaId) {
        LS.guardar('demo.resenas', LS.leer('demo.resenas', []).filter(r => r.id !== resenaId));
      },
      async guardados() { return new Set(LS.leer('demo.guardados', [])); },
      async guardar(clave, activo) {
        const s = new Set(LS.leer('demo.guardados', []));
        activo ? s.add(clave) : s.delete(clave);
        LS.guardar('demo.guardados', [...s]);
      },
      async misResenas() { const u = usuario(); return u ? LS.leer('demo.resenas', []).filter(r => r.usuario === u.id).map(conReacciones) : []; },
      async misStats() { return stats(); },
      async sugerir(s) { const l = LS.leer('demo.sugerencias', []); l.push(Object.assign({ fecha: new Date().toISOString() }, s)); LS.guardar('demo.sugerencias', l); },
      async borrarTodo() { Object.keys(localStorage).filter(k => k.startsWith('antoki.demo.')).forEach(k => localStorage.removeItem(k)); }
    };
  }

  // ---------------- MODO SUPABASE ----------------
  function supa() {
    let yo = null; // { id, nombre, fundador }
    const ciudad = CFG.ciudad || 'morelia';

    const err = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };

    async function cargarPerfil(session) {
      if (!session) { yo = null; return null; }
      const p = err(await sb.from('antoki_perfiles').select('id,nombre,fundador,creado').eq('id', session.user.id).maybeSingle());
      yo = p ? { id: p.id, nombre: p.nombre, fundador: p.fundador, desde: p.creado } : { id: session.user.id, nombre: 'Sin nombre', fundador: false };
      return yo;
    }

    const aResena = r => ({
      id: r.id, platillo: r.platillo_id, calificacion: r.calificacion, etiquetas: r.etiquetas || [], texto: r.texto || '',
      foto: r.foto_url, autor: r.autor_nombre || 'Anónimo', nivel: r.autor_nivel || 0, fundador: !!r.autor_fundador,
      acuerdo: r.acuerdo || 0, encanta: r.encanta || 0, fecha: r.creado, usuario: r.usuario_id, origen: r.origen,
      mia: !!(yo && r.usuario_id === yo.id)
    });

    async function marcarMisReacciones(lista) {
      if (!yo || !lista.length) return lista.map(r => Object.assign(r, { misReacciones: {} }));
      const mias = err(await sb.from('antoki_reacciones').select('resena_id,tipo').eq('usuario_id', yo.id).in('resena_id', lista.map(r => r.id)));
      const m = {};
      for (const x of mias) (m[x.resena_id] = m[x.resena_id] || {})[x.tipo] = true;
      return lista.map(r => Object.assign(r, { misReacciones: m[r.id] || {} }));
    }

    async function subirFoto(dataUrl) {
      const blob = await (await fetch(dataUrl)).blob();
      const ruta = `${yo.id}/${Date.now().toString(36)}.jpg`;
      err(await sb.storage.from('antoki-fotos').upload(ruta, blob, { contentType: 'image/jpeg', upsert: false }));
      return sb.storage.from('antoki-fotos').getPublicUrl(ruta).data.publicUrl;
    }

    return {
      modo: 'supabase',
      async catalogo() {
        const [ciudades, categorias, restaurantes, platillos, estad] = await Promise.all([
          sb.from('antoki_ciudades').select('*').order('orden'),
          sb.from('antoki_categorias').select('*').order('orden'),
          sb.from('antoki_restaurantes').select('*').eq('ciudad_id', ciudad).eq('activo', true),
          sb.from('antoki_platillos').select('*').eq('activo', true),
          sb.from('antoki_platillos_stats').select('*')
        ]).then(rs => rs.map(err));
        const st = Object.fromEntries(estad.map(s => [s.platillo_id, s]));
        const ids = new Set(restaurantes.map(r => r.id));
        return {
          ciudades: ciudades.map(c => ({ id: c.id, nombre: c.nombre, estado: c.estado, activa: c.activa, lat: c.lat, lng: c.lng })),
          categorias: categorias.map(c => ({ id: c.id, nombre: c.nombre, emoji: c.emoji, color: c.color, momentos: c.momentos || [] })),
          restaurantes: restaurantes.map(r => ({
            id: r.id, nombre: r.nombre, colonia: r.colonia, direccion: r.direccion, lat: r.lat, lng: r.lng, precio: r.precio, fundador: r.fundador,
            emoji: r.emoji, horario: r.horario || [], servicios: r.servicios || [], descripcion: r.descripcion, telefono: r.telefono, whatsapp: r.whatsapp
          })),
          platillos: platillos.filter(p => ids.has(p.restaurante_id)).map(p => {
            const s = st[p.id] || {};
            const total = s.total || 0, prom = Number(s.promedio) || 0;
            return {
              id: p.id, restaurante: p.restaurante_id, categoria: p.categoria_id, nombre: p.nombre, precio: p.precio, unidad: p.unidad || '',
              emoji: p.emoji, etiquetas: p.etiquetas || [], descripcion: p.descripcion,
              stats: { total, prom, dist: [s.c1 || 0, s.c2 || 0, s.c3 || 0, s.c4 || 0, s.c5 || 0], etiquetas: {}, repetiria: total ? Math.round(100 * (s.repetiria || 0) / total) : 0, puntaje: ponderado(prom, total) }
            };
          })
        };
      },
      async resenas(platilloId) {
        const datos = err(await sb.from('antoki_resenas_v').select('*').eq('platillo_id', platilloId).order('creado', { ascending: false }).limit(300));
        return marcarMisReacciones(datos.map(aResena));
      },
      usuario: () => yo,
      async alIniciar(cambio) {
        const { data } = await sb.auth.getSession();
        // Quita el ?code= del enlace mágico de la barra de direcciones.
        if (/[?&]code=/.test(location.search)) history.replaceState(null, '', location.pathname + (location.hash || '#/'));
        await cargarPerfil(data.session);
        sb.auth.onAuthStateChange((_e, session) => { setTimeout(async () => { await cargarPerfil(session); cambio && cambio(yo); }, 0); });
        return yo;
      },
      async entrar({ correo, codigo }) {
        if (codigo) {
          err(await sb.auth.verifyOtp({ email: correo, token: codigo, type: 'email' }));
          const { data } = await sb.auth.getSession();
          return { listo: true, usuario: await cargarPerfil(data.session) };
        }
        err(await sb.auth.signInWithOtp({ email: correo, options: { emailRedirectTo: location.href.split('#')[0] } }));
        return { listo: false };
      },
      async renombrar(nombre) {
        if (!yo) return;
        err(await sb.from('antoki_perfiles').update({ nombre: nombre.trim().slice(0, 40) }).eq('id', yo.id));
        yo.nombre = nombre.trim().slice(0, 40);
      },
      async salir() { await sb.auth.signOut(); yo = null; },
      async publicar({ platillo, calificacion, etiquetas, texto, foto }) {
        if (!yo) throw new Error('Entra para publicar');
        let foto_url;
        if (foto && foto.startsWith('data:')) foto_url = await subirFoto(foto);
        const campos = { calificacion, etiquetas, texto: (texto || '').trim().slice(0, 280) || null };
        if (foto_url) campos.foto_url = foto_url;
        const previa = err(await sb.from('antoki_resenas').select('id').eq('platillo_id', platillo).eq('usuario_id', yo.id).maybeSingle());
        if (previa) err(await sb.from('antoki_resenas').update(campos).eq('id', previa.id));
        else err(await sb.from('antoki_resenas').insert(Object.assign({ platillo_id: platillo, usuario_id: yo.id }, campos)));
        return { editada: !!previa };
      },
      async reaccionar(resenaId, tipo, activo) {
        if (!yo) throw new Error('Entra para reaccionar');
        if (activo) err(await sb.from('antoki_reacciones').upsert({ resena_id: resenaId, usuario_id: yo.id, tipo }, { ignoreDuplicates: true }));
        else err(await sb.from('antoki_reacciones').delete().match({ resena_id: resenaId, usuario_id: yo.id, tipo }));
      },
      async reportar(resenaId, motivo) {
        if (!yo) throw new Error('Entra para reportar');
        const r = await sb.from('antoki_reportes').insert({ resena_id: resenaId, usuario_id: yo.id, motivo });
        if (r.error && r.error.code !== '23505') throw new Error(r.error.message); // 23505 = ya lo habías reportado
      },
      async borrarResena(resenaId) { err(await sb.from('antoki_resenas').delete().eq('id', resenaId).eq('usuario_id', yo.id)); },
      async guardados() {
        if (!yo) return new Set(LS.leer('guardados.sinCuenta', []));
        const d = err(await sb.from('antoki_guardados').select('clave').eq('usuario_id', yo.id));
        return new Set(d.map(x => x.clave));
      },
      async guardar(clave, activo) {
        if (!yo) { const s = new Set(LS.leer('guardados.sinCuenta', [])); activo ? s.add(clave) : s.delete(clave); LS.guardar('guardados.sinCuenta', [...s]); return; }
        if (activo) err(await sb.from('antoki_guardados').upsert({ usuario_id: yo.id, clave }, { ignoreDuplicates: true }));
        else err(await sb.from('antoki_guardados').delete().match({ usuario_id: yo.id, clave }));
      },
      async misResenas() {
        if (!yo) return [];
        const d = err(await sb.from('antoki_resenas_v').select('*').eq('usuario_id', yo.id).order('creado', { ascending: false }));
        return marcarMisReacciones(d.map(aResena));
      },
      async misStats() {
        if (!yo) return { resenas: 0, acuerdo: 0, encanta: 0, puntos: 0, nivel: nivelDe(0) };
        const s = err(await sb.from('antoki_perfil_stats').select('*').eq('usuario_id', yo.id).maybeSingle()) || {};
        const puntos = (s.resenas || 0) * 10 + (s.acuerdo || 0);
        return { resenas: s.resenas || 0, acuerdo: s.acuerdo || 0, encanta: s.encanta || 0, puntos, nivel: nivelDe(puntos) };
      },
      async sugerir({ platillo, restaurante, nota }) {
        err(await sb.from('antoki_sugerencias').insert({ platillo, restaurante, nota, usuario_id: yo ? yo.id : null }));
      },
      async borrarTodo() { Object.keys(localStorage).filter(k => k.startsWith('antoki.')).forEach(k => localStorage.removeItem(k)); }
    };
  }

  window.ANTOKI_API = Object.assign(conSupabase ? supa() : demo(), { resumen, ponderado, nivelDe, LS });
})();
