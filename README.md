# Antoki

Página principal de Antoki: qué es la app, botón para probar la demo y registro para restaurantes. La app vive en `app/`.
Sitio estático (HTML, CSS y JavaScript sin compilar), instalable como PWA, siguiendo el flujo de Xzen Studio (GitHub → rama main → hosting).

## Página informativa (raíz del repo)

**Qué hace:** presenta Antoki explicada para restaurantes y para quien busca qué comer: un plato se abre como teléfono y al bajar señala cada parte de la página de un restaurante; después vienen los pasos de registro, las pantallas para comensales y las preguntas frecuentes. Tiene botones a la demo (`app/`) y al formulario de registro de restaurantes (Google Forms).

```
index.html             página principal
aviso-de-privacidad.html  aviso de privacidad
css/app.css            estilos y animaciones de la marca
js/app.js              animaciones de scroll, transformación del plato y textos
sw.js                  caché de la PWA
manifest.webmanifest   nombre e íconos
img/                   logo, íconos y capturas de la app (img/app/)
fuentes/               Gabarito
```

- **Prefijo de tablas:** `antoki_` (reservado; esta página aún no usa Supabase).
- **Funciones / Edge Functions:** ninguna por ahora.
- **Cuentas de prueba:** no aplica.
- Las capturas en `img/app/` son de la demo, con restaurantes y reseñas ficticios. Si cambia el diseño de la app, hay que volver a tomarlas.

## App (carpeta app/)

La app de reseñas (modo demo o conectada a Supabase) se abre en `/app/`. Ver `app/README.md` y `app/PASOS-SUPABASE.md`.

## Publicar

1. Sube estos archivos a la rama `main`.
2. Con Hostinger: conecta el repositorio y publica la rama `main`.
   Con GitHub Pages: Settings → Pages → Deploy from a branch → `main` / `(root)`.

## Al hacer cambios (caché)

Los celulares guardan la versión vieja. Cada vez que cambies `css/app.css` o `js/app.js`:
- sube el `?v=` en `index.html` (por ejemplo `app.js?v=2`, y también en `sw.js`),
- y cambia el nombre de la caché en `sw.js` (`antoki-web-v2`).

Commits cortos y con versión, por ejemplo: `Antoki web v1.1: agrega contacto`.

## Seguridad

- Nunca subas la clave `service_role` de Supabase ni contraseñas a GitHub.
- Cuando se agregue Supabase: RLS activado en todas las tablas, SQL nuevo en archivo nuevo dentro de `sql/`.
