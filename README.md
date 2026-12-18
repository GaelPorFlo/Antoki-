# Antoki

Página informativa de Antoki para restaurantes: qué es la app, cómo funciona y cómo registrarse.
Sitio estático (HTML, CSS y JavaScript sin compilar), instalable como PWA, siguiendo el flujo de Xzen Studio (GitHub → rama main → hosting).

## Página informativa (raíz del repo)

**Qué hace:** presenta Antoki con secciones de pantalla completa animadas al hacer scroll, pantallas preliminares de la app y botones que llevan al formulario de registro de restaurantes (Google Forms).

```
index.html             página principal
aviso-de-privacidad.html  aviso de privacidad
css/app.css            estilos y animaciones de la marca
js/app.js              animaciones de scroll, pasos de la app y galería
sw.js                  caché de la PWA
manifest.webmanifest   nombre e íconos
img/                   logo, íconos y pantallas preliminares (img/ui/)
```

- **Prefijo de tablas:** `antoki_` (reservado; esta página aún no usa Supabase).
- **Funciones / Edge Functions:** ninguna por ahora.
- **Cuentas de prueba:** no aplica.
- Las pantallas en `img/ui/` son diseños preliminares, no la versión final.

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
