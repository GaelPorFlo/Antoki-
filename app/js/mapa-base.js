// Antoki · mapa base propio: solo avenidas, calles, parques, agua y colonias.
// Dibuja datos/mapa-morelia.json (lo genera herramientas/generar-mapa.py) como una capa de Leaflet.
// No depende de ningún servicio de mapas: los datos viven en este mismo sitio.
(function () {
  'use strict';
  // Colores de calles por nivel: vía rápida, avenida principal, avenida, calle conectora, calle chica.
  const COLORES = {
    claro: { suelo: '#eceef4', parque: '#bfe3c4', agua: '#b7d8fb', calles: ['#a9b5da', '#ffffff', '#ffffff', '#ffffff', '#fbfcfe'], texto: '#77809c', halo: '#ffffff' },
    oscuro: { suelo: '#16171c', parque: '#1b2f22', agua: '#1a3049', calles: ['#4a5680', '#3d414d', '#353842', '#2d3038', '#25272e'], texto: '#959cb3', halo: '#16171c' }
  };
  // Grosor en pixeles por acercamiento (12 a 17) y nivel de calle; 0 = no se dibuja.
  const GROSOR = {
    12: [2.6, 2.2, 1.4, .8, 0], 13: [3, 2.8, 2.2, 1.3, .5], 14: [4.2, 4.2, 3.6, 2.2, 1.1],
    15: [7.5, 7, 5.5, 3.6, 1.9], 16: [11, 10.5, 8.5, 6, 3.6], 17: [16, 15, 13, 10, 7]
  };
  const ZOOM_MIN = 12, ZOOM_MAX = 17;

  // De grados a coordenadas del mapa mundial (0 a 1), para dibujar rápido en cualquier acercamiento.
  const mx = lng => (lng + 180) / 360;
  const my = lat => { const s = Math.sin(lat * Math.PI / 180); return .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };

  let promesa = null;
  function cargar() {
    promesa = promesa || fetch('datos/mapa-morelia.json?v=6').then(r => { if (!r.ok) throw new Error('mapa ' + r.status); return r.json(); }).then(preparar);
    promesa.catch(() => { promesa = null; });
    return promesa;
  }
  function preparar(d) {
    const [lng0, lat0] = d.origen;
    const linea = v => {
      const p = new Float64Array(v.length);
      let x = 0, y = 0, x0 = 1, y0 = 1, x1 = 0, y1 = 0;
      for (let i = 0; i < v.length; i += 2) {
        x += v[i]; y += v[i + 1];
        const a = p[i] = mx(lng0 + x / d.escala), b = p[i + 1] = my(lat0 + y / d.escala);
        if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b;
      }
      return { p, x0, y0, x1, y1 };
    };
    return {
      caja: [[d.caja[1], d.caja[0]], [d.caja[3], d.caja[2]]],
      calles: d.calles.map(n => n.map(linea)), rios: d.rios.map(linea), agua: d.agua.map(linea), parques: d.parques.map(linea),
      avenidas: d.avenidas.map(([nombre, l]) => ({ nombre, lineas: l.map(linea) })),
      etiquetas: d.etiquetas.map(([texto, zoom, tipo, x, y]) => ({ texto, zoom, tipo, punto: [lat0 + y / d.escala, lng0 + x / d.escala] })),
      rotulos: {}
    };
  }

  // Nombres de avenidas: solo en tramos rectos donde el nombre cabe, y separados entre sí.
  function rotulos(d, z, ctx) {
    if (d.rotulos[z]) return d.rotulos[z];
    const esc = 256 * 2 ** z, puestos = [];
    const colonias = d.etiquetas.filter(e => z >= e.zoom && e.zoom < 16).map(e => [mx(e.punto[1]) * esc, my(e.punto[0]) * esc]);
    for (const av of d.avenidas) {
      const ancho = ctx.measureText(av.nombre).width + 16;
      for (const { p } of av.lineas) {
        const acum = [0];
        for (let i = 2; i < p.length; i += 2) acum.push(acum[acum.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) * esc);
        const total = acum[acum.length - 1];
        const en = s => {
          let k = 1; while (k < acum.length - 1 && acum[k] < s) k++;
          const t = (s - acum[k - 1]) / (acum[k] - acum[k - 1] || 1), i = k * 2;
          return [(p[i - 2] + (p[i] - p[i - 2]) * t) * esc, (p[i - 1] + (p[i + 1] - p[i - 1]) * t) * esc];
        };
        for (let s = ancho / 2; s + ancho / 2 <= total; s += 40) {
          const [ax, ay] = en(s - ancho / 2), [bx, by] = en(s + ancho / 2), [cx, cy] = en(s);
          if (Math.hypot(bx - ax, by - ay) < ancho * .985) continue;
          if (puestos.some(q => Math.hypot(q.x - cx, q.y - cy) < (q.nombre === av.nombre ? 460 : 150))) continue;
          if (colonias.some(([x, y]) => Math.abs(x - cx) < 95 && Math.abs(y - cy) < 48)) continue;
          let ang = Math.atan2(by - ay, bx - ax);
          if (ang > Math.PI / 2) ang -= Math.PI; else if (ang < -Math.PI / 2) ang += Math.PI;
          puestos.push({ nombre: av.nombre, x: cx, y: cy, ang });
        }
      }
    }
    return (d.rotulos[z] = puestos);
  }

  function dibujar(d, c, ctx, coords, tam) {
    const z = coords.z, esc = 256 * 2 ** z, ox = coords.x * tam, oy = coords.y * tam, margen = 20 / esc;
    const x0 = ox / esc - margen, y0 = oy / esc - margen, x1 = (ox + tam) / esc + margen, y1 = (oy + tam) / esc + margen;
    const trazo = lista => {
      ctx.beginPath();
      for (const l of lista) {
        if (l.x1 < x0 || l.x0 > x1 || l.y1 < y0 || l.y0 > y1) continue;
        const p = l.p;
        ctx.moveTo(p[0] * esc - ox, p[1] * esc - oy);
        for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i] * esc - ox, p[i + 1] * esc - oy);
      }
    };
    ctx.fillStyle = c.suelo; ctx.fillRect(0, 0, tam, tam);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.fillStyle = c.parque; trazo(d.parques); ctx.fill();
    ctx.fillStyle = c.agua; trazo(d.agua); ctx.fill();
    ctx.strokeStyle = c.agua; ctx.lineWidth = Math.max(2, (z - 11) * 1.6); trazo(d.rios); ctx.stroke();
    for (let n = 4; n >= 0; n--) {
      const w = GROSOR[z][n]; if (!w) continue;
      ctx.strokeStyle = c.calles[n]; ctx.lineWidth = w; trazo(d.calles[n]); ctx.stroke();
    }
    if (z < 14) return;
    ctx.font = '600 10.5px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const r of rotulos(d, z, ctx)) {
      const x = r.x - ox, y = r.y - oy;
      if (x < -130 || y < -130 || x > tam + 130 || y > tam + 130) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(r.ang);
      ctx.strokeStyle = c.halo; ctx.lineWidth = 3; ctx.strokeText(r.nombre, 0, 0);
      ctx.fillStyle = c.texto; ctx.fillText(r.nombre, 0, 0); ctx.restore();
    }
  }

  // Agrega el mapa base a un mapa de Leaflet. Devuelve una promesa que falla si no hay datos.
  async function poner(mapa, oscuro) {
    const c = COLORES[oscuro ? 'oscuro' : 'claro'];
    const [d] = await Promise.all([cargar(), document.fonts ? document.fonts.load('600 10.5px Inter').catch(() => {}) : 0]);
    if (!mapa.getPane('mapPane') || !mapa.getContainer().isConnected) return;
    const Capa = L.GridLayer.extend({
      createTile(coords) {
        const t = document.createElement('canvas'), tam = this.getTileSize().x, dpr = Math.min(3, window.devicePixelRatio || 1);
        t.width = t.height = tam * dpr;
        const ctx = t.getContext('2d'); ctx.scale(dpr, dpr);
        dibujar(d, c, ctx, coords, tam);
        return t;
      }
    });
    new Capa({ minZoom: ZOOM_MIN, maxZoom: ZOOM_MAX, bounds: d.caja, attribution: '© OpenStreetMap, TomTom, Overture' }).addTo(mapa);
    mapa.attributionControl.setPrefix(false);
    mapa.setMaxBounds(d.caja);
    const textos = L.layerGroup().addTo(mapa);
    const etiquetar = () => {
      textos.clearLayers();
      const z = mapa.getZoom();
      const puestas = [], ocupadas = mapa.antokiCajas || [];
      for (const e of d.etiquetas) {
        if (z < e.zoom) continue;
        const pt = mapa.project(e.punto, z), ancho = Math.min(65, e.texto.length * 4.6);
        if (e.zoom === 16 && puestas.some(q => Math.abs(q.x - pt.x) < 190 && Math.abs(q.y - pt.y) < 120)) continue;
        // Si un restaurante la tapa, la sube o baja un poco; si aun así no cabe, no se pone.
        const libre = [0, -30, 30, -52, 52].find(dy => !ocupadas.some(c => c[0] < pt.x + ancho && c[2] > pt.x - ancho && c[1] < pt.y + dy + 9 && c[3] > pt.y + dy - 9));
        if (libre === undefined) continue;
        puestas.push(pt);
        const s = document.createElement('span'); s.className = 'colonia-txt ' + e.tipo; s.textContent = e.texto;
        L.marker(mapa.unproject([pt.x, pt.y + libre], z), { interactive: false, keyboard: false, zIndexOffset: -2000, icon: L.divIcon({ className: '', html: s, iconSize: null }) }).addTo(textos);
      }
    };
    mapa.on('antoki:marcas', etiquetar); etiquetar();
  }

  // La app avisa qué zonas ocupan los restaurantes (en pixeles del acercamiento actual) para no encimar nombres.
  function esquivar(mapa, cajas) { mapa.antokiCajas = cajas; mapa.fire('antoki:marcas'); }

  window.AntokiMapa = { poner, esquivar, ZOOM_MIN, ZOOM_MAX };
})();
