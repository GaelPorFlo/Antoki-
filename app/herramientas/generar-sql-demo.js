// Genera sql/02_datos_demo.sql a partir de js/datos-demo.js (los mismos datos que ve la app en modo demo).
// Uso (opcional, solo si cambias los datos de ejemplo):  node herramientas/generar-sql-demo.js
const fs = require('fs'), path = require('path');
const D = require(path.join(__dirname, '..', 'js', 'datos-demo.js'));
const q = v => v == null ? 'null' : typeof v === 'number' ? String(v) : typeof v === 'boolean' ? String(v)
  : `'${String(v).replace(/'/g, "''")}'`;
const arr = a => `'{${a.map(x => '"' + String(x).replace(/"/g, '\\"') + '"').join(',')}}'`;
let out = `-- Antoki · 02 · Datos de DEMOSTRACIÓN (restaurantes y reseñas ficticios en colonias reales de Morelia)
-- Generado por herramientas/generar-sql-demo.js. Para quitarlos después: 03_borrar_demo.sql
-- Correr DESPUÉS de 01_esquema.sql. Se puede correr otra vez: primero borra la demo anterior.
begin;
delete from public.antoki_restaurantes where demo;

insert into public.antoki_restaurantes (id, ciudad_id, nombre, colonia, lat, lng, precio, fundador, emoji, horario, servicios, descripcion, demo) values
`;
out += D.RESTAURANTES.map(r => `  (${q(r.id)}, 'morelia', ${q(r.nombre)}, ${q(r.colonia)}, ${r.lat}, ${r.lng}, ${r.precio}, ${r.fundador}, ${q(r.emoji)}, ${q(JSON.stringify(r.horario))}::jsonb, ${arr(r.servicios)}, ${q(r.descripcion)}, true)`).join(',\n') + ';\n\n';
out += `insert into public.antoki_platillos (id, restaurante_id, categoria_id, nombre, precio, unidad, emoji, etiquetas, descripcion, demo) values\n`;
out += D.PLATILLOS.map(p => `  (${q(p.id)}, ${q(p.restaurante)}, ${q(p.categoria)}, ${q(p.nombre)}, ${p.precio}, ${q(p.unidad)}, ${q(p.emoji)}, ${arr(p.etiquetas)}, ${q(p.descripcion)}, true)`).join(',\n') + ';\n\n';
const R = D.generarResenas();
for (let i = 0; i < R.length; i += 400) {
  out += `insert into public.antoki_resenas (platillo_id, calificacion, etiquetas, texto, origen, autor_nombre, autor_nivel, autor_fundador, acuerdo, encanta, creado) values\n`;
  out += R.slice(i, i + 400).map(r => `  (${q(r.platillo)}, ${r.calificacion}, ${arr(r.etiquetas)}, ${r.texto ? q(r.texto) : 'null'}, 'demo', ${q(r.autor)}, ${r.nivel}, ${r.fundador}, ${r.acuerdo}, ${r.encanta}, ${q(r.fecha)})`).join(',\n') + ';\n\n';
}
out += `commit;\n-- ${D.RESTAURANTES.length} restaurantes, ${D.PLATILLOS.length} platillos y ${R.length} reseñas de ejemplo.\n`;
fs.writeFileSync(path.join(__dirname, '..', 'sql', '02_datos_demo.sql'), out);
console.log('Listo:', D.RESTAURANTES.length, 'restaurantes,', D.PLATILLOS.length, 'platillos,', R.length, 'reseñas');
