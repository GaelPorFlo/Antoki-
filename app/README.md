# Antoki · app web (fase 1)

App de reseñas de comida local **platillo por platillo**. Diseño A · Claro, con modo oscuro. Sitio estático (HTML, CSS y JavaScript sin compilar), instalable como PWA.

- **Modo demo** (como viene): `js/config.js` vacío. Restaurantes y reseñas ficticios en colonias reales de Morelia; lo que haga cada persona se guarda en su propio navegador.
- **Modo real**: pega la URL y la clave publicable de Supabase en `js/config.js`. Pasos completos en `PASOS-SUPABASE.md`.
- `?demo=1` al final de la dirección fuerza el modo demo aunque esté conectada.

```
index.html             estructura y barra inferior
css/app.css            estilos (claro y oscuro)
js/tema.js             aplica el tema antes de pintar
js/config.js           llaves de Supabase (vacío = demo)
js/datos-demo.js       restaurantes, platillos, categorías, niveles y generador de reseñas de ejemplo
js/api.js              datos: modo demo (localStorage) y modo Supabase, con las mismas funciones
js/app.js              pantallas, rutas (#/...) y acciones
sw.js                  caché para abrir rápido y sin señal
sql/01_esquema.sql     tablas antoki_, RLS, triggers, vistas, carpeta de fotos
sql/02_datos_demo.sql  datos de ejemplo (generado desde js/datos-demo.js)
sql/03_borrar_demo.sql quita solo lo de demo
herramientas/          generar-sql-demo.js (Node) para regenerar 02 si cambias los datos
vendor/                supabase-js 2.120.1 y Leaflet 1.9.4 (mapa); fuentes/ Gabarito e Inter
```

- **Prefijo de tablas:** `antoki_`. RLS activado en todas.
- **Funciones / Edge Functions:** ninguna. Las reglas viven en triggers de Postgres.
- **Cuentas de prueba:** en demo basta un nombre. En Supabase se entra con correo (enlace o código de 6 dígitos).
- **Mapa:** propio y simplificado (`js/mapa-base.js` + `datos/mapa-morelia.json`), con datos abiertos de Overture Maps y OpenStreetMap (licencia ODbL, con crédito en el mapa). Para actualizarlo o agregar otra ciudad: `herramientas/generar-mapa.py`.
- **Cambios:** sube `?v=` en `index.html` y la versión de caché en `sw.js` en cada cambio.
- **Seguridad:** nunca subas la clave secreta (`sb_secret_`) ni la `service_role`.
