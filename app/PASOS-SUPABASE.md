# Antoki app · Pasos para publicarla y conectar Supabase

La app ya funciona sola en **modo demo**: restaurantes y reseñas de ejemplo, y lo que hagas se guarda en tu celular o compu. Supabase solo hace falta para que las reseñas sean reales y compartidas entre todos.

---

## Parte A · Subir la demo a tu sitio (10 minutos)

1. Descomprime `antoki-app.zip`. Te queda una carpeta llamada `app`.
2. En GitHub, abre tu repo **Antoki-** → **Add file → Upload files**.
3. Arrastra la carpeta `app` completa (con sus carpetas adentro). Mensaje del commit: `Antoki app v1.0 demo` → **Commit changes**.
4. Espera 1 o 2 minutos y abre: **https://gaelporflo.github.io/Antoki-/app/**
   (si ya conectaste el dominio, será **https://antoki.com.mx/app/**).
5. En el celular, para instalarla como app:
   - iPhone (Safari): botón Compartir → **Agregar a pantalla de inicio**.
   - Android (Chrome): menú ⋮ → **Instalar app**.

Tu página informativa sigue igual en la raíz. La app vive aparte, en `/app/`.

---

## Parte B · Conectar Supabase (20 a 30 minutos)

### 1. Crear el proyecto
1. Entra a **supabase.com** → **New project**.
2. Nombre: `antoki`. Región: la más cercana a México (por ejemplo, una de Estados Unidos).
3. Pon una contraseña fuerte para la base de datos y guárdala en un lugar seguro.

### 2. Crear las tablas
1. Menú izquierdo → **SQL Editor** → **New query**.
2. Abre `app/sql/01_esquema.sql`, copia **todo**, pégalo y presiona **Run**.
3. Debe decir *Success*. Si sale algo en amarillo que diga *NOTICE* o *already exists*, está bien.

Esto crea las tablas (todas empiezan con `antoki_`), las reglas de seguridad, el contador de reacciones, el ocultado automático con 3 reportes, el límite de 30 reseñas por día y la carpeta para fotos.

### 3. Cargar los restaurantes de ejemplo (opcional)
1. Nueva query → pega `app/sql/02_datos_demo.sql` → **Run**.
2. Son 22 restaurantes ficticios, 58 platillos y unas 2,200 reseñas. Si algún día quieres quitarlos: corre `03_borrar_demo.sql`.

### 4. Configurar el inicio de sesión por correo
1. **Authentication → Sign In / Providers**: revisa que **Email** esté activado.
2. **Authentication → URL Configuration**:
   - **Site URL**: `https://gaelporflo.github.io/Antoki-/app/`
   - **Redirect URLs**: agrega esa misma, y también `https://antoki.com.mx/app/` si usas el dominio.
3. **Authentication → Emails → Magic Link**: cambia el texto para que también mande el código (sirve cuando la app está instalada en iPhone, porque el enlace se abre en Safari):
   - Asunto: `Tu acceso a Antoki`
   - Agrega esta línea al cuerpo: `<p>O escribe este código en la app: <b>{{ .Token }}</b></p>`

> **Importante:** el correo que trae Supabase por defecto es solo para pruebas: manda muy pocos correos por hora y solo a correos del equipo del proyecto (el tuyo). Para que entre gente real, en **Authentication → Emails → SMTP Settings** conecta un servicio de correo (Resend, Brevo o similar, tienen plan gratis). Hazlo antes de la beta.

### 5. Pegar las llaves en la app
1. Arriba, botón **Connect** (o **Project Settings → API Keys**).
2. Copia la **Project URL** (algo como `https://abcd1234.supabase.co`).
3. Copia la **Publishable key** (empieza con `sb_publishable_`).
4. Abre `app/js/config.js` y pégalas:
   ```js
   window.ANTOKI_CONFIG = {
     supabaseUrl: 'https://abcd1234.supabase.co',
     supabaseKey: 'sb_publishable_xxxxxxxx',
     ciudad: 'morelia'
   };
   ```
5. ⚠️ **Nunca** pegues la *secret key* (`sb_secret_...`) ni la `service_role`. La publicable sí puede ir en GitHub: la protegen las reglas del SQL.

### 6. Subir el cambio (y que los celulares lo vean)
Cada vez que cambies un archivo de la app:
1. En `app/index.html` cambia todos los `?v=1` por `?v=2` (luego `?v=3`, etc.).
2. En `app/sw.js` cambia `antoki-app-v1` por `antoki-app-v2` y los `?v=1` por `?v=2`.
3. Sube los archivos a GitHub. Commit corto, por ejemplo: `Antoki app v1.1: conecta Supabase`.

### 7. Probar
1. Abre la app → **Perfil → Ajustes**. Abajo debe decir **Conectado a la base de datos**.
2. **Entrar o crear cuenta** con tu correo → abre el enlace o escribe el código.
3. Reseña un platillo. En Supabase → **Table Editor → antoki_resenas** debe aparecer.
4. Para ver la demo aunque ya esté conectada: agrega `?demo=1` al final de la dirección.

---

## Parte C · Operar el día a día

**Agregar un restaurante real** (Table Editor → `antoki_restaurantes` → Insert row):
- `id`: en minúsculas y con guiones, por ejemplo `tacos-don-pepe`.
- `ciudad_id`: `morelia`. `lat` y `lng`: en Google Maps, clic derecho sobre el lugar → copia los números.
- `precio`: 1 = $, 2 = $$, 3 = $$$. `fundador`: true si es de los primeros 100.
- `horario` (0 = domingo … 6 = sábado). Ejemplo: abre de martes a domingo de 7 pm a 1:30 am:
  `[{"d":[2,3,4,5,6,0],"a":"19:00","c":"01:30"}]`
- `servicios`: `{llevar,tarjeta,terraza}` (opciones: llevar, domicilio, terraza, mascotas, estacionamiento, tarjeta, wifi, vegetariano).
- Luego sus platillos en `antoki_platillos` (con `restaurante_id` igual al `id` del restaurante y `categoria_id` como `tacos`, `cafe`, `michoacana`…).

**Pasar las reseñas del formulario con QR** (SQL Editor), una fila por reseña:
```sql
insert into public.antoki_resenas (platillo_id, calificacion, texto, etiquetas, origen, autor_nombre, creado)
values ('tacos-pastor-don-pepe', 5, 'Los mejores de la colonia', '{"Lo repetiría"}', 'formulario', 'Laura M.', '2027-01-20');
```
Se muestran con la nota “reseña recibida por formulario”.

**Reseñas de Google Maps:** no las copies a la app. Las condiciones de Google no lo permiten y además no serían reseñas por platillo. Mejor usa el QR y el formulario.

**Moderar:** en `antoki_reportes` ves los reportes. Una reseña con 3 reportes se oculta sola. Para volver a mostrarla:
```sql
update public.antoki_resenas set oculta = false where id = 'ID-DE-LA-RESEÑA';
update public.antoki_reportes set revisado = true where resena_id = 'ID-DE-LA-RESEÑA';
```

**Sugerencias de la gente:** en `antoki_sugerencias` (platillos o lugares que faltan).

**El día del lanzamiento** (para que la insignia Fundador sea solo de los primeros):
```sql
alter table public.antoki_perfiles alter column fundador set default false;
```

**Quitar la demo** cuando cargues lo real: corre `03_borrar_demo.sql`.
