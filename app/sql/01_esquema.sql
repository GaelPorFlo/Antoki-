-- ============================================================================
-- Antoki · 01 · Esquema de la app (fase 1: reseñas por platillo)
-- Cómo usarlo: Supabase → SQL Editor → New query → pega TODO este archivo → Run.
-- Se puede correr más de una vez sin romper nada.
-- Todas las tablas llevan el prefijo antoki_ y RLS activado.
-- ============================================================================

-- 0) Si corriste el SQL viejo del formulario de registro de restaurantes, esa tabla
--    también se llamaba antoki_restaurantes. La renombramos (no se borra nada).
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'antoki_restaurantes' and column_name = 'restaurante') then
    alter table public.antoki_restaurantes rename to antoki_registro_restaurantes;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 1) Catálogo: ciudades, categorías, restaurantes y platillos
-- ---------------------------------------------------------------------------
create table if not exists public.antoki_ciudades (
  id      text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  nombre  text not null,
  estado  text,
  activa  boolean not null default false,
  lat     double precision,
  lng     double precision,
  orden   int not null default 0
);

create table if not exists public.antoki_categorias (
  id       text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  nombre   text not null,
  emoji    text not null default '🍽️',
  color    text not null default 'crema' check (color in ('rosa','crema','verde','gris','azul')),
  momentos text[] not null default '{}',   -- madrugada, desayuno, comida, tarde, cena
  orden    int not null default 0
);

create table if not exists public.antoki_restaurantes (
  id          text primary key check (id ~ '^[a-z0-9-]{2,60}$'),
  ciudad_id   text not null references public.antoki_ciudades(id),
  nombre      text not null check (char_length(nombre) between 1 and 80),
  colonia     text,
  direccion   text,
  lat         double precision not null,
  lng         double precision not null,
  precio      smallint not null default 2 check (precio between 1 and 3),   -- $, $$, $$$
  fundador    boolean not null default false,
  emoji       text not null default '🍽️',
  horario     jsonb not null default '[]',   -- [{"d":[1,2,3],"a":"08:00","c":"14:00"}]  d: 0=domingo
  servicios   text[] not null default '{}',  -- llevar, domicilio, terraza, mascotas, estacionamiento, tarjeta, wifi, vegetariano
  descripcion text check (char_length(descripcion) <= 300),
  telefono    text,
  whatsapp    text,
  activo      boolean not null default true,
  demo        boolean not null default false,
  creado      timestamptz not null default now()
);

create table if not exists public.antoki_platillos (
  id             text primary key check (id ~ '^[a-z0-9-]{2,60}$'),
  restaurante_id text not null references public.antoki_restaurantes(id) on delete cascade,
  categoria_id   text not null references public.antoki_categorias(id),
  nombre         text not null check (char_length(nombre) between 1 and 80),
  precio         numeric(8,2),
  unidad         text default '',           -- 'c/u', 'kg' o vacío
  emoji          text not null default '🍽️',
  etiquetas      text[] not null default '{}',  -- vegetariano, picante, compartir
  descripcion    text check (char_length(descripcion) <= 300),
  activo         boolean not null default true,
  demo           boolean not null default false,
  creado         timestamptz not null default now()
);
create index if not exists antoki_platillos_rest_idx on public.antoki_platillos (restaurante_id);

-- ---------------------------------------------------------------------------
-- 2) Personas (perfil público: solo nombre y si es fundador; el correo se queda en Auth)
-- ---------------------------------------------------------------------------
create table if not exists public.antoki_perfiles (
  id       uuid primary key references auth.users(id) on delete cascade,
  nombre   text not null default 'Sin nombre' check (char_length(nombre) between 1 and 40),
  fundador boolean not null default true,   -- cámbialo a false el día del lanzamiento (ver PASOS)
  creado   timestamptz not null default now()
);

-- Crea el perfil automáticamente cuando alguien se registra.
create or replace function public.antoki_nuevo_perfil()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.antoki_perfiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists antoki_al_registrarse on auth.users;
create trigger antoki_al_registrarse after insert on auth.users
  for each row execute function public.antoki_nuevo_perfil();

-- ---------------------------------------------------------------------------
-- 3) Reseñas, reacciones, reportes, guardados y sugerencias
-- ---------------------------------------------------------------------------
create table if not exists public.antoki_resenas (
  id             uuid primary key default gen_random_uuid(),
  platillo_id    text not null references public.antoki_platillos(id) on delete cascade,
  usuario_id     uuid references public.antoki_perfiles(id) on delete cascade,  -- vacío en reseñas de demo o de formulario
  calificacion   smallint not null check (calificacion between 1 and 5),
  etiquetas      text[] not null default '{}' check (cardinality(etiquetas) <= 8),
  texto          text check (char_length(texto) <= 280),
  foto_url       text check (foto_url is null or foto_url ~ '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/antoki-fotos/'),
  origen         text not null default 'app' check (origen in ('app','formulario','demo')),
  autor_nombre   text check (char_length(autor_nombre) <= 40),   -- solo para demo/formulario
  autor_nivel    smallint check (autor_nivel between 0 and 5),     -- solo para demo/formulario
  autor_fundador boolean,                                           -- solo para demo/formulario
  acuerdo        int not null default 0,   -- contadores (los actualiza un trigger)
  encanta        int not null default 0,
  oculta         boolean not null default false,   -- se oculta sola con 3 reportes
  creado         timestamptz not null default now(),
  editado        timestamptz,
  unique (platillo_id, usuario_id),                -- una reseña por persona y platillo
  check (origen <> 'app' or usuario_id is not null)
);
create index if not exists antoki_resenas_platillo_idx on public.antoki_resenas (platillo_id);
create index if not exists antoki_resenas_usuario_idx on public.antoki_resenas (usuario_id);

create table if not exists public.antoki_reacciones (
  resena_id  uuid not null references public.antoki_resenas(id) on delete cascade,
  usuario_id uuid not null references public.antoki_perfiles(id) on delete cascade,
  tipo       text not null check (tipo in ('acuerdo','encanta')),
  creado     timestamptz not null default now(),
  primary key (resena_id, usuario_id, tipo)
);

create table if not exists public.antoki_reportes (
  id         bigint generated always as identity primary key,
  resena_id  uuid not null references public.antoki_resenas(id) on delete cascade,
  usuario_id uuid not null references public.antoki_perfiles(id) on delete cascade,
  motivo     text not null check (char_length(motivo) <= 60),
  creado     timestamptz not null default now(),
  revisado   boolean not null default false,
  unique (resena_id, usuario_id)
);

create table if not exists public.antoki_guardados (
  usuario_id uuid not null references public.antoki_perfiles(id) on delete cascade,
  clave      text not null check (clave ~ '^[pr]:[a-z0-9-]{2,60}$'),   -- p:platillo o r:restaurante
  creado     timestamptz not null default now(),
  primary key (usuario_id, clave)
);

create table if not exists public.antoki_sugerencias (
  id          bigint generated always as identity primary key,
  platillo    text not null check (char_length(platillo) between 1 and 80),
  restaurante text not null check (char_length(restaurante) between 1 and 80),
  nota        text check (char_length(nota) <= 200),
  usuario_id  uuid references public.antoki_perfiles(id) on delete set null,
  estado      text not null default 'nueva' check (estado in ('nueva','agregada','descartada')),
  creado      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 4) Reglas automáticas (triggers)
-- ---------------------------------------------------------------------------
-- Antes de guardar una reseña: máximo 30 por día por persona, y marca la fecha de edición.
create or replace function public.antoki_antes_de_resena()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.origen = 'app' then
    if (select count(*) from public.antoki_resenas
        where usuario_id = new.usuario_id and creado > now() - interval '1 day') >= 30 then
      raise exception 'Llegaste al límite de reseñas por hoy';
    end if;
  end if;
  if tg_op = 'UPDATE' and (new.calificacion, new.etiquetas, coalesce(new.texto, ''), coalesce(new.foto_url, ''))
                        is distinct from (old.calificacion, old.etiquetas, coalesce(old.texto, ''), coalesce(old.foto_url, '')) then
    new.editado := now();
  end if;
  return new;
end $$;
drop trigger if exists antoki_antes_de_resena on public.antoki_resenas;
create trigger antoki_antes_de_resena before insert or update on public.antoki_resenas
  for each row execute function public.antoki_antes_de_resena();

-- Reacciones: no a tu propia reseña, y actualiza los contadores.
create or replace function public.antoki_reaccion_validar()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.antoki_resenas where id = new.resena_id and usuario_id = new.usuario_id) then
    raise exception 'No puedes reaccionar a tu propia reseña';
  end if;
  return new;
end $$;
drop trigger if exists antoki_reaccion_antes on public.antoki_reacciones;
create trigger antoki_reaccion_antes before insert on public.antoki_reacciones
  for each row execute function public.antoki_reaccion_validar();

create or replace function public.antoki_reaccion_contar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  fila public.antoki_reacciones;
  paso int;
begin
  if tg_op = 'INSERT' then fila := new; paso := 1; else fila := old; paso := -1; end if;
  update public.antoki_resenas set
    acuerdo = greatest(0, acuerdo + case when fila.tipo = 'acuerdo' then paso else 0 end),
    encanta = greatest(0, encanta + case when fila.tipo = 'encanta' then paso else 0 end)
  where id = fila.resena_id;
  return null;
end $$;
drop trigger if exists antoki_reaccion_cambio on public.antoki_reacciones;
create trigger antoki_reaccion_cambio after insert or delete on public.antoki_reacciones
  for each row execute function public.antoki_reaccion_contar();

-- Con 3 reportes de personas distintas, la reseña se oculta hasta que la revises.
create or replace function public.antoki_reporte_nuevo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.antoki_reportes where resena_id = new.resena_id and not revisado) >= 3 then
    update public.antoki_resenas set oculta = true where id = new.resena_id;
  end if;
  return null;
end $$;
drop trigger if exists antoki_reporte_nuevo on public.antoki_reportes;
create trigger antoki_reporte_nuevo after insert on public.antoki_reportes
  for each row execute function public.antoki_reporte_nuevo();

-- ---------------------------------------------------------------------------
-- 5) Seguridad: RLS + permisos por columna
-- ---------------------------------------------------------------------------
alter table public.antoki_ciudades     enable row level security;
alter table public.antoki_categorias   enable row level security;
alter table public.antoki_restaurantes enable row level security;
alter table public.antoki_platillos    enable row level security;
alter table public.antoki_perfiles     enable row level security;
alter table public.antoki_resenas      enable row level security;
alter table public.antoki_reacciones   enable row level security;
alter table public.antoki_reportes     enable row level security;
alter table public.antoki_guardados    enable row level security;
alter table public.antoki_sugerencias  enable row level security;

-- Quitamos los permisos que Supabase da por defecto y damos solo los necesarios.
revoke all on public.antoki_ciudades, public.antoki_categorias, public.antoki_restaurantes, public.antoki_platillos,
  public.antoki_perfiles, public.antoki_resenas, public.antoki_reacciones, public.antoki_reportes,
  public.antoki_guardados, public.antoki_sugerencias from anon, authenticated;

grant select on public.antoki_ciudades, public.antoki_categorias, public.antoki_restaurantes, public.antoki_platillos,
  public.antoki_perfiles, public.antoki_resenas to anon, authenticated;
grant update (nombre) on public.antoki_perfiles to authenticated;
grant insert (platillo_id, usuario_id, calificacion, etiquetas, texto, foto_url) on public.antoki_resenas to authenticated;
grant update (calificacion, etiquetas, texto, foto_url) on public.antoki_resenas to authenticated;
grant delete on public.antoki_resenas to authenticated;
grant select, insert (resena_id, usuario_id, tipo), delete on public.antoki_reacciones to authenticated;
grant insert (resena_id, usuario_id, motivo) on public.antoki_reportes to authenticated;
grant select, insert (usuario_id, clave), delete on public.antoki_guardados to authenticated;
grant insert (platillo, restaurante, nota, usuario_id) on public.antoki_sugerencias to anon, authenticated;

-- Políticas (quién puede ver o cambiar qué filas)
drop policy if exists antoki_ver on public.antoki_ciudades;
create policy antoki_ver on public.antoki_ciudades for select to anon, authenticated using (true);
drop policy if exists antoki_ver on public.antoki_categorias;
create policy antoki_ver on public.antoki_categorias for select to anon, authenticated using (true);
drop policy if exists antoki_ver on public.antoki_restaurantes;
create policy antoki_ver on public.antoki_restaurantes for select to anon, authenticated using (activo);
drop policy if exists antoki_ver on public.antoki_platillos;
create policy antoki_ver on public.antoki_platillos for select to anon, authenticated using (activo);

drop policy if exists antoki_ver on public.antoki_perfiles;
create policy antoki_ver on public.antoki_perfiles for select to anon, authenticated using (true);
drop policy if exists antoki_editar_mio on public.antoki_perfiles;
create policy antoki_editar_mio on public.antoki_perfiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists antoki_ver on public.antoki_resenas;
create policy antoki_ver on public.antoki_resenas for select to anon, authenticated
  using (not oculta or usuario_id = (select auth.uid()));
drop policy if exists antoki_crear_mia on public.antoki_resenas;
create policy antoki_crear_mia on public.antoki_resenas for insert to authenticated
  with check (usuario_id = (select auth.uid()) and origen = 'app');
drop policy if exists antoki_editar_mia on public.antoki_resenas;
create policy antoki_editar_mia on public.antoki_resenas for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
drop policy if exists antoki_borrar_mia on public.antoki_resenas;
create policy antoki_borrar_mia on public.antoki_resenas for delete to authenticated
  using (usuario_id = (select auth.uid()));

drop policy if exists antoki_mias on public.antoki_reacciones;
create policy antoki_mias on public.antoki_reacciones for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

drop policy if exists antoki_reportar on public.antoki_reportes;
create policy antoki_reportar on public.antoki_reportes for insert to authenticated
  with check (usuario_id = (select auth.uid()));

drop policy if exists antoki_mios on public.antoki_guardados;
create policy antoki_mios on public.antoki_guardados for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

drop policy if exists antoki_sugerir on public.antoki_sugerencias;
create policy antoki_sugerir on public.antoki_sugerencias for insert to anon, authenticated
  with check (usuario_id is null or usuario_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 6) Vistas que lee la app (respetan RLS: security_invoker)
-- ---------------------------------------------------------------------------
create or replace function public.antoki_nivel(puntos bigint)
returns smallint language sql immutable as $$
  select case when puntos >= 1000 then 5 when puntos >= 400 then 4 when puntos >= 150 then 3
              when puntos >= 50 then 2 when puntos >= 10 then 1 else 0 end::smallint
$$;

create or replace view public.antoki_platillos_stats with (security_invoker = true) as
select platillo_id,
       count(*)::int                                                as total,
       round(avg(calificacion)::numeric, 3)                         as promedio,
       count(*) filter (where 'Lo repetiría' = any (etiquetas))::int as repetiria,
       count(*) filter (where calificacion = 1)::int as c1,
       count(*) filter (where calificacion = 2)::int as c2,
       count(*) filter (where calificacion = 3)::int as c3,
       count(*) filter (where calificacion = 4)::int as c4,
       count(*) filter (where calificacion = 5)::int as c5
from public.antoki_resenas
where not oculta
group by platillo_id;

create or replace view public.antoki_perfil_stats with (security_invoker = true) as
select usuario_id, count(*)::int as resenas, coalesce(sum(acuerdo), 0)::int as acuerdo, coalesce(sum(encanta), 0)::int as encanta
from public.antoki_resenas
where usuario_id is not null
group by usuario_id;

create or replace view public.antoki_resenas_v with (security_invoker = true) as
select r.id, r.platillo_id, r.usuario_id, r.calificacion, r.etiquetas, r.texto, r.foto_url, r.origen,
       r.acuerdo, r.encanta, r.creado, r.editado,
       coalesce(p.nombre, r.autor_nombre, 'Anónimo')                                    as autor_nombre,
       coalesce(case when s.usuario_id is not null then public.antoki_nivel(s.resenas * 10 + s.acuerdo) end, r.autor_nivel, 0) as autor_nivel,
       coalesce(p.fundador, r.autor_fundador, false)                                    as autor_fundador
from public.antoki_resenas r
left join public.antoki_perfiles p on p.id = r.usuario_id
left join public.antoki_perfil_stats s on s.usuario_id = r.usuario_id;

grant select on public.antoki_platillos_stats, public.antoki_perfil_stats, public.antoki_resenas_v to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7) Fotos de reseñas (Storage): carpeta pública, cada quien sube solo a la suya
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('antoki-fotos', 'antoki-fotos', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists antoki_fotos_subir on storage.objects;
create policy antoki_fotos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'antoki-fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists antoki_fotos_borrar on storage.objects;
create policy antoki_fotos_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'antoki-fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- 8) Datos base (no son demo): ciudades y categorías
-- ---------------------------------------------------------------------------
insert into public.antoki_ciudades (id, nombre, estado, activa, lat, lng, orden) values
  ('morelia', 'Morelia', 'Michoacán', true, 19.7026, -101.1923, 1),
  ('uruapan', 'Uruapan', 'Michoacán', false, null, null, 2),
  ('queretaro', 'Querétaro', 'Querétaro', false, null, null, 3),
  ('guadalajara', 'Guadalajara', 'Jalisco', false, null, null, 4),
  ('cdmx', 'Ciudad de México', 'CDMX', false, null, null, 5)
on conflict (id) do update set nombre = excluded.nombre, estado = excluded.estado, activa = excluded.activa,
  lat = excluded.lat, lng = excluded.lng, orden = excluded.orden;

insert into public.antoki_categorias (id, nombre, emoji, color, momentos, orden) values
  ('tacos', 'Tacos', '🌮', 'rosa', '{comida,cena,madrugada}', 1),
  ('carnitas', 'Carnitas', '🐖', 'crema', '{desayuno,comida}', 2),
  ('michoacana', 'Michoacana', '🫔', 'verde', '{desayuno,comida,cena}', 3),
  ('desayunos', 'Desayunos', '🥞', 'crema', '{desayuno}', 4),
  ('cafe', 'Café', '☕', 'gris', '{desayuno,tarde}', 5),
  ('hamburguesas', 'Hamburguesas', '🍔', 'crema', '{comida,cena,madrugada}', 6),
  ('pizza', 'Pizza', '🍕', 'rosa', '{comida,cena}', 7),
  ('sushi', 'Sushi', '🍣', 'gris', '{comida,cena}', 8),
  ('asiatica', 'Ramen y asiática', '🍜', 'crema', '{comida,cena}', 9),
  ('mariscos', 'Mariscos', '🦐', 'azul', '{comida}', 10),
  ('birria', 'Birria y pozole', '🍲', 'rosa', '{desayuno,comida,cena}', 11),
  ('antojitos', 'Antojitos', '🌭', 'crema', '{cena,madrugada,tarde}', 12),
  ('ligero', 'Algo ligero', '🥗', 'verde', '{desayuno,comida,tarde}', 13),
  ('postres', 'Postres y nieves', '🍨', 'rosa', '{tarde,comida,cena}', 14)
on conflict (id) do update set nombre = excluded.nombre, emoji = excluded.emoji, color = excluded.color,
  momentos = excluded.momentos, orden = excluded.orden;

-- Listo. Siguiente: 02_datos_demo.sql (opcional) para cargar los restaurantes de ejemplo.
