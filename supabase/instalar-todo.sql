-- =====================================================================
-- GymApp · instalacion completa
-- =====================================================================
-- ARCHIVO GENERADO. No editar a mano.
--   generar con: node scripts/armar-sql-completo.mjs
--
-- Son las 5 migraciones de supabase/migrations/ una atras de otra, en
-- orden. Copiar todo esto y pegarlo en el SQL Editor de Supabase, en una
-- sola corrida. Sirve para instalar desde el celular, sin computadora.
--
-- Es idempotente: se puede volver a correr sin duplicar nada.
--
-- DESPUES DE CORRER ESTO, un paso que no es opcional: en
-- Project Settings -> API -> Exposed schemas, agregar `gymapp` a la
-- lista. Si no, la app recibe 404 en todo.
-- =====================================================================

-- =====================================================================
-- 0001_schema.sql
-- =====================================================================

-- =====================================================================
-- GymApp · 0001 · Schema base
-- =====================================================================
-- Todas las tablas viven en el schema `gymapp`, no en `public`: la app
-- tiene que poder instalarse en un proyecto de Supabase que ya se este
-- usando para otra cosa, sin tocarle nada.
--
-- Despues de correr esto hay que agregar `gymapp` a los schemas
-- expuestos por la API: Project Settings -> API -> Exposed schemas.
--
-- Los ids son uuid generados por el cliente (para poder escribir offline
-- y sincronizar despues) o por la base si el cliente no manda ninguno.
-- =====================================================================

create extension if not exists "pgcrypto";

-- Todo vive en su propio schema, no en `public`. Asi la app puede
-- convivir con cualquier otra cosa que ya tenga el proyecto sin
-- pisarle una tabla ni chocarle un nombre.
create schema if not exists gymapp;

grant usage on schema gymapp to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------
create table if not exists gymapp.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  nombre            text,
  altura_cm         int,
  meta_kcal         int     not null default 2800,
  meta_proteina_g   int     not null default 140,
  meta_agua_ml      int     not null default 3250,
  meta_creatina_g   int     not null default 5,
  descanso_seg      int     not null default 120,
  created_at        timestamptz not null default now()
);

comment on column gymapp.profiles.descanso_seg is
  'Descanso por defecto entre series, en segundos. Se puede pisar por ejercicio.';

-- ---------------------------------------------------------------------
-- ejercicios · user_id null = catalogo publico
-- ---------------------------------------------------------------------
create table if not exists gymapp.ejercicios (
  id              uuid primary key default gen_random_uuid(),
  nombre          text not null,
  grupo_muscular  text,
  equipamiento    text,
  imagen_url      text,
  video_url       text,
  user_id         uuid references auth.users (id) on delete cascade,
  created_at      timestamptz not null default now()
);

create index if not exists ejercicios_user_id_idx on gymapp.ejercicios (user_id);
create index if not exists ejercicios_grupo_idx   on gymapp.ejercicios (grupo_muscular);
create index if not exists ejercicios_nombre_idx  on gymapp.ejercicios (lower(nombre));
-- El catalogo publico no puede tener nombres repetidos: hace que el seed
-- sea idempotente y evita duplicados al re-sembrar.
create unique index if not exists ejercicios_catalogo_nombre_key
  on gymapp.ejercicios (lower(nombre)) where user_id is null;

-- ---------------------------------------------------------------------
-- rutinas
-- ---------------------------------------------------------------------
create table if not exists gymapp.rutinas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  nombre      text not null,
  orden       int  not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists rutinas_user_orden_idx on gymapp.rutinas (user_id, orden);

-- ---------------------------------------------------------------------
-- rutina_ejercicios
-- ---------------------------------------------------------------------
create table if not exists gymapp.rutina_ejercicios (
  id                uuid primary key default gen_random_uuid(),
  rutina_id         uuid not null references gymapp.rutinas (id) on delete cascade,
  ejercicio_id      uuid not null references gymapp.ejercicios (id) on delete restrict,
  orden             int  not null default 0,
  series_objetivo   int  not null default 3,
  reps_min          int  not null default 8,
  reps_max          int  not null default 12,
  descanso_seg      int
);

create index if not exists rutina_ejercicios_rutina_idx on gymapp.rutina_ejercicios (rutina_id, orden);

-- ---------------------------------------------------------------------
-- sesiones
-- ---------------------------------------------------------------------
create table if not exists gymapp.sesiones (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  rutina_id   uuid references gymapp.rutinas (id) on delete set null,
  fecha       date not null default (now() at time zone 'utc')::date,
  inicio      timestamptz not null default now(),
  fin         timestamptz,
  notas       text
);

create index if not exists sesiones_user_fecha_idx on gymapp.sesiones (user_id, fecha desc);

-- ---------------------------------------------------------------------
-- series
-- ---------------------------------------------------------------------
create table if not exists gymapp.series (
  id            uuid primary key default gen_random_uuid(),
  sesion_id     uuid not null references gymapp.sesiones (id) on delete cascade,
  ejercicio_id  uuid not null references gymapp.ejercicios (id) on delete restrict,
  numero        int  not null,
  peso_kg       numeric(6,2) not null default 0,
  reps          int  not null default 0,
  rir           int,
  nota          text,
  created_at    timestamptz not null default now()
);

create index if not exists series_sesion_idx    on gymapp.series (sesion_id);
create index if not exists series_ejercicio_idx on gymapp.series (ejercicio_id, created_at desc);

-- ---------------------------------------------------------------------
-- alimentos · user_id null = catalogo publico
-- ---------------------------------------------------------------------
create table if not exists gymapp.alimentos (
  id            uuid primary key default gen_random_uuid(),
  nombre        text not null,
  porcion_desc  text not null default '100 g',
  kcal          int  not null default 0,
  proteina_g    numeric(6,2) not null default 0,
  carbos_g      numeric(6,2) not null default 0,
  grasa_g       numeric(6,2) not null default 0,
  user_id       uuid references auth.users (id) on delete cascade,
  created_at    timestamptz not null default now()
);

create index if not exists alimentos_user_id_idx on gymapp.alimentos (user_id);
create index if not exists alimentos_nombre_idx  on gymapp.alimentos (lower(nombre));
create unique index if not exists alimentos_catalogo_nombre_key
  on gymapp.alimentos (lower(nombre)) where user_id is null;

-- ---------------------------------------------------------------------
-- registros_comida
-- ---------------------------------------------------------------------
create table if not exists gymapp.registros_comida (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  fecha        date not null,
  momento      text not null,
  alimento_id  uuid not null references gymapp.alimentos (id) on delete restrict,
  cantidad     numeric(6,2) not null default 1,
  created_at   timestamptz not null default now(),
  constraint registros_comida_momento_check check (
    momento in ('desayuno','media_manana','almuerzo','merienda','cena','colacion')
  )
);

create index if not exists registros_comida_user_fecha_idx
  on gymapp.registros_comida (user_id, fecha desc);

-- ---------------------------------------------------------------------
-- registros_diarios · una fila por usuario y por dia
-- ---------------------------------------------------------------------
create table if not exists gymapp.registros_diarios (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  fecha              date not null,
  agua_ml            int not null default 0,
  creatina_g         numeric(5,2) not null default 0,
  creatina_hora      time,
  proteina_scoops    int not null default 0,
  peso_corporal_kg   numeric(5,2),
  created_at         timestamptz not null default now(),
  constraint registros_diarios_user_fecha_key unique (user_id, fecha)
);

create index if not exists registros_diarios_user_fecha_idx
  on gymapp.registros_diarios (user_id, fecha desc);

-- ---------------------------------------------------------------------
-- Alta automatica de profile al registrarse
-- ---------------------------------------------------------------------
create or replace function gymapp.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into gymapp.profiles (id, nombre)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'nombre',
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(new.email, '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Ojo: auth.users es del proyecto entero, no nuestra. El nombre lleva
-- prefijo a proposito: `on_auth_user_created` es el que usan todos los
-- ejemplos de Supabase y borrarlo romperia la otra app del proyecto.
drop trigger if exists gymapp_on_auth_user_created on auth.users;
create trigger gymapp_on_auth_user_created
  after insert on auth.users
  for each row execute function gymapp.handle_new_user();

-- =====================================================================
-- 0002_rls.sql
-- =====================================================================

-- =====================================================================
-- GymApp · 0002 · Row Level Security
-- =====================================================================
-- Regla general: cada usuario ve y toca unicamente sus filas.
-- Excepcion: `ejercicios` y `alimentos` con user_id null son catalogo
-- publico de solo lectura para todos los usuarios autenticados.
-- "Publico" es dentro de la app: sigue haciendo falta estar logueado.
-- No hay roles ni permisos especiales: todos son usuarios comunes.
-- =====================================================================

alter table gymapp.profiles          enable row level security;
alter table gymapp.ejercicios        enable row level security;
alter table gymapp.rutinas           enable row level security;
alter table gymapp.rutina_ejercicios enable row level security;
alter table gymapp.sesiones          enable row level security;
alter table gymapp.series            enable row level security;
alter table gymapp.alimentos         enable row level security;
alter table gymapp.registros_comida  enable row level security;
alter table gymapp.registros_diarios enable row level security;

-- ---------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------
drop policy if exists "profiles_select_propio" on gymapp.profiles;
create policy "profiles_select_propio" on gymapp.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists "profiles_insert_propio" on gymapp.profiles;
create policy "profiles_insert_propio" on gymapp.profiles
  for insert to authenticated with check (id = auth.uid());

drop policy if exists "profiles_update_propio" on gymapp.profiles;
create policy "profiles_update_propio" on gymapp.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ---------------------------------------------------------------------
-- ejercicios · catalogo publico + propios
-- ---------------------------------------------------------------------
drop policy if exists "ejercicios_select_catalogo_o_propio" on gymapp.ejercicios;
create policy "ejercicios_select_catalogo_o_propio" on gymapp.ejercicios
  for select to authenticated using (user_id is null or user_id = auth.uid());

drop policy if exists "ejercicios_insert_propio" on gymapp.ejercicios;
create policy "ejercicios_insert_propio" on gymapp.ejercicios
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "ejercicios_update_propio" on gymapp.ejercicios;
create policy "ejercicios_update_propio" on gymapp.ejercicios
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "ejercicios_delete_propio" on gymapp.ejercicios;
create policy "ejercicios_delete_propio" on gymapp.ejercicios
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- rutinas
-- ---------------------------------------------------------------------
drop policy if exists "rutinas_todo_propio" on gymapp.rutinas;
create policy "rutinas_todo_propio" on gymapp.rutinas
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- rutina_ejercicios · se hereda del dueño de la rutina
-- ---------------------------------------------------------------------
drop policy if exists "rutina_ejercicios_todo_propio" on gymapp.rutina_ejercicios;
create policy "rutina_ejercicios_todo_propio" on gymapp.rutina_ejercicios
  for all to authenticated
  using (
    exists (
      select 1 from gymapp.rutinas r
      where r.id = rutina_ejercicios.rutina_id and r.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from gymapp.rutinas r
      where r.id = rutina_ejercicios.rutina_id and r.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------
-- sesiones
-- ---------------------------------------------------------------------
drop policy if exists "sesiones_todo_propio" on gymapp.sesiones;
create policy "sesiones_todo_propio" on gymapp.sesiones
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- series · se hereda del dueño de la sesion
-- ---------------------------------------------------------------------
drop policy if exists "series_todo_propio" on gymapp.series;
create policy "series_todo_propio" on gymapp.series
  for all to authenticated
  using (
    exists (
      select 1 from gymapp.sesiones s
      where s.id = series.sesion_id and s.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from gymapp.sesiones s
      where s.id = series.sesion_id and s.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------
-- alimentos · catalogo publico + propios
-- ---------------------------------------------------------------------
drop policy if exists "alimentos_select_catalogo_o_propio" on gymapp.alimentos;
create policy "alimentos_select_catalogo_o_propio" on gymapp.alimentos
  for select to authenticated using (user_id is null or user_id = auth.uid());

drop policy if exists "alimentos_insert_propio" on gymapp.alimentos;
create policy "alimentos_insert_propio" on gymapp.alimentos
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "alimentos_update_propio" on gymapp.alimentos;
create policy "alimentos_update_propio" on gymapp.alimentos
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "alimentos_delete_propio" on gymapp.alimentos;
create policy "alimentos_delete_propio" on gymapp.alimentos
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- registros_comida
-- ---------------------------------------------------------------------
drop policy if exists "registros_comida_todo_propio" on gymapp.registros_comida;
create policy "registros_comida_todo_propio" on gymapp.registros_comida
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- registros_diarios
-- ---------------------------------------------------------------------
drop policy if exists "registros_diarios_todo_propio" on gymapp.registros_diarios;
create policy "registros_diarios_todo_propio" on gymapp.registros_diarios
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- Vista de ayuda: ultimo peso levantado por ejercicio.
-- Sirve para precargar el campo kg en la pantalla de registro de series.
-- Respeta RLS porque `series` y `sesiones` la tienen activa
-- (security_invoker).
-- ---------------------------------------------------------------------
drop view if exists gymapp.ultimos_pesos;
create view gymapp.ultimos_pesos
with (security_invoker = true)
as
select distinct on (s.user_id, se.ejercicio_id)
  s.user_id,
  se.ejercicio_id,
  se.peso_kg,
  se.reps,
  s.fecha
from gymapp.series se
join gymapp.sesiones s on s.id = se.sesion_id
order by s.user_id, se.ejercicio_id, s.fecha desc, se.created_at desc;

-- ---------------------------------------------------------------------
-- Vista de ayuda: mejor serie historica por ejercicio (record por peso).
-- ---------------------------------------------------------------------
drop view if exists gymapp.records_ejercicio;
create view gymapp.records_ejercicio
with (security_invoker = true)
as
select
  s.user_id,
  se.ejercicio_id,
  max(se.peso_kg)                                      as peso_max,
  max(se.peso_kg * (1 + se.reps::numeric / 30))        as e1rm_max
from gymapp.series se
join gymapp.sesiones s on s.id = se.sesion_id
where se.reps > 0
group by s.user_id, se.ejercicio_id;

-- ---------------------------------------------------------------------
-- Permisos explicitos. Supabase ya suele dejar los defaults puestos,
-- pero dejarlo escrito hace que la migracion sea reproducible en
-- cualquier proyecto. RLS sigue siendo lo que filtra las filas.
-- ---------------------------------------------------------------------
grant select, insert, update, delete on all tables in schema gymapp to authenticated;
grant select on gymapp.ultimos_pesos, gymapp.records_ejercicio to authenticated;

-- El rol anonimo no necesita tocar nada nuestro: todo pasa por login.
revoke all on all tables in schema gymapp from anon;

-- =====================================================================
-- 0003_storage.sql
-- =====================================================================

-- =====================================================================
-- GymApp · 0003 · Bucket de imagenes de ejercicios
-- =====================================================================
-- Bucket publico de solo lectura. Lo escribe unicamente el script de
-- carga (scripts/subir-imagenes.mjs) con la service role key.
-- El nombre lleva prefijo porque los buckets son del proyecto entero:
-- un `ejercicios` pelado podria chocar con otra app.
-- Se saltea si el schema `storage` no existe (Postgres pelado en tests).
-- =====================================================================

do $$
begin
  if not exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    raise notice 'schema storage ausente: se saltea 0003 (no estas en Supabase)';
    return;
  end if;

  insert into storage.buckets (id, name, public)
  values ('gymapp-ejercicios', 'gymapp-ejercicios', true)
  on conflict (id) do update set public = true;

  drop policy if exists "gymapp_ejercicios_lectura_publica" on storage.objects;
  create policy "gymapp_ejercicios_lectura_publica" on storage.objects
    for select using (bucket_id = 'gymapp-ejercicios');
end
$$;

-- =====================================================================
-- 0004_seed_alimentos.sql
-- =====================================================================

-- =====================================================================
-- GymApp · 0004 · Catalogo de alimentos (user_id null = publico)
-- =====================================================================
-- Alimentos argentinos con medidas caseras. Los valores son promedios
-- de tabla, redondeados para que sirvan de referencia rapida: la idea
-- es cargar rapido, no hacer bromatologia.
-- Idempotente: `on conflict do nothing` contra alimentos_catalogo_nombre_key.
-- =====================================================================

insert into gymapp.alimentos (nombre, porcion_desc, kcal, proteina_g, carbos_g, grasa_g, user_id) values
-- Huevos y lacteos ---------------------------------------------------
  ('Huevo',                    '1 unidad',   78,  6.3,  0.6,  5.3, null),
  ('Clara de huevo',           '1 unidad',   17,  3.6,  0.2,  0.0, null),
  ('Huevo frito',              '1 unidad',  110,  6.5,  0.5,  9.0, null),
  ('Leche entera',             '1 taza',    155,  8.0, 12.0,  8.0, null),
  ('Leche descremada',         '1 taza',     90,  8.5, 12.0,  0.5, null),
  ('Leche chocolatada',        '1 taza',    190,  8.0, 26.0,  5.0, null),
  ('Yogur griego',             '200 g',     190, 18.0,  8.0,  9.0, null),
  ('Yogur entero',             '1 pote',    120,  6.0, 12.0,  5.0, null),
  ('Yogur bebible',            '1 botellita', 130, 5.0, 20.0,  2.5, null),
  ('Queso port salut',         '50 g',      175, 11.0,  1.0, 14.0, null),
  ('Queso cremoso',            '50 g',      165, 11.0,  1.0, 13.0, null),
  ('Muzzarella',               '50 g',      140, 11.0,  1.5, 10.0, null),
  ('Queso untable',            '2 cucharadas', 90, 3.0,  2.0,  8.0, null),
  ('Queso rallado',            '1 cucharada', 25, 2.0,  0.2,  1.8, null),
  ('Ricota',                   '100 g',     130, 11.0,  3.0,  8.0, null),
  ('Manteca',                  '1 cucharada', 100, 0.1, 0.0, 11.0, null),
-- Panificados y cereales ---------------------------------------------
  ('Avena',                    '40 g',      150,  5.5, 27.0,  3.0, null),
  ('Pan lactal',               '2 fetas',   160,  5.0, 30.0,  2.0, null),
  ('Pan lactal integral',      '2 fetas',   150,  7.0, 26.0,  2.5, null),
  ('Pan francés',              'medio',     180,  6.0, 36.0,  1.0, null),
  ('Pan de hamburguesa',       '1 unidad',  150,  5.0, 27.0,  2.5, null),
  ('Tostadas de arroz',        '2 unidades', 60,  1.2, 12.0,  0.5, null),
  ('Galletitas de agua',       '6 unidades', 130, 3.0, 22.0,  3.5, null),
  ('Galletitas dulces',        '3 unidades', 150, 2.0, 22.0,  6.0, null),
  ('Medialunas',               '2 unidades', 380, 7.0, 45.0, 19.0, null),
  ('Arroz cocido',             '1 taza',    205,  4.3, 45.0,  0.4, null),
  ('Arroz integral cocido',    '1 taza',    215,  5.0, 45.0,  1.8, null),
  ('Fideos cocidos',           '1 taza',    220,  8.0, 43.0,  1.3, null),
  ('Ñoquis cocidos',           '1 taza',    250,  7.0, 48.0,  2.5, null),
  ('Polenta cocida',           '1 taza',    145,  3.0, 31.0,  0.6, null),
  ('Quinoa cocida',            '1 taza',    220,  8.0, 39.0,  3.5, null),
  ('Harina de trigo',          '100 g',     360, 10.0, 74.0,  1.0, null),
-- Carnes y pescados --------------------------------------------------
  ('Carne vacuna magra',       '100 g',     175, 26.0,  0.0,  8.0, null),
  ('Asado de tira',            '100 g',     290, 22.0,  0.0, 22.0, null),
  ('Vacío',                    '100 g',     250, 24.0,  0.0, 17.0, null),
  ('Bife de chorizo',          '100 g',     240, 25.0,  0.0, 15.0, null),
  ('Carne picada común',       '100 g',     240, 20.0,  0.0, 18.0, null),
  ('Milanesa de carne',        '1 unidad',  320, 25.0, 20.0, 15.0, null),
  ('Milanesa de pollo',        '1 unidad',  280, 27.0, 18.0, 12.0, null),
  ('Milanesa de soja',         '1 unidad',  180, 12.0, 15.0,  8.0, null),
  ('Hamburguesa casera',       '1 unidad',  250, 20.0,  3.0, 18.0, null),
  ('Pollo, pechuga',           '100 g',     165, 23.0,  0.0,  7.0, null),
  ('Pollo, muslo',             '100 g',     210, 20.0,  0.0, 14.0, null),
  ('Chorizo',                  '1 unidad',  330, 15.0,  2.0, 29.0, null),
  ('Morcilla',                 '1 unidad',  350, 14.0,  4.0, 30.0, null),
  ('Panceta',                  '2 fetas',    90,  6.0,  0.0,  7.0, null),
  ('Jamón cocido',             '2 fetas',    60,  8.0,  1.0,  3.0, null),
  ('Atún al natural',          '1 lata',    110, 26.0,  0.0,  1.0, null),
  ('Atún en aceite',           '1 lata',    190, 25.0,  0.0, 10.0, null),
  ('Merluza',                  '100 g',      90, 18.0,  0.0,  1.5, null),
  ('Salmón',                   '100 g',     200, 20.0,  0.0, 13.0, null),
  ('Camarones',                '100 g',     100, 20.0,  0.0,  1.5, null),
  ('Tofu',                     '100 g',     145, 15.0,  4.0,  9.0, null),
-- Legumbres, verduras y papas ----------------------------------------
  ('Lentejas cocidas',         '1 taza',    230, 18.0, 40.0,  0.8, null),
  ('Porotos cocidos',          '1 taza',    240, 15.0, 45.0,  1.0, null),
  ('Garbanzos cocidos',        '1 taza',    270, 15.0, 45.0,  4.0, null),
  ('Arvejas',                  '1 taza',    120,  8.0, 21.0,  0.4, null),
  ('Papa hervida',             '1 mediana', 130,  3.0, 30.0,  0.2, null),
  ('Puré de papa',             '1 taza',    210,  4.0, 35.0,  6.0, null),
  ('Papas fritas',             '1 porción', 320,  4.0, 40.0, 16.0, null),
  ('Batata hervida',           '1 mediana', 130,  2.0, 30.0,  0.2, null),
  ('Choclo',                   '1 unidad',  100,  3.5, 22.0,  1.5, null),
  ('Zapallo',                  '1 taza',     50,  1.5, 12.0,  0.2, null),
  ('Tomate',                   '1 unidad',   25,  1.2,  5.0,  0.2, null),
  ('Zanahoria',                '1 unidad',   30,  0.7,  7.0,  0.2, null),
  ('Brócoli',                  '1 taza',     35,  3.0,  6.0,  0.4, null),
  ('Ensalada mixta',           '1 plato',    60,  2.0,  8.0,  2.0, null),
-- Frutas y frutos secos ----------------------------------------------
  ('Banana',                   '1 unidad',  105,  1.3, 27.0,  0.4, null),
  ('Manzana',                  '1 unidad',   80,  0.4, 21.0,  0.3, null),
  ('Naranja',                  '1 unidad',   65,  1.2, 16.0,  0.2, null),
  ('Mandarina',                '1 unidad',   45,  0.7, 11.0,  0.2, null),
  ('Pera',                     '1 unidad',  100,  0.6, 27.0,  0.2, null),
  ('Durazno',                  '1 unidad',   60,  1.4, 14.0,  0.4, null),
  ('Uvas',                     '1 taza',    105,  1.1, 27.0,  0.2, null),
  ('Frutillas',                '1 taza',     50,  1.0, 12.0,  0.5, null),
  ('Kiwi',                     '1 unidad',   45,  0.8, 11.0,  0.4, null),
  ('Palta',                    'media',     120,  1.5,  6.0, 11.0, null),
  ('Maní',                     '30 g',      175,  8.0,  5.0, 15.0, null),
  ('Almendras',                '30 g',      175,  6.0,  6.0, 15.0, null),
  ('Nueces',                   '30 g',      200,  4.5,  4.0, 20.0, null),
  ('Pasas de uva',             '30 g',       90,  0.9, 22.0,  0.1, null),
  ('Manteca de maní',          '2 cucharadas', 190, 8.0, 6.0, 16.0, null),
-- Aceites, salsas y dulces -------------------------------------------
  ('Aceite de oliva',          '1 cucharada', 120, 0.0,  0.0, 14.0, null),
  ('Aceite de girasol',        '1 cucharada', 120, 0.0,  0.0, 14.0, null),
  ('Mayonesa',                 '1 cucharada',  95, 0.2,  0.5, 10.0, null),
  ('Ketchup',                  '1 cucharada',  20, 0.2,  5.0,  0.0, null),
  ('Azúcar',                   '1 cucharada',  40, 0.0, 10.0,  0.0, null),
  ('Miel',                     '1 cucharada',  65, 0.1, 17.0,  0.0, null),
  ('Mermelada',                '1 cucharada',  50, 0.1, 13.0,  0.0, null),
  ('Dulce de leche',           '1 cucharada',  60, 1.0, 11.0,  1.5, null),
  ('Dulce de batata',          '1 porción',   130, 0.3, 32.0,  0.1, null),
  ('Chocolate con leche',      '1 barrita',   135, 2.0, 15.0,  8.0, null),
  ('Alfajor simple',           '1 unidad',    220, 3.0, 33.0,  8.0, null),
  ('Alfajor triple',           '1 unidad',    320, 4.0, 45.0, 14.0, null),
  ('Helado',                   '1 bocha',     140, 2.5, 18.0,  7.0, null),
  ('Barra de cereal',          '1 unidad',    120, 2.0, 22.0,  3.0, null),
-- Platos y rotiseria -------------------------------------------------
  ('Empanada de carne',        '1 unidad',    280, 11.0, 26.0, 15.0, null),
  ('Empanada de jamón y queso','1 unidad',    300, 12.0, 25.0, 17.0, null),
  ('Empanada de pollo',        '1 unidad',    260, 12.0, 26.0, 12.0, null),
  ('Pizza de muzzarella',      '1 porción',   270, 11.0, 30.0, 11.0, null),
  ('Tarta de verdura',         '1 porción',   290, 10.0, 25.0, 17.0, null),
  ('Ravioles con salsa',       '1 plato',     420, 18.0, 55.0, 13.0, null),
  ('Guiso de lentejas',        '1 plato',     380, 20.0, 48.0, 10.0, null),
-- Suplementos y bebidas ----------------------------------------------
  ('Whey',                     '1 medida',    120, 24.0,  3.0,  1.5, null),
  ('Caseína',                  '1 medida',    120, 24.0,  3.0,  1.0, null),
  ('Café con leche',           '1 taza',       90,  5.0,  8.0,  4.0, null),
  ('Gaseosa común',            '1 vaso',      105,  0.0, 26.0,  0.0, null),
  ('Gaseosa light',            '1 vaso',        1,  0.0,  0.0,  0.0, null),
  ('Bebida isotónica',         '500 ml',      130,  0.0, 33.0,  0.0, null),
  ('Cerveza',                  '1 vaso',      140,  1.5, 11.0,  0.0, null),
  ('Vino tinto',               '1 copa',      125,  0.1,  4.0,  0.0, null),
  ('Fernet con cola',          '1 vaso',      200,  0.0, 26.0,  0.0, null)
on conflict do nothing;

-- =====================================================================
-- 0005_seed_ejercicios.sql
-- =====================================================================

-- =====================================================================
-- GymApp · 0005 · Catalogo de ejercicios (user_id null = publico)
-- =====================================================================
-- ARCHIVO GENERADO. No editar a mano.
--   fuente: https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json
--   licencia: Unlicense (dominio publico)
--   generar con: node scripts/generar-seed-ejercicios.mjs
--   nombres traducidos a mano en scripts/traducciones-ejercicios.mjs
--
-- 364 ejercicios de gimnasio (maquinas, poleas, barra, mancuernas).
-- imagen_url guarda la ruta relativa dentro del bucket `gymapp-ejercicios`.
-- Los uuid son deterministas: re-sembrar no rompe el historial.
-- =====================================================================

insert into gymapp.ejercicios (id, nombre, grupo_muscular, equipamiento, imagen_url, user_id) values
  -- Press Sit-Up
  ('eab7c347-38c2-5406-afd3-a961412ef0d7', 'Abdominal con press de barra', 'Abdominales', 'Barra', 'Press_Sit-Up/0.jpg', null),
  -- Standing Rope Crunch
  ('e3f63ff8-6627-5376-b037-273703b2f91e', 'Crunch de pie en polea con cuerda', 'Abdominales', 'Polea', 'Standing_Rope_Crunch/0.jpg', null),
  -- Kneeling Cable Crunch With Alternating Oblique Twists
  ('014d66ad-4f45-5e60-8ebc-3d8e283eb6bb', 'Crunch de rodillas en polea con giro alternado', 'Abdominales', 'Polea', 'Kneeling_Cable_Crunch_With_Alternating_Oblique_Twists/0.jpg', null),
  -- Ab Crunch Machine
  ('e3e52b7e-f38f-5759-bc56-7e76c2580dff', 'Crunch en máquina abdominal', 'Abdominales', 'Máquina', 'Ab_Crunch_Machine/0.jpg', null),
  -- Cable Crunch
  ('98dff16b-eb55-5b29-a4a3-33a1f84ce452', 'Crunch en polea', 'Abdominales', 'Polea', 'Cable_Crunch/0.jpg', null),
  -- Rope Crunch
  ('23b7c8e9-0bb5-5094-bc93-e9bd367c6ba0', 'Crunch en polea con cuerda', 'Abdominales', 'Polea', 'Rope_Crunch/0.jpg', null),
  -- Cable Reverse Crunch
  ('9a360f70-1be6-5e3e-b2f4-c8f51c3d545b', 'Crunch invertido en polea', 'Abdominales', 'Polea', 'Cable_Reverse_Crunch/0.jpg', null),
  -- Cable Seated Crunch
  ('073e6061-3a33-5561-84d0-c8b5107c27eb', 'Crunch sentado en polea', 'Abdominales', 'Polea', 'Cable_Seated_Crunch/0.jpg', null),
  -- Smith Machine Hip Raise
  ('daad73c1-cf43-5d44-b620-5de7c58de3bf', 'Elevación de cadera en multipower', 'Abdominales', 'Máquina', 'Smith_Machine_Hip_Raise/0.jpg', null),
  -- Standing Cable Lift
  ('c139fdfa-4ba2-5f51-a55c-04858581b434', 'Elevación diagonal en polea de pie', 'Abdominales', 'Polea', 'Standing_Cable_Lift/0.jpg', null),
  -- Dumbbell Side Bend
  ('197e6df7-473e-50fc-a6ae-a717955e98da', 'Flexión lateral con mancuerna', 'Abdominales', 'Mancuernas', 'Dumbbell_Side_Bend/0.jpg', null),
  -- Barbell Side Bend
  ('56e10b8f-dce1-532d-8750-a552a2d36ee4', 'Flexión lateral de tronco con barra', 'Abdominales', 'Barra', 'Barbell_Side_Bend/0.jpg', null),
  -- One-Arm High-Pulley Cable Side Bends
  ('a2f85470-ab48-57c9-8c4d-2412eb9ebab3', 'Flexión lateral en polea alta a un brazo', 'Abdominales', 'Polea', 'One-Arm_High-Pulley_Cable_Side_Bends/0.jpg', null),
  -- Landmine 180's
  ('ee4960e9-2dd6-5115-9611-c3f5480a813f', 'Giro 180° con barra en landmine', 'Abdominales', 'Barra', 'Landmine_180s/0.jpg', null),
  -- Cable Russian Twists
  ('a07cb95e-3e89-5cfa-aa1c-0f2d8444afb6', 'Giro ruso en polea', 'Abdominales', 'Polea', 'Cable_Russian_Twists/0.jpg', null),
  -- Cable Judo Flip
  ('ce39f715-c20c-5cce-9f45-e7fe4218d4ee', 'Judo flip en polea', 'Abdominales', 'Polea', 'Cable_Judo_Flip/0.jpg', null),
  -- Standing Cable Wood Chop
  ('171d34f1-9454-50ec-b81b-3e24a0a6b539', 'Leñador en polea de pie', 'Abdominales', 'Polea', 'Standing_Cable_Wood_Chop/0.jpg', null),
  -- Pallof Press With Rotation
  ('05e2a681-03a0-5976-98ce-c3cf1e571e3d', 'Press Pallof con rotación', 'Abdominales', 'Polea', 'Pallof_Press_With_Rotation/0.jpg', null),
  -- Pallof Press
  ('2d0459e2-9c86-51e8-9d8d-d7d840cedbbe', 'Press Pallof en polea', 'Abdominales', 'Polea', 'Pallof_Press/0.jpg', null),
  -- Barbell Ab Rollout
  ('2824981e-3cb6-545d-8582-725f6f7e4a4c', 'Rollout con barra', 'Abdominales', 'Barra', 'Barbell_Ab_Rollout/0.jpg', null),
  -- Barbell Ab Rollout - On Knees
  ('b46ef1b3-cd31-5df3-9e46-f458d5a36755', 'Rollout con barra de rodillas', 'Abdominales', 'Barra', 'Barbell_Ab_Rollout_-_On_Knees/0.jpg', null),
  -- Barbell Rollout from Bench
  ('c12b6e06-4fef-5a0d-91c7-1b4530a75ef0', 'Rollout con barra desde el banco', 'Abdominales', 'Barra', 'Barbell_Rollout_from_Bench/0.jpg', null),
  -- Seated Barbell Twist
  ('76d8b8fa-60d9-5374-8465-981a780f25ab', 'Torsión de torso sentado con barra', 'Abdominales', 'Barra', 'Seated_Barbell_Twist/0.jpg', null),
  -- Thigh Abductor
  ('da1b7b85-b920-5f92-92f8-5de009411f6a', 'Abductores en máquina', 'Abductores', 'Máquina', 'Thigh_Abductor/0.jpg', null),
  -- Thigh Adductor
  ('ca1469f5-24cd-5552-9a0a-804920f7208d', 'Aductores en máquina', 'Aductores', 'Máquina', 'Thigh_Adductor/0.jpg', null),
  -- Finger Curls
  ('8c45879c-dc6d-51e3-86e1-7428f1badf06', 'Curl de dedos con barra', 'Antebrazos', 'Barra', 'Finger_Curls/0.jpg', null),
  -- Palms-Up Barbell Wrist Curl Over A Bench
  ('910f7764-54ae-5e1a-8278-53931a45f20c', 'Curl de muñeca con barra palmas arriba sobre banco', 'Antebrazos', 'Barra', 'Palms-Up_Barbell_Wrist_Curl_Over_A_Bench/0.jpg', null),
  -- Palms-Down Dumbbell Wrist Curl Over A Bench
  ('30d99c11-f36c-55be-bac8-e2b62ffc64f8', 'Curl de muñeca con mancuernas palmas abajo sobre banco', 'Antebrazos', 'Mancuernas', 'Palms-Down_Dumbbell_Wrist_Curl_Over_A_Bench/0.jpg', null),
  -- Palms-Up Dumbbell Wrist Curl Over A Bench
  ('9b2e3b70-50e7-50f9-bfa1-d53f631463f0', 'Curl de muñeca con mancuernas palmas arriba sobre banco', 'Antebrazos', 'Mancuernas', 'Palms-Up_Dumbbell_Wrist_Curl_Over_A_Bench/0.jpg', null),
  -- Standing Palms-Up Barbell Behind The Back Wrist Curl
  ('366544b2-967a-5086-a2d2-2845e516dae7', 'Curl de muñeca de pie con barra por detrás de la espalda', 'Antebrazos', 'Barra', 'Standing_Palms-Up_Barbell_Behind_The_Back_Wrist_Curl/0.jpg', null),
  -- Cable Wrist Curl
  ('c12b1c5e-3bdc-59b1-9194-80d68e03c90b', 'Curl de muñeca en polea', 'Antebrazos', 'Polea', 'Cable_Wrist_Curl/0.jpg', null),
  -- Palms-Down Wrist Curl Over A Bench
  ('43156140-9aa5-5421-bcae-15de659ea2e1', 'Curl de muñeca palmas abajo sobre banco', 'Antebrazos', 'Barra', 'Palms-Down_Wrist_Curl_Over_A_Bench/0.jpg', null),
  -- Seated One-Arm Dumbbell Palms-Down Wrist Curl
  ('37ee01cc-2b92-54e6-b12a-bf0f14a83706', 'Curl de muñeca sentado a un brazo palmas abajo', 'Antebrazos', 'Mancuernas', 'Seated_One-Arm_Dumbbell_Palms-Down_Wrist_Curl/0.jpg', null),
  -- Seated One-Arm Dumbbell Palms-Up Wrist Curl
  ('cc7fbdea-3ed7-5540-84cf-315d74325f0f', 'Curl de muñeca sentado a un brazo palmas arriba', 'Antebrazos', 'Mancuernas', 'Seated_One-Arm_Dumbbell_Palms-Up_Wrist_Curl/0.jpg', null),
  -- Seated Palms-Down Barbell Wrist Curl
  ('8bdb9ac6-9b3a-51ea-8614-8b348c402ad9', 'Curl de muñeca sentado con barra palmas abajo', 'Antebrazos', 'Barra', 'Seated_Palms-Down_Barbell_Wrist_Curl/0.jpg', null),
  -- Seated Palm-Up Barbell Wrist Curl
  ('8e5e878a-3d52-58cb-b4a4-9fae1eb8250b', 'Curl de muñeca sentado con barra palmas arriba', 'Antebrazos', 'Barra', 'Seated_Palm-Up_Barbell_Wrist_Curl/0.jpg', null),
  -- Seated Dumbbell Palms-Down Wrist Curl
  ('1cfa791b-93e9-55d8-8cd4-f003330c1d3e', 'Curl de muñeca sentado con mancuernas palmas abajo', 'Antebrazos', 'Mancuernas', 'Seated_Dumbbell_Palms-Down_Wrist_Curl/0.jpg', null),
  -- Seated Dumbbell Palms-Up Wrist Curl
  ('f0a4996f-6a5c-57dd-a926-f92d2c022a63', 'Curl de muñeca sentado con mancuernas palmas arriba', 'Antebrazos', 'Mancuernas', 'Seated_Dumbbell_Palms-Up_Wrist_Curl/0.jpg', null),
  -- Seated Two-Arm Palms-Up Low-Pulley Wrist Curl
  ('ade199d9-68f5-58ca-99ee-d47b7b2cf554', 'Curl de muñeca sentado en polea baja palmas arriba', 'Antebrazos', 'Polea', 'Seated_Two-Arm_Palms-Up_Low-Pulley_Wrist_Curl/0.jpg', null),
  -- Dumbbell Lying Pronation
  ('a83f523e-3315-53c9-95f6-f73ea29f69fc', 'Pronación acostado con mancuerna', 'Antebrazos', 'Mancuernas', 'Dumbbell_Lying_Pronation/0.jpg', null),
  -- Wrist Rotations with Straight Bar
  ('7805dcc0-0737-5269-a125-fb5c72d4124f', 'Rotación de muñecas con barra recta', 'Antebrazos', 'Barra', 'Wrist_Rotations_with_Straight_Bar/0.jpg', null),
  -- Dumbbell Lying Supination
  ('6d368881-6bb1-5b35-96de-a4838524bbc8', 'Supinación acostado con mancuerna', 'Antebrazos', 'Mancuernas', 'Dumbbell_Lying_Supination/0.jpg', null),
  -- Standing One-Arm Dumbbell Curl Over Incline Bench
  ('d15f3383-09b6-541c-b942-98589eda4ccf', 'Curl a un brazo apoyado en banco inclinado', 'Bíceps', 'Mancuernas', 'Standing_One-Arm_Dumbbell_Curl_Over_Incline_Bench/0.jpg', null),
  -- Lying Supine Dumbbell Curl
  ('d8dff851-d4e9-55e9-bd6a-2807d12e0a39', 'Curl acostado boca arriba con mancuernas', 'Bíceps', 'Mancuernas', 'Lying_Supine_Dumbbell_Curl/0.jpg', null),
  -- Lying Cable Curl
  ('b29d8189-b62b-591c-92ff-2fe87b7ef2b7', 'Curl acostado en polea', 'Bíceps', 'Polea', 'Lying_Cable_Curl/0.jpg', null),
  -- Lying Close-Grip Bar Curl On High Pulley
  ('61e6b3c0-4b89-53af-a159-d3ff3af1eac7', 'Curl acostado en polea alta agarre cerrado', 'Bíceps', 'Polea', 'Lying_Close-Grip_Bar_Curl_On_High_Pulley/0.jpg', null),
  -- Spider Curl
  ('61cbab6b-ae56-5d23-8ae5-38b501e92456', 'Curl araña con barra Z', 'Bíceps', 'Barra Z', 'Spider_Curl/0.jpg', null),
  -- Dumbbell Prone Incline Curl
  ('dfd9eec2-0a90-5433-8a5d-dfe5a46f950c', 'Curl boca abajo en banco inclinado', 'Bíceps', 'Mancuernas', 'Dumbbell_Prone_Incline_Curl/0.jpg', null),
  -- Lying High Bench Barbell Curl
  ('bb46607f-13df-5748-987b-9065ed879e9a', 'Curl con barra acostado en banco alto', 'Bíceps', 'Barra', 'Lying_High_Bench_Barbell_Curl/0.jpg', null),
  -- Barbell Curls Lying Against An Incline
  ('b0dfe812-5bde-5499-8ccc-fc931b642b8a', 'Curl con barra acostado en banco inclinado', 'Bíceps', 'Barra', 'Barbell_Curls_Lying_Against_An_Incline/0.jpg', null),
  -- Wide-Grip Standing Barbell Curl
  ('f542388a-ec98-59e8-bbd9-794065c11ab9', 'Curl con barra de pie agarre ancho', 'Bíceps', 'Barra', 'Wide-Grip_Standing_Barbell_Curl/0.jpg', null),
  -- Close-Grip Standing Barbell Curl
  ('47eeea1c-8e94-50fb-8f5b-3e693f52c621', 'Curl con barra de pie agarre cerrado', 'Bíceps', 'Barra', 'Close-Grip_Standing_Barbell_Curl/0.jpg', null),
  -- EZ-Bar Curl
  ('432103dc-65e5-55c6-813f-3e08d39b2cd4', 'Curl con barra Z', 'Bíceps', 'Barra Z', 'EZ-Bar_Curl/0.jpg', null),
  -- Close-Grip EZ Bar Curl
  ('06660404-98ad-5f3c-b0d6-b2486bc4ef6c', 'Curl con barra Z agarre cerrado', 'Bíceps', 'Barra', 'Close-Grip_EZ_Bar_Curl/0.jpg', null),
  -- Close-Grip EZ-Bar Curl with Band
  ('61ac697a-1cd7-5802-abd8-7f94d18bd416', 'Curl con barra Z agarre cerrado y banda', 'Bíceps', 'Barra Z', 'Close-Grip_EZ-Bar_Curl_with_Band/0.jpg', null),
  -- Concentration Curls
  ('e61967ef-5c97-59bd-8f65-75c817059b17', 'Curl concentrado', 'Bíceps', 'Mancuernas', 'Concentration_Curls/0.jpg', null),
  -- Standing Concentration Curl
  ('e23d490a-6144-5f6b-a832-f82ceadea2d2', 'Curl concentrado de pie', 'Bíceps', 'Mancuernas', 'Standing_Concentration_Curl/0.jpg', null),
  -- Seated Close-Grip Concentration Barbell Curl
  ('c60cc030-88aa-5395-bd98-b07fe80ea705', 'Curl concentrado sentado con barra agarre cerrado', 'Bíceps', 'Barra', 'Seated_Close-Grip_Concentration_Barbell_Curl/0.jpg', null),
  -- Drag Curl
  ('a860720a-36f4-5c60-9d89-14079dd58c35', 'Curl de arrastre con barra', 'Bíceps', 'Barra', 'Drag_Curl/0.jpg', null),
  -- Dumbbell Alternate Bicep Curl
  ('00f8a26c-31fd-5497-b9a6-40f92633f903', 'Curl de bíceps alternado con mancuernas', 'Bíceps', 'Mancuernas', 'Dumbbell_Alternate_Bicep_Curl/0.jpg', null),
  -- Barbell Curl
  ('6afd78f0-bc0e-579f-9bd4-5b6d89a81d84', 'Curl de bíceps con barra', 'Bíceps', 'Barra', 'Barbell_Curl/0.jpg', null),
  -- Dumbbell Bicep Curl
  ('4602f33f-f448-51f0-9602-2aa63fccecf4', 'Curl de bíceps con mancuernas', 'Bíceps', 'Mancuernas', 'Dumbbell_Bicep_Curl/0.jpg', null),
  -- Machine Bicep Curl
  ('496516c6-ea4e-5d73-9555-6e21112cd425', 'Curl de bíceps en máquina', 'Bíceps', 'Máquina', 'Machine_Bicep_Curl/0.jpg', null),
  -- Standing Biceps Cable Curl
  ('54dae411-e302-5771-8312-f731540ee873', 'Curl de bíceps en polea de pie', 'Bíceps', 'Polea', 'Standing_Biceps_Cable_Curl/0.jpg', null),
  -- Flexor Incline Dumbbell Curls
  ('bba92228-ebfb-5474-a110-3f7551f091ee', 'Curl de flexores en banco inclinado', 'Bíceps', 'Mancuernas', 'Flexor_Incline_Dumbbell_Curls/0.jpg', null),
  -- One Arm Dumbbell Preacher Curl
  ('f8a5a3dc-1a79-5972-aea7-d90b14d102b5', 'Curl en banco Scott a un brazo con mancuerna', 'Bíceps', 'Mancuernas', 'One_Arm_Dumbbell_Preacher_Curl/0.jpg', null),
  -- Preacher Curl
  ('bdfb32be-c9fc-5e9c-ba91-5c94fc71c043', 'Curl en banco Scott con barra', 'Bíceps', 'Barra', 'Preacher_Curl/0.jpg', null),
  -- Two-Arm Dumbbell Preacher Curl
  ('abf0db6e-0f95-5733-bd15-fabd50dd41f3', 'Curl en banco Scott con mancuernas', 'Bíceps', 'Mancuernas', 'Two-Arm_Dumbbell_Preacher_Curl/0.jpg', null),
  -- Machine Preacher Curls
  ('dbb5fbfb-6b4e-534c-926f-cee1bd9bc435', 'Curl en banco Scott en máquina', 'Bíceps', 'Máquina', 'Machine_Preacher_Curls/0.jpg', null),
  -- Cable Preacher Curl
  ('3887c61f-c25c-517b-9c5b-4a4d366847a6', 'Curl en banco Scott en polea', 'Bíceps', 'Polea', 'Cable_Preacher_Curl/0.jpg', null),
  -- Standing One-Arm Cable Curl
  ('7f510e28-d8e5-546c-a303-076da3009656', 'Curl en polea a un brazo de pie', 'Bíceps', 'Polea', 'Standing_One-Arm_Cable_Curl/0.jpg', null),
  -- High Cable Curls
  ('d459c39a-ccff-5983-9c69-ac3975d81e37', 'Curl en polea alta', 'Bíceps', 'Polea', 'High_Cable_Curls/0.jpg', null),
  -- Overhead Cable Curl
  ('53efc1ac-be1a-54c0-b5f0-d36f6ec949a1', 'Curl en polea sobre la cabeza', 'Bíceps', 'Polea', 'Overhead_Cable_Curl/0.jpg', null),
  -- Alternate Incline Dumbbell Curl
  ('58ae224d-f9b0-5b44-8be5-ece9de31175f', 'Curl inclinado alternado con mancuernas', 'Bíceps', 'Mancuernas', 'Alternate_Incline_Dumbbell_Curl/0.jpg', null),
  -- Incline Dumbbell Curl
  ('6a37f25f-f170-5242-958c-b17432fb9022', 'Curl inclinado con mancuernas', 'Bíceps', 'Mancuernas', 'Incline_Dumbbell_Curl/0.jpg', null),
  -- Standing Inner-Biceps Curl
  ('886ddaf5-86e6-5075-a509-951193b04f95', 'Curl interno de bíceps de pie', 'Bíceps', 'Mancuernas', 'Standing_Inner-Biceps_Curl/0.jpg', null),
  -- Incline Inner Biceps Curl
  ('9a4177d8-03fc-5e54-a316-7e5d791e2d74', 'Curl interno de bíceps en banco inclinado', 'Bíceps', 'Mancuernas', 'Incline_Inner_Biceps_Curl/0.jpg', null),
  -- Seated Dumbbell Inner Biceps Curl
  ('147890e9-2881-5fbc-a04b-818ad2edae25', 'Curl interno sentado con mancuernas', 'Bíceps', 'Mancuernas', 'Seated_Dumbbell_Inner_Biceps_Curl/0.jpg', null),
  -- Reverse Barbell Curl
  ('f2968271-4ae0-5398-87e5-19e500ce5fa7', 'Curl invertido con barra', 'Bíceps', 'Barra', 'Reverse_Barbell_Curl/0.jpg', null),
  -- Standing Dumbbell Reverse Curl
  ('a429cbe2-8197-5465-875f-c1e3716bf85e', 'Curl invertido de pie con mancuernas', 'Bíceps', 'Mancuernas', 'Standing_Dumbbell_Reverse_Curl/0.jpg', null),
  -- Reverse Barbell Preacher Curls
  ('68f50b68-1a7c-59fe-8775-e69cc7d61a23', 'Curl invertido en banco Scott con barra', 'Bíceps', 'Barra Z', 'Reverse_Barbell_Preacher_Curls/0.jpg', null),
  -- Reverse Cable Curl
  ('136b187b-ad46-5a4e-ad15-c5c5b4d0b832', 'Curl invertido en polea', 'Bíceps', 'Polea', 'Reverse_Cable_Curl/0.jpg', null),
  -- Alternate Hammer Curl
  ('56e92ace-a088-5267-bbab-8afaebc0dd5c', 'Curl martillo alternado', 'Bíceps', 'Mancuernas', 'Alternate_Hammer_Curl/0.jpg', null),
  -- Hammer Curls
  ('3c3b0198-8322-5157-8a0c-a6e8b127cc0f', 'Curl martillo con mancuernas', 'Bíceps', 'Mancuernas', 'Hammer_Curls/0.jpg', null),
  -- Cross Body Hammer Curl
  ('d66fc615-9d73-5dea-b410-eb81481436d5', 'Curl martillo cruzado', 'Bíceps', 'Mancuernas', 'Cross_Body_Hammer_Curl/0.jpg', null),
  -- Incline Hammer Curls
  ('9258886e-3f60-5c99-868f-36871e166cf6', 'Curl martillo en banco inclinado', 'Bíceps', 'Mancuernas', 'Incline_Hammer_Curls/0.jpg', null),
  -- Preacher Hammer Dumbbell Curl
  ('3fb2f079-4b54-5838-a70f-af824a1f42a6', 'Curl martillo en banco Scott con mancuerna', 'Bíceps', 'Mancuernas', 'Preacher_Hammer_Dumbbell_Curl/0.jpg', null),
  -- Cable Hammer Curls - Rope Attachment
  ('d89864b0-8f30-50d3-92fa-22d22a60ceac', 'Curl martillo en polea con cuerda', 'Bíceps', 'Polea', 'Cable_Hammer_Curls_-_Rope_Attachment/0.jpg', null),
  -- Seated Dumbbell Curl
  ('e3068dca-0ed8-5e76-886c-64d4408539a8', 'Curl sentado con mancuernas', 'Bíceps', 'Mancuernas', 'Seated_Dumbbell_Curl/0.jpg', null),
  -- Zottman Curl
  ('dc26551b-e5fd-5825-9b77-2aa56ecb4b79', 'Curl Zottman', 'Bíceps', 'Mancuernas', 'Zottman_Curl/0.jpg', null),
  -- Zottman Preacher Curl
  ('5b0daeab-0fa4-5aa0-8949-a5d453433d63', 'Curl Zottman en banco Scott', 'Bíceps', 'Mancuernas', 'Zottman_Preacher_Curl/0.jpg', null),
  -- Cable Hip Adduction
  ('d8ff0327-fb14-55b0-bf48-a824c0015e2e', 'Aducción de cadera en polea', 'Cuádriceps', 'Polea', 'Cable_Hip_Adduction/0.jpg', null),
  -- Squat Jerk
  ('fc8b27fb-ffbc-546b-98bf-1830e5ae39b8', 'Envión en sentadilla', 'Cuádriceps', 'Barra', 'Squat_Jerk/0.jpg', null),
  -- Elevated Back Lunge
  ('0d3b2cdb-de4b-5f62-916b-5ee17bb6bdda', 'Estocada atrás con pie elevado', 'Cuádriceps', 'Barra', 'Elevated_Back_Lunge/0.jpg', null),
  -- Barbell Walking Lunge
  ('5e8c360d-1453-5088-a849-b07624badf15', 'Estocada caminando con barra', 'Cuádriceps', 'Barra', 'Barbell_Walking_Lunge/0.jpg', null),
  -- Barbell Lunge
  ('8eedb0e7-840b-59b2-9930-2a9d92a05490', 'Estocada con barra', 'Cuádriceps', 'Barra', 'Barbell_Lunge/0.jpg', null),
  -- Dumbbell Rear Lunge
  ('9a659d43-4d91-53b4-b78b-eb3820071d82', 'Estocada hacia atrás con mancuernas', 'Cuádriceps', 'Mancuernas', 'Dumbbell_Rear_Lunge/0.jpg', null),
  -- Dumbbell Lunges
  ('4dab88ae-b2a8-56b6-a9e1-b2bbf599cd7e', 'Estocadas con mancuernas', 'Cuádriceps', 'Mancuernas', 'Dumbbell_Lunges/0.jpg', null),
  -- Single-Leg Leg Extension
  ('e31b6083-e426-593c-805a-20310e1b292d', 'Extensión de cuádriceps a una pierna', 'Cuádriceps', 'Máquina', 'Single-Leg_Leg_Extension/0.jpg', null),
  -- Leg Extensions
  ('6cb02e66-950e-54a9-9527-ac752ec78d2a', 'Extensión de cuádriceps en máquina', 'Cuádriceps', 'Máquina', 'Leg_Extensions/0.jpg', null),
  -- Leverage Deadlift
  ('c2cf3838-6072-5d8e-99c2-44070c56d81d', 'Peso muerto en máquina', 'Cuádriceps', 'Máquina', 'Leverage_Deadlift/0.jpg', null),
  -- Cable Deadlifts
  ('969be039-8733-5a17-9e4b-28c87360eb00', 'Peso muerto en polea', 'Cuádriceps', 'Polea', 'Cable_Deadlifts/0.jpg', null),
  -- One-Arm Side Deadlift
  ('5dfcd8e7-314b-5489-9158-1a0d1fc49ed7', 'Peso muerto lateral a un brazo', 'Cuádriceps', 'Barra', 'One-Arm_Side_Deadlift/0.jpg', null),
  -- Leg Press
  ('dce727c8-e7ef-57c9-8afe-6e0d22ec8124', 'Prensa de piernas', 'Cuádriceps', 'Máquina', 'Leg_Press/0.jpg', null),
  -- Narrow Stance Leg Press
  ('ecc0c107-babe-50ea-9887-c91846147eb4', 'Prensa de piernas con pies juntos', 'Cuádriceps', 'Máquina', 'Narrow_Stance_Leg_Press/0.jpg', null),
  -- Smith Machine Leg Press
  ('068a52f4-67a4-515d-a5c2-496da2e8ce2e', 'Prensa de piernas en multipower', 'Cuádriceps', 'Máquina', 'Smith_Machine_Leg_Press/0.jpg', null),
  -- One Leg Barbell Squat
  ('81c159e4-606e-5718-aab5-f14b1b704ed9', 'Sentadilla a una pierna con barra', 'Cuádriceps', 'Barra', 'One_Leg_Barbell_Squat/0.jpg', null),
  -- Smith Machine Pistol Squat
  ('9827e4ef-3b8c-56f5-93ef-18be95be70da', 'Sentadilla a una pierna en multipower', 'Cuádriceps', 'Máquina', 'Smith_Machine_Pistol_Squat/0.jpg', null),
  -- Lying Machine Squat
  ('f2dab26d-37e3-5bea-b399-b9084b4422d7', 'Sentadilla acostado en máquina', 'Cuádriceps', 'Máquina', 'Lying_Machine_Squat/0.jpg', null),
  -- Barbell Squat To A Bench
  ('1496f9ed-53a8-5f7d-ad98-69895a46a29b', 'Sentadilla al banco con barra', 'Cuádriceps', 'Barra', 'Barbell_Squat_To_A_Bench/0.jpg', null),
  -- Dumbbell Squat To A Bench
  ('326d2349-0639-595c-92b9-cd152d5ccfa7', 'Sentadilla al banco con mancuernas', 'Cuádriceps', 'Mancuernas', 'Dumbbell_Squat_To_A_Bench/0.jpg', null),
  -- Box Squat with Chains
  ('d97a429b-3bb4-5c42-bed6-b490a0696be4', 'Sentadilla al cajón con cadenas', 'Cuádriceps', 'Barra', 'Box_Squat_with_Chains/0.jpg', null),
  -- Split Squat with Dumbbells
  ('fed0d8d0-9b4b-5216-97a7-6614ea293e6c', 'Sentadilla búlgara con mancuernas', 'Cuádriceps', 'Mancuernas', 'Split_Squat_with_Dumbbells/0.jpg', null),
  -- Smith Single-Leg Split Squat
  ('7bb855ed-61db-5f9e-9cfb-434895722057', 'Sentadilla búlgara en multipower', 'Cuádriceps', 'Máquina', 'Smith_Single-Leg_Split_Squat/0.jpg', null),
  -- Barbell Full Squat
  ('13a55f06-878a-57c6-adbb-77e5420f306d', 'Sentadilla completa con barra', 'Cuádriceps', 'Barra', 'Barbell_Full_Squat/0.jpg', null),
  -- Barbell Squat
  ('ce55809a-e73e-5451-95de-b85ee3155a15', 'Sentadilla con barra', 'Cuádriceps', 'Barra', 'Barbell_Squat/0.jpg', null),
  -- Wide Stance Barbell Squat
  ('a78662b0-f15a-59b5-b074-27b1f8d71c16', 'Sentadilla con barra y pies abiertos', 'Cuádriceps', 'Barra', 'Wide_Stance_Barbell_Squat/0.jpg', null),
  -- Dumbbell Squat
  ('0ba8b231-60ee-54f6-8676-e8937ed740b8', 'Sentadilla con mancuernas', 'Cuádriceps', 'Mancuernas', 'Dumbbell_Squat/0.jpg', null),
  -- Narrow Stance Squats
  ('a57559f6-5dd8-5205-b1fc-515542d8cc35', 'Sentadilla con pies juntos', 'Cuádriceps', 'Barra', 'Narrow_Stance_Squats/0.jpg', null),
  -- Weighted Jump Squat
  ('5e20c7b0-8e3b-5242-95c7-49af92340728', 'Sentadilla con salto y peso', 'Cuádriceps', 'Barra', 'Weighted_Jump_Squat/0.jpg', null),
  -- Speed Squats
  ('00e099ac-232a-5eeb-8b28-6b38291b8963', 'Sentadilla de velocidad', 'Cuádriceps', 'Barra', 'Speed_Squats/0.jpg', null),
  -- Smith Machine Squat
  ('f4de2a81-9e65-53c3-902f-02deaac6b913', 'Sentadilla en multipower', 'Cuádriceps', 'Máquina', 'Smith_Machine_Squat/0.jpg', null),
  -- Front Barbell Squat To A Bench
  ('ae4ea731-ad10-52f2-8c87-ad958bf75f0e', 'Sentadilla frontal al banco con barra', 'Cuádriceps', 'Barra', 'Front_Barbell_Squat_To_A_Bench/0.jpg', null),
  -- Front Squat (Clean Grip)
  ('fd9eeaf2-00ac-58f6-bb50-fcdd25fd2c37', 'Sentadilla frontal con agarre de cargada', 'Cuádriceps', 'Barra', 'Front_Squat_Clean_Grip/0.jpg', null),
  -- Front Barbell Squat
  ('d2435e19-f280-5896-a947-601c0b35ef08', 'Sentadilla frontal con barra', 'Cuádriceps', 'Barra', 'Front_Barbell_Squat/0.jpg', null),
  -- Barbell Hack Squat
  ('36b80c07-231a-5df2-8b12-5be71c172c13', 'Sentadilla hack con barra', 'Cuádriceps', 'Barra', 'Barbell_Hack_Squat/0.jpg', null),
  -- Narrow Stance Hack Squats
  ('9ac71e7f-36d6-5108-aeda-63cce8f3a294', 'Sentadilla hack con pies juntos', 'Cuádriceps', 'Máquina', 'Narrow_Stance_Hack_Squats/0.jpg', null),
  -- Hack Squat
  ('5f28a2bd-a9e7-5ffb-8ef9-89ad8a4c692d', 'Sentadilla hack en máquina', 'Cuádriceps', 'Máquina', 'Hack_Squat/0.jpg', null),
  -- Jefferson Squats
  ('7d31c5b5-2120-5760-93f2-07200a45ec1d', 'Sentadilla Jefferson', 'Cuádriceps', 'Barra', 'Jefferson_Squats/0.jpg', null),
  -- Barbell Side Split Squat
  ('02ecdb95-10cb-58a1-b4b2-5839dc6acf8b', 'Sentadilla lateral con barra', 'Cuádriceps', 'Barra', 'Barbell_Side_Split_Squat/0.jpg', null),
  -- Plie Dumbbell Squat
  ('cea7be46-3d42-5ef2-8929-04847a421956', 'Sentadilla plié con mancuerna', 'Cuádriceps', 'Mancuernas', 'Plie_Dumbbell_Squat/0.jpg', null),
  -- Weighted Sissy Squat
  ('7c3f673e-8f2e-5ceb-bbcf-7a414b51af0f', 'Sentadilla sissy con peso', 'Cuádriceps', 'Barra', 'Weighted_Sissy_Squat/0.jpg', null),
  -- Zercher Squats
  ('1395a1ce-97f7-53ac-8cab-76d11ee9bb88', 'Sentadilla Zercher', 'Cuádriceps', 'Barra', 'Zercher_Squats/0.jpg', null),
  -- Barbell Step Ups
  ('6b525e39-41dc-5e7d-a9ae-68efcdd134b9', 'Subida al cajón con barra', 'Cuádriceps', 'Barra', 'Barbell_Step_Ups/0.jpg', null),
  -- Dumbbell Step Ups
  ('7b6d2248-fb54-545f-9755-3483ef397899', 'Subida al cajón con mancuernas', 'Cuádriceps', 'Mancuernas', 'Dumbbell_Step_Ups/0.jpg', null),
  -- Cable Incline Pushdown
  ('1a41bc9e-b216-55e3-86fe-260d289161e0', 'Empuje inclinado en polea', 'Dorsales', 'Polea', 'Cable_Incline_Pushdown/0.jpg', null),
  -- One Arm Lat Pulldown
  ('b9dd6fb1-e506-5383-bfbe-894e2526c781', 'Jalón a un brazo', 'Dorsales', 'Polea', 'One_Arm_Lat_Pulldown/0.jpg', null),
  -- Wide-Grip Lat Pulldown
  ('322ab31b-2cbe-5947-a334-ae946f8def5c', 'Jalón al pecho agarre ancho', 'Dorsales', 'Polea', 'Wide-Grip_Lat_Pulldown/0.jpg', null),
  -- Close-Grip Front Lat Pulldown
  ('53a55481-9a57-5e9c-a0d3-4b4890e4353d', 'Jalón al pecho agarre cerrado', 'Dorsales', 'Polea', 'Close-Grip_Front_Lat_Pulldown/0.jpg', null),
  -- Full Range-Of-Motion Lat Pulldown
  ('0cb638ec-e220-5b3d-83a6-73aa77dce2bd', 'Jalón al pecho recorrido completo', 'Dorsales', 'Polea', 'Full_Range-Of-Motion_Lat_Pulldown/0.jpg', null),
  -- V-Bar Pulldown
  ('4224882f-5ee4-5807-9b33-571ed1f19a67', 'Jalón con barra V', 'Dorsales', 'Polea', 'V-Bar_Pulldown/0.jpg', null),
  -- Rope Straight-Arm Pulldown
  ('a811343f-78f1-5db6-873d-34bad3617d25', 'Jalón con brazos rectos con cuerda', 'Dorsales', 'Polea', 'Rope_Straight-Arm_Pulldown/0.jpg', null),
  -- Straight-Arm Pulldown
  ('01584cfe-556f-59f8-8176-4cf0961c00bf', 'Jalón con brazos rectos en polea', 'Dorsales', 'Polea', 'Straight-Arm_Pulldown/0.jpg', null),
  -- Underhand Cable Pulldowns
  ('eae64b36-3710-5fe6-b8b8-73b4ff8def40', 'Jalón en polea agarre supino', 'Dorsales', 'Polea', 'Underhand_Cable_Pulldowns/0.jpg', null),
  -- Wide-Grip Pulldown Behind The Neck
  ('405a5370-85c0-53f8-8332-1c052f0c1ed1', 'Jalón tras nuca agarre ancho', 'Dorsales', 'Polea', 'Wide-Grip_Pulldown_Behind_The_Neck/0.jpg', null),
  -- Bent-Arm Barbell Pullover
  ('b00e5e89-1520-5810-8447-ac46be84d59c', 'Pullover con barra con brazos flexionados', 'Dorsales', 'Barra', 'Bent-Arm_Barbell_Pullover/0.jpg', null),
  -- Shotgun Row
  ('32f35e98-5d19-5599-b033-7f8817cb4fdb', 'Remo en polea a un brazo tipo escopeta', 'Dorsales', 'Polea', 'Shotgun_Row/0.jpg', null),
  -- Kneeling High Pulley Row
  ('e8e3dce7-18e1-5e84-8ce7-5a0ad0d3f587', 'Remo en polea alta de rodillas', 'Dorsales', 'Polea', 'Kneeling_High_Pulley_Row/0.jpg', null),
  -- Kneeling Single-Arm High Pulley Row
  ('6b6439a6-cdd4-54fb-a16c-9db0b19b112a', 'Remo en polea alta de rodillas a un brazo', 'Dorsales', 'Polea', 'Kneeling_Single-Arm_High_Pulley_Row/0.jpg', null),
  -- Elevated Cable Rows
  ('aa2e85cf-cd64-5d1a-a513-3200353abfa3', 'Remo en polea elevado', 'Dorsales', 'Polea', 'Elevated_Cable_Rows/0.jpg', null),
  -- Leverage Iso Row
  ('41e3a9b7-8b5f-5a09-b434-92b867c62a08', 'Remo isolateral en máquina', 'Dorsales', 'Máquina', 'Leverage_Iso_Row/0.jpg', null),
  -- Middle Back Shrug
  ('f07b8880-3557-5b14-8225-9c8078b5798d', 'Encogimiento para espalda media', 'Espalda', 'Mancuernas', 'Middle_Back_Shrug/0.jpg', null),
  -- Bent Over Two-Arm Long Bar Row
  ('c1248d94-4723-5926-af3f-7e06b325757d', 'Remo a dos brazos con barra larga', 'Espalda', 'Barra', 'Bent_Over_Two-Arm_Long_Bar_Row/0.jpg', null),
  -- One-Arm Long Bar Row
  ('7ef3d3ed-92de-5027-ae2b-f3ca2b1b6c98', 'Remo a un brazo con barra en esquina', 'Espalda', 'Barra', 'One-Arm_Long_Bar_Row/0.jpg', null),
  -- Bent Over One-Arm Long Bar Row
  ('9347d59f-c9ff-5b2e-8ecd-dbbc32c54d2a', 'Remo a un brazo con barra larga', 'Espalda', 'Barra', 'Bent_Over_One-Arm_Long_Bar_Row/0.jpg', null),
  -- One-Arm Dumbbell Row
  ('cac85525-8f50-5805-a61f-33289c3d2c8c', 'Remo a un brazo con mancuerna', 'Espalda', 'Mancuernas', 'One-Arm_Dumbbell_Row/0.jpg', null),
  -- Lying Cambered Barbell Row
  ('be90fede-140d-5527-b929-ad10f9c1b040', 'Remo acostado con barra curva', 'Espalda', 'Barra', 'Lying_Cambered_Barbell_Row/0.jpg', null),
  -- Leverage High Row
  ('ea716104-a243-5187-8edf-39eb398b0222', 'Remo alto en máquina', 'Espalda', 'Máquina', 'Leverage_High_Row/0.jpg', null),
  -- Incline Bench Pull
  ('d0d4ddd7-4e5e-5fd2-9d85-a85c2ff30f66', 'Remo boca abajo en banco inclinado', 'Espalda', 'Barra', 'Incline_Bench_Pull/0.jpg', null),
  -- Bent Over Barbell Row
  ('6529ee86-c4b3-5031-bdb4-ef11766d6945', 'Remo con barra', 'Espalda', 'Barra', 'Bent_Over_Barbell_Row/0.jpg', null),
  -- Reverse Grip Bent-Over Rows
  ('2e34bdec-32ba-543e-a3a5-3279719a3c4c', 'Remo con barra agarre supino', 'Espalda', 'Barra', 'Reverse_Grip_Bent-Over_Rows/0.jpg', null),
  -- Bent Over Two-Dumbbell Row
  ('721a2700-a2a8-5494-97ee-01048f2de354', 'Remo con dos mancuernas', 'Espalda', 'Mancuernas', 'Bent_Over_Two-Dumbbell_Row/0.jpg', null),
  -- Bent Over Two-Dumbbell Row With Palms In
  ('3146ac5e-a64d-5a66-af08-9e56d8d5d9ae', 'Remo con dos mancuernas palmas enfrentadas', 'Espalda', 'Mancuernas', 'Bent_Over_Two-Dumbbell_Row_With_Palms_In/0.jpg', null),
  -- Lying T-Bar Row
  ('5f538c89-0e4b-522b-ae4a-65f635197f3d', 'Remo en T acostado en máquina', 'Espalda', 'Máquina', 'Lying_T-Bar_Row/0.jpg', null),
  -- T-Bar Row with Handle
  ('09b23516-0996-58a2-be3a-6ba04692bde4', 'Remo en T con agarre', 'Espalda', 'Barra', 'T-Bar_Row_with_Handle/0.jpg', null),
  -- Dumbbell Incline Row
  ('7eabe535-ff33-51f0-a958-7a1801d06e11', 'Remo inclinado con mancuernas', 'Espalda', 'Mancuernas', 'Dumbbell_Incline_Row/0.jpg', null),
  -- Smith Machine Bent Over Row
  ('99ce9974-1cb7-5ace-aeb0-ca7a8fef31fb', 'Remo inclinado en multipower', 'Espalda', 'Máquina', 'Smith_Machine_Bent_Over_Row/0.jpg', null),
  -- Straight Bar Bench Mid Rows
  ('b922ca62-2c67-5764-8695-db9764452276', 'Remo medio en banco con barra recta', 'Espalda', 'Barra', 'Straight_Bar_Bench_Mid_Rows/0.jpg', null),
  -- Seated One-arm Cable Pulley Rows
  ('4225c457-ba60-58c0-82cd-c9cccfcaf527', 'Remo sentado en polea a un brazo', 'Espalda', 'Polea', 'Seated_One-arm_Cable_Pulley_Rows/0.jpg', null),
  -- Seated Cable Rows
  ('cdc894ba-461f-5650-8287-9439b09a16b2', 'Remo sentado en polea baja', 'Espalda', 'Polea', 'Seated_Cable_Rows/0.jpg', null),
  -- Dumbbell Seated One-Leg Calf Raise
  ('784b733c-6d17-5ad1-9c53-fd3c30a01b9b', 'Elevación de gemelo sentado a una pierna con mancuerna', 'Gemelos', 'Mancuernas', 'Dumbbell_Seated_One-Leg_Calf_Raise/0.jpg', null),
  -- Rocking Standing Calf Raise
  ('e12267ec-4601-5ac6-94eb-1dd02587874c', 'Elevación de gemelos de pie con balanceo', 'Gemelos', 'Barra', 'Rocking_Standing_Calf_Raise/0.jpg', null),
  -- Standing Barbell Calf Raise
  ('2cffa775-28a8-5397-babb-fd92a8610198', 'Elevación de gemelos de pie con barra', 'Gemelos', 'Barra', 'Standing_Barbell_Calf_Raise/0.jpg', null),
  -- Standing Dumbbell Calf Raise
  ('190c91b2-583d-5c45-a13c-fcdcdc66a298', 'Elevación de gemelos de pie con mancuernas', 'Gemelos', 'Mancuernas', 'Standing_Dumbbell_Calf_Raise/0.jpg', null),
  -- Standing Calf Raises
  ('5a3290b0-1ff5-507a-8563-6fd1550ea11b', 'Elevación de gemelos de pie en máquina', 'Gemelos', 'Máquina', 'Standing_Calf_Raises/0.jpg', null),
  -- Smith Machine Calf Raise
  ('44986cc8-ea57-5ece-a32c-a22e9d624875', 'Elevación de gemelos en multipower', 'Gemelos', 'Máquina', 'Smith_Machine_Calf_Raise/0.jpg', null),
  -- Smith Machine Reverse Calf Raises
  ('3750a09d-c541-56c4-b330-1d53c77daf2e', 'Elevación de gemelos invertida en multipower', 'Gemelos', 'Máquina', 'Smith_Machine_Reverse_Calf_Raises/0.jpg', null),
  -- Barbell Seated Calf Raise
  ('92bb4035-ac90-5a94-b8f1-acda5ec5a9ee', 'Elevación de gemelos sentado con barra', 'Gemelos', 'Barra', 'Barbell_Seated_Calf_Raise/0.jpg', null),
  -- Seated Calf Raise
  ('d2dd003d-8d9e-57a5-ac56-3b7deeb023ae', 'Elevación de gemelos sentado en máquina', 'Gemelos', 'Máquina', 'Seated_Calf_Raise/0.jpg', null),
  -- Calf Raise On A Dumbbell
  ('d48cbc29-bf6b-5fb3-83ad-1424eac9cdfc', 'Elevación de gemelos sobre una mancuerna', 'Gemelos', 'Mancuernas', 'Calf_Raise_On_A_Dumbbell/0.jpg', null),
  -- Calf Press
  ('59d41d4b-911b-5818-b8eb-5cfcf9f470a2', 'Press de gemelos en máquina', 'Gemelos', 'Máquina', 'Calf_Press/0.jpg', null),
  -- Calf Press On The Leg Press Machine
  ('fd02e5f8-e268-5265-ade8-bd6bba68277d', 'Press de gemelos en prensa', 'Gemelos', 'Máquina', 'Calf_Press_On_The_Leg_Press_Machine/0.jpg', null),
  -- One-Legged Cable Kickback
  ('9cb4c300-41bf-5710-bc39-acb44ee66ecd', 'Patada de glúteo en polea', 'Glúteos', 'Polea', 'One-Legged_Cable_Kickback/0.jpg', null),
  -- Pull Through
  ('32281f2f-5abb-5d4b-9e5e-55b939bd7cf0', 'Pull through en polea', 'Glúteos', 'Polea', 'Pull_Through/0.jpg', null),
  -- Cable Rear Delt Fly
  ('fc6d55e4-0d58-5bfd-b03c-b4a9d457417b', 'Apertura posterior en polea', 'Hombros', 'Polea', 'Cable_Rear_Delt_Fly/0.jpg', null),
  -- Reverse Flyes
  ('ae5bcf11-147d-5070-8297-4d82dca997b6', 'Aperturas invertidas con mancuernas', 'Hombros', 'Mancuernas', 'Reverse_Flyes/0.jpg', null),
  -- Reverse Flyes With External Rotation
  ('a680be5e-fccd-574d-bcf4-c0cf58017797', 'Aperturas invertidas con rotación externa', 'Hombros', 'Mancuernas', 'Reverse_Flyes_With_External_Rotation/0.jpg', null),
  -- Reverse Machine Flyes
  ('c46f9e6f-2a03-5ecb-8ccf-1ac4a165fcd2', 'Aperturas invertidas en máquina', 'Hombros', 'Máquina', 'Reverse_Machine_Flyes/0.jpg', null),
  -- Clean and Press
  ('e87a782f-7c0a-55ff-95b1-2a8736988e5e', 'Cargada y press', 'Hombros', 'Barra', 'Clean_and_Press/0.jpg', null),
  -- Iron Cross
  ('cf58d232-fae0-5e21-8ac0-4a22b5d783fa', 'Cruz de hierro con mancuernas', 'Hombros', 'Mancuernas', 'Iron_Cross/0.jpg', null),
  -- Dumbbell Raise
  ('a38b2984-8fa9-55aa-b981-32ef9b44f2f4', 'Elevación con mancuernas', 'Hombros', 'Mancuernas', 'Dumbbell_Raise/0.jpg', null),
  -- Single Dumbbell Raise
  ('99d95cd8-d829-5fcf-9641-9ee4074b7898', 'Elevación con una mancuerna', 'Hombros', 'Mancuernas', 'Single_Dumbbell_Raise/0.jpg', null),
  -- Alternating Deltoid Raise
  ('1d0f2e3f-ed98-5d7f-a490-18b372a9192c', 'Elevación de deltoides alternada', 'Hombros', 'Mancuernas', 'Alternating_Deltoid_Raise/0.jpg', null),
  -- Standing Low-Pulley Deltoid Raise
  ('7a15dff1-3ad3-566a-af41-bd2d14eb9ed7', 'Elevación de deltoides en polea baja de pie', 'Hombros', 'Polea', 'Standing_Low-Pulley_Deltoid_Raise/0.jpg', null),
  -- Lying Rear Delt Raise
  ('054219ba-0646-5b69-85b8-883b870672ce', 'Elevación de deltoides posterior acostado', 'Hombros', 'Mancuernas', 'Lying_Rear_Delt_Raise/0.jpg', null),
  -- Barbell Incline Shoulder Raise
  ('44962a89-99ed-5a47-8e9e-35299448b5a3', 'Elevación de hombros en banco inclinado con barra', 'Hombros', 'Barra', 'Barbell_Incline_Shoulder_Raise/0.jpg', null),
  -- Dumbbell Incline Shoulder Raise
  ('cea910f8-fa64-5218-bee1-cdb93cf67963', 'Elevación de hombros inclinado con mancuernas', 'Hombros', 'Mancuernas', 'Dumbbell_Incline_Shoulder_Raise/0.jpg', null),
  -- Smith Incline Shoulder Raise
  ('ef655a62-d4ca-5255-84ec-f0f75476f90a', 'Elevación de hombros inclinado en multipower', 'Hombros', 'Barra', 'Smith_Incline_Shoulder_Raise/0.jpg', null),
  -- Dumbbell Scaption
  ('21b72e3c-4296-5cb7-8556-ce352163389d', 'Elevación en plano escapular con mancuernas', 'Hombros', 'Mancuernas', 'Dumbbell_Scaption/0.jpg', null),
  -- Standing Front Barbell Raise Over Head
  ('787a09f2-76af-5f8c-8496-338f3602abe1', 'Elevación frontal con barra por encima de la cabeza', 'Hombros', 'Barra', 'Standing_Front_Barbell_Raise_Over_Head/0.jpg', null),
  -- Standing Dumbbell Straight-Arm Front Delt Raise Above Head
  ('1d29ff1f-c343-537d-97e8-fe603cb4c0aa', 'Elevación frontal con brazos rectos por encima de la cabeza', 'Hombros', 'Mancuernas', 'Standing_Dumbbell_Straight-Arm_Front_Delt_Raise_Above_Head/0.jpg', null),
  -- Front Two-Dumbbell Raise
  ('6d2729fd-676e-5706-9387-4903bce22ec0', 'Elevación frontal con dos mancuernas', 'Hombros', 'Mancuernas', 'Front_Two-Dumbbell_Raise/0.jpg', null),
  -- Front Dumbbell Raise
  ('6d535045-7bec-55cd-bbd8-3080ee9edd81', 'Elevación frontal con mancuernas', 'Hombros', 'Mancuernas', 'Front_Dumbbell_Raise/0.jpg', null),
  -- Front Cable Raise
  ('dc3aee7e-452f-5672-87ed-2697c8f7f021', 'Elevación frontal en polea', 'Hombros', 'Polea', 'Front_Cable_Raise/0.jpg', null),
  -- Front Incline Dumbbell Raise
  ('f2733405-df25-55ad-babc-9f6c9cdde815', 'Elevación frontal inclinado con mancuernas', 'Hombros', 'Mancuernas', 'Front_Incline_Dumbbell_Raise/0.jpg', null),
  -- Side Laterals to Front Raise
  ('0c4601fc-5c0a-5ce2-9ba0-f48081f883ea', 'Elevación lateral a frontal', 'Hombros', 'Mancuernas', 'Side_Laterals_to_Front_Raise/0.jpg', null),
  -- One-Arm Side Laterals
  ('609af5f7-1be9-5132-b9f1-bc31dce35330', 'Elevación lateral a un brazo', 'Hombros', 'Mancuernas', 'One-Arm_Side_Laterals/0.jpg', null),
  -- Lying One-Arm Lateral Raise
  ('6dbfba41-d8f8-53c5-8d45-375659de138b', 'Elevación lateral acostado a un brazo', 'Hombros', 'Mancuernas', 'Lying_One-Arm_Lateral_Raise/0.jpg', null),
  -- Side Lateral Raise
  ('09f476a5-152c-562e-8f29-aee8e3545a8a', 'Elevación lateral con mancuernas', 'Hombros', 'Mancuernas', 'Side_Lateral_Raise/0.jpg', null),
  -- One-Arm Incline Lateral Raise
  ('eb9ea46f-2f16-533a-810a-ba391497f8db', 'Elevación lateral inclinado a un brazo', 'Hombros', 'Mancuernas', 'One-Arm_Incline_Lateral_Raise/0.jpg', null),
  -- Bent Over Low-Pulley Side Lateral
  ('b49a976d-dcc3-54e7-8602-6857634c1da1', 'Elevación lateral inclinado en polea baja', 'Hombros', 'Polea', 'Bent_Over_Low-Pulley_Side_Lateral/0.jpg', null),
  -- Seated Side Lateral Raise
  ('04482300-f728-5200-ae0e-a063d0527f4f', 'Elevación lateral sentado', 'Hombros', 'Mancuernas', 'Seated_Side_Lateral_Raise/0.jpg', null),
  -- Cable Seated Lateral Raise
  ('a6287e68-902a-5960-8822-36b7cdc9294c', 'Elevación lateral sentado en polea', 'Hombros', 'Polea', 'Cable_Seated_Lateral_Raise/0.jpg', null),
  -- Dumbbell Lying One-Arm Rear Lateral Raise
  ('827e64e1-2d8e-5982-a8c6-042d1cc01835', 'Elevación posterior acostado a un brazo', 'Hombros', 'Mancuernas', 'Dumbbell_Lying_One-Arm_Rear_Lateral_Raise/0.jpg', null),
  -- Dumbbell Lying Rear Lateral Raise
  ('6a97ac18-e93d-5235-b8e7-f18adac02894', 'Elevación posterior acostado con mancuernas', 'Hombros', 'Mancuernas', 'Dumbbell_Lying_Rear_Lateral_Raise/0.jpg', null),
  -- Bent Over Dumbbell Rear Delt Raise With Head On Bench
  ('a19acbec-ae13-5e3e-b1b3-195a47f85874', 'Elevación posterior con mancuernas apoyando la cabeza en el banco', 'Hombros', 'Mancuernas', 'Bent_Over_Dumbbell_Rear_Delt_Raise_With_Head_On_Bench/0.jpg', null),
  -- Seated Bent-Over Rear Delt Raise
  ('0504ccf4-0c12-5ca8-9e17-821297231716', 'Elevación posterior sentado inclinado', 'Hombros', 'Mancuernas', 'Seated_Bent-Over_Rear_Delt_Raise/0.jpg', null),
  -- Power Partials
  ('2ef045f6-00ac-58a4-a1cf-83114d9dbf8d', 'Elevaciones laterales parciales', 'Hombros', 'Mancuernas', 'Power_Partials/0.jpg', null),
  -- Straight Raises on Incline Bench
  ('58684217-fa65-500f-91f4-0768decfca77', 'Elevaciones rectas en banco inclinado', 'Hombros', 'Barra', 'Straight_Raises_on_Incline_Bench/0.jpg', null),
  -- Single-Arm Linear Jammer
  ('836998ee-9a2d-567f-94b9-c7531ee98966', 'Empuje lineal a un brazo en landmine', 'Hombros', 'Barra', 'Single-Arm_Linear_Jammer/0.jpg', null),
  -- Landmine Linear Jammer
  ('773af205-32b5-576e-a315-2e2972aba904', 'Empuje lineal en landmine', 'Hombros', 'Barra', 'Landmine_Linear_Jammer/0.jpg', null),
  -- Face Pull
  ('f192258f-91ac-54d7-8dee-46e9e139fb14', 'Face pull en polea', 'Hombros', 'Polea', 'Face_Pull/0.jpg', null),
  -- Standing Palm-In One-Arm Dumbbell Press
  ('c90236c7-f2fa-55b6-80eb-ade06b93abf7', 'Press a un brazo de pie palma hacia adentro', 'Hombros', 'Mancuernas', 'Standing_Palm-In_One-Arm_Dumbbell_Press/0.jpg', null),
  -- Standing Alternating Dumbbell Press
  ('e9b512cc-4783-58b4-92cc-9cb57a6500e9', 'Press alternado de pie con mancuernas', 'Hombros', 'Mancuernas', 'Standing_Alternating_Dumbbell_Press/0.jpg', null),
  -- See-Saw Press (Alternating Side Press)
  ('8ff80ba2-87cf-5d46-b138-08b2e359dd2a', 'Press alternado tipo serrucho', 'Hombros', 'Mancuernas', 'See-Saw_Press_Alternating_Side_Press/0.jpg', null),
  -- Anti-Gravity Press
  ('48ab224a-1d9c-5d9d-bcbe-81109d0ffc8a', 'Press antigravedad con barra', 'Hombros', 'Barra', 'Anti-Gravity_Press/0.jpg', null),
  -- Arnold Dumbbell Press
  ('d3906df5-b193-5ab5-ac76-120102523eac', 'Press Arnold', 'Hombros', 'Mancuernas', 'Arnold_Dumbbell_Press/0.jpg', null),
  -- Bradford/Rocky Presses
  ('746d4641-b7c3-5bcd-95ce-db2f1df5df5f', 'Press Bradford con barra', 'Hombros', 'Barra', 'Bradford_Rocky_Presses/0.jpg', null),
  -- Standing Bradford Press
  ('b87eef93-cf12-5ca1-9742-75fe91b2e1b3', 'Press Bradford de pie', 'Hombros', 'Barra', 'Standing_Bradford_Press/0.jpg', null),
  -- Cuban Press
  ('870aa3e1-e88b-50ef-955b-c3d7f1755053', 'Press cubano', 'Hombros', 'Mancuernas', 'Cuban_Press/0.jpg', null),
  -- Dumbbell One-Arm Shoulder Press
  ('60cc0cd0-402a-5215-aa1f-a8338815b1fa', 'Press de hombros a un brazo con mancuerna', 'Hombros', 'Mancuernas', 'Dumbbell_One-Arm_Shoulder_Press/0.jpg', null),
  -- Alternating Cable Shoulder Press
  ('34b4fa36-a059-5332-8858-79756d99f6cf', 'Press de hombros alternado en polea', 'Hombros', 'Polea', 'Alternating_Cable_Shoulder_Press/0.jpg', null),
  -- Barbell Shoulder Press
  ('0a37103c-b8cc-547a-856f-ffd0e54fc547', 'Press de hombros con barra', 'Hombros', 'Barra', 'Barbell_Shoulder_Press/0.jpg', null),
  -- Dumbbell Shoulder Press
  ('ebf8d004-830e-52dc-a5e1-0f49198e52dc', 'Press de hombros con mancuernas', 'Hombros', 'Mancuernas', 'Dumbbell_Shoulder_Press/0.jpg', null),
  -- Leverage Shoulder Press
  ('3891f48d-aa4a-5ade-8aa9-baa16cc2dd50', 'Press de hombros en máquina', 'Hombros', 'Máquina', 'Leverage_Shoulder_Press/0.jpg', null),
  -- Smith Machine Overhead Shoulder Press
  ('b535ba7b-0a8c-5f58-a703-a9a45514f7d2', 'Press de hombros en multipower', 'Hombros', 'Máquina', 'Smith_Machine_Overhead_Shoulder_Press/0.jpg', null),
  -- Cable Shoulder Press
  ('d56b44fe-fc0a-546f-9ca5-233101b58db2', 'Press de hombros en polea', 'Hombros', 'Polea', 'Cable_Shoulder_Press/0.jpg', null),
  -- Seated Cable Shoulder Press
  ('a2f00e3f-e602-5f9e-a4b6-d783893201fb', 'Press de hombros sentado en polea', 'Hombros', 'Polea', 'Seated_Cable_Shoulder_Press/0.jpg', null),
  -- Standing Dumbbell Press
  ('67b1aff3-11fd-5158-9af8-b9874f48622c', 'Press de pie con mancuernas', 'Hombros', 'Mancuernas', 'Standing_Dumbbell_Press/0.jpg', null),
  -- Standing Palms-In Dumbbell Press
  ('c0ab303f-91fa-580a-b325-a785a7759bc1', 'Press de pie con palmas enfrentadas', 'Hombros', 'Mancuernas', 'Standing_Palms-In_Dumbbell_Press/0.jpg', null),
  -- Standing Military Press
  ('454d3cb8-e60c-58c8-9691-242509efbb8b', 'Press militar de pie', 'Hombros', 'Barra', 'Standing_Military_Press/0.jpg', null),
  -- Machine Shoulder (Military) Press
  ('ef3ec512-0635-54f3-9a3e-06fed382f55e', 'Press militar en máquina', 'Hombros', 'Máquina', 'Machine_Shoulder_Military_Press/0.jpg', null),
  -- Seated Barbell Military Press
  ('ae535add-6ff4-5683-b573-4d68b77321e7', 'Press militar sentado con barra', 'Hombros', 'Barra', 'Seated_Barbell_Military_Press/0.jpg', null),
  -- Seated Dumbbell Press
  ('69a9a480-36c6-57d5-b3ec-2e5006dbc1bc', 'Press sentado con mancuernas', 'Hombros', 'Mancuernas', 'Seated_Dumbbell_Press/0.jpg', null),
  -- Standing Barbell Press Behind Neck
  ('6389afbc-7b96-5b79-a4cd-a6e95f4c557f', 'Press tras nuca de pie con barra', 'Hombros', 'Barra', 'Standing_Barbell_Press_Behind_Neck/0.jpg', null),
  -- Low Pulley Row To Neck
  ('26dd5bcc-d55f-5bb1-970e-aa6ac0f80a32', 'Remo al cuello en polea baja', 'Hombros', 'Polea', 'Low_Pulley_Row_To_Neck/0.jpg', null),
  -- Dumbbell One-Arm Upright Row
  ('1a475629-122d-5897-a03d-898978554aa2', 'Remo al mentón a un brazo con mancuerna', 'Hombros', 'Mancuernas', 'Dumbbell_One-Arm_Upright_Row/0.jpg', null),
  -- Smith Machine One-Arm Upright Row
  ('94c123b9-4bf5-57b4-83ce-b38e241c573f', 'Remo al mentón a un brazo en multipower', 'Hombros', 'Máquina', 'Smith_Machine_One-Arm_Upright_Row/0.jpg', null),
  -- Upright Barbell Row
  ('9a2f8a43-2266-59c9-9c5f-49272947f628', 'Remo al mentón con barra', 'Hombros', 'Barra', 'Upright_Barbell_Row/0.jpg', null),
  -- Barbell Rear Delt Row
  ('9a4e7c1c-8160-505d-ba83-bc0b267adf43', 'Remo para deltoides posterior con barra', 'Hombros', 'Barra', 'Barbell_Rear_Delt_Row/0.jpg', null),
  -- Cable Rope Rear-Delt Rows
  ('4c63b598-608a-536e-ae35-8e8c76a0f563', 'Remo para deltoides posterior en polea con cuerda', 'Hombros', 'Polea', 'Cable_Rope_Rear-Delt_Rows/0.jpg', null),
  -- External Rotation
  ('bf6b79d4-2c22-585f-948a-7275165082a6', 'Rotación externa con mancuerna', 'Hombros', 'Mancuernas', 'External_Rotation/0.jpg', null),
  -- External Rotation with Cable
  ('cecd3b51-4621-500e-964c-b24c2fbfcb41', 'Rotación externa en polea', 'Hombros', 'Polea', 'External_Rotation_with_Cable/0.jpg', null),
  -- Cable Internal Rotation
  ('33778cbb-c5f8-59af-954b-5d2261ccd043', 'Rotación interna en polea', 'Hombros', 'Polea', 'Cable_Internal_Rotation/0.jpg', null),
  -- Dumbbell Clean
  ('34cf6418-e180-543c-9fc5-26c162c782ab', 'Cargada con mancuernas', 'Isquios', 'Mancuernas', 'Dumbbell_Clean/0.jpg', null),
  -- Power Clean
  ('d0ecefb9-cee4-5381-b9ab-014cf8697626', 'Cargada de potencia', 'Isquios', 'Barra', 'Power_Clean/0.jpg', null),
  -- Smith Machine Hang Power Clean
  ('e9b34eb3-18fe-5f91-b038-b4d9ca7b4a52', 'Cargada de potencia en multipower', 'Isquios', 'Máquina', 'Smith_Machine_Hang_Power_Clean/0.jpg', null),
  -- Standing Leg Curl
  ('90a7c5a7-0fe1-525c-ada4-a967adb3590b', 'Curl de pierna de pie en máquina', 'Isquios', 'Máquina', 'Standing_Leg_Curl/0.jpg', null),
  -- Lying Leg Curls
  ('fa5ea7b5-9907-5c77-99a7-457768db3cca', 'Curl de piernas acostado en máquina', 'Isquios', 'Máquina', 'Lying_Leg_Curls/0.jpg', null),
  -- Seated Leg Curl
  ('3930c640-5575-56c4-b730-1b274510e880', 'Curl de piernas sentado en máquina', 'Isquios', 'Máquina', 'Seated_Leg_Curl/0.jpg', null),
  -- Reverse Hyperextension
  ('41656bae-ddc8-5f25-b45f-1f76ac7ceb6d', 'Hiperextensión invertida', 'Isquios', 'Máquina', 'Reverse_Hyperextension/0.jpg', null),
  -- Stiff-Legged Barbell Deadlift
  ('2c9d635d-a63f-5734-8936-c0992312ffc9', 'Peso muerto con barra y piernas rígidas', 'Isquios', 'Barra', 'Stiff-Legged_Barbell_Deadlift/0.jpg', null),
  -- Stiff-Legged Dumbbell Deadlift
  ('d84569c9-59e8-54a3-856a-75103e69c140', 'Peso muerto con mancuernas y piernas rígidas', 'Isquios', 'Mancuernas', 'Stiff-Legged_Dumbbell_Deadlift/0.jpg', null),
  -- Smith Machine Stiff-Legged Deadlift
  ('2537889b-ef76-5108-99d4-2a59e190d99b', 'Peso muerto piernas rígidas en multipower', 'Isquios', 'Máquina', 'Smith_Machine_Stiff-Legged_Deadlift/0.jpg', null),
  -- Romanian Deadlift
  ('b547c370-660f-55ed-a9ca-b5b704ca8240', 'Peso muerto rumano', 'Isquios', 'Barra', 'Romanian_Deadlift/0.jpg', null),
  -- Snatch Pull
  ('a29b77bc-a417-5af3-894d-ddc565776d93', 'Tirón de arranque', 'Isquios', 'Barra', 'Snatch_Pull/0.jpg', null),
  -- Stiff Leg Barbell Good Morning
  ('6f4dccc9-a0c4-5e29-9f2a-87b3a06ec025', 'Buenos días con barra y piernas rígidas', 'Lumbares', 'Barra', 'Stiff_Leg_Barbell_Good_Morning/0.jpg', null),
  -- Barbell Deadlift
  ('ceff1ef5-7656-5110-a3ce-f7f63d45a73e', 'Peso muerto con barra', 'Lumbares', 'Barra', 'Barbell_Deadlift/0.jpg', null),
  -- One-Arm Flat Bench Dumbbell Flye
  ('50500667-deb7-55e3-a840-062ca26d03a7', 'Apertura a un brazo en banco plano', 'Pecho', 'Mancuernas', 'One-Arm_Flat_Bench_Dumbbell_Flye/0.jpg', null),
  -- Incline Cable Flye
  ('43a0bd76-4608-578d-8a60-381fd3f6b8a9', 'Apertura inclinada en polea', 'Pecho', 'Polea', 'Incline_Cable_Flye/0.jpg', null),
  -- Dumbbell Flyes
  ('53b17dcf-314a-50c1-920a-c33604791260', 'Aperturas con mancuernas', 'Pecho', 'Mancuernas', 'Dumbbell_Flyes/0.jpg', null),
  -- Decline Dumbbell Flyes
  ('e56a83f9-2a02-511f-b885-0a4657d9d0d3', 'Aperturas declinadas con mancuernas', 'Pecho', 'Mancuernas', 'Decline_Dumbbell_Flyes/0.jpg', null),
  -- Flat Bench Cable Flyes
  ('d5257b6a-03ab-5a1e-8899-a5a5af2b2c0d', 'Aperturas en polea en banco plano', 'Pecho', 'Polea', 'Flat_Bench_Cable_Flyes/0.jpg', null),
  -- Incline Dumbbell Flyes - With A Twist
  ('e8f00528-fad9-5e7d-8634-38017635311d', 'Aperturas inclinadas con giro', 'Pecho', 'Mancuernas', 'Incline_Dumbbell_Flyes_-_With_A_Twist/0.jpg', null),
  -- Incline Dumbbell Flyes
  ('baa371d5-03a7-5937-a318-032d23b39745', 'Aperturas inclinadas con mancuernas', 'Pecho', 'Mancuernas', 'Incline_Dumbbell_Flyes/0.jpg', null),
  -- Around The Worlds
  ('0a12589f-7d1c-5aa1-8c61-fb4d5979cdbf', 'Around the world con mancuernas', 'Pecho', 'Mancuernas', 'Around_The_Worlds/0.jpg', null),
  -- Single-Arm Cable Crossover
  ('1ecf06ef-f88a-5d80-a162-dcec5ddb2b63', 'Cruce de polea a un brazo', 'Pecho', 'Polea', 'Single-Arm_Cable_Crossover/0.jpg', null),
  -- Cable Crossover
  ('9b783783-85e7-5a5c-8a23-4923f4c5e9d7', 'Cruce de poleas', 'Pecho', 'Polea', 'Cable_Crossover/0.jpg', null),
  -- Low Cable Crossover
  ('905e0f8d-6b9f-5138-8ce8-9b9c042102cc', 'Cruce de poleas bajas', 'Pecho', 'Polea', 'Low_Cable_Crossover/0.jpg', null),
  -- Cable Iron Cross
  ('1911b36e-8703-5464-ace9-835722cce0e5', 'Cruz de hierro en poleas', 'Pecho', 'Polea', 'Cable_Iron_Cross/0.jpg', null),
  -- Front Raise And Pullover
  ('8196d114-078a-5dd6-950a-132ae799d203', 'Elevación frontal y pullover con barra', 'Pecho', 'Barra', 'Front_Raise_And_Pullover/0.jpg', null),
  -- Butterfly
  ('72f321a3-08ab-566a-8b85-d7a5039f5379', 'Pec deck (mariposa)', 'Pecho', 'Máquina', 'Butterfly/0.jpg', null),
  -- Neck Press
  ('60ec24fd-8cac-5c2c-ba0a-eab6f9fe6886', 'Press al cuello con barra', 'Pecho', 'Barra', 'Neck_Press/0.jpg', null),
  -- One Arm Dumbbell Bench Press
  ('ea8235ea-76a3-5a05-ba55-c38d0c0d3c6a', 'Press de banca a un brazo con mancuerna', 'Pecho', 'Mancuernas', 'One_Arm_Dumbbell_Bench_Press/0.jpg', null),
  -- Barbell Bench Press - Medium Grip
  ('51ec8e38-bcb1-57ed-bf47-0ec0a1492982', 'Press de banca con barra', 'Pecho', 'Barra', 'Barbell_Bench_Press_-_Medium_Grip/0.jpg', null),
  -- Wide-Grip Barbell Bench Press
  ('3280ab56-4c74-5752-aa8b-3d240a8f9a64', 'Press de banca con barra agarre ancho', 'Pecho', 'Barra', 'Wide-Grip_Barbell_Bench_Press/0.jpg', null),
  -- Dumbbell Bench Press
  ('82249784-9ed5-5158-be53-3065d3de4f89', 'Press de banca con mancuernas', 'Pecho', 'Mancuernas', 'Dumbbell_Bench_Press/0.jpg', null),
  -- Dumbbell Bench Press with Neutral Grip
  ('b96214e7-4777-54fe-aa38-50f03ce14380', 'Press de banca con mancuernas agarre neutro', 'Pecho', 'Mancuernas', 'Dumbbell_Bench_Press_with_Neutral_Grip/0.jpg', null),
  -- Smith Machine Decline Press
  ('980e4ef4-47d6-5d02-88ea-578a17b940f0', 'Press de banca declinado en multipower', 'Pecho', 'Máquina', 'Smith_Machine_Decline_Press/0.jpg', null),
  -- Machine Bench Press
  ('47a5b002-fd55-5751-84ff-c945ab243bed', 'Press de banca en máquina', 'Pecho', 'Máquina', 'Machine_Bench_Press/0.jpg', null),
  -- Smith Machine Bench Press
  ('f25f5f0c-3984-5060-9b8e-5166ab1571a5', 'Press de banca en multipower', 'Pecho', 'Máquina', 'Smith_Machine_Bench_Press/0.jpg', null),
  -- Barbell Guillotine Bench Press
  ('1ee34645-0d8b-51d9-a2cd-50317c98a8ea', 'Press de banca guillotina con barra', 'Pecho', 'Barra', 'Barbell_Guillotine_Bench_Press/0.jpg', null),
  -- Leverage Chest Press
  ('035d1048-ea5f-574d-a031-14b4f8096ab0', 'Press de pecho en máquina', 'Pecho', 'Máquina', 'Leverage_Chest_Press/0.jpg', null),
  -- Cable Chest Press
  ('be0d6369-4cf4-5d23-9564-74ab0349a3fb', 'Press de pecho en polea', 'Pecho', 'Polea', 'Cable_Chest_Press/0.jpg', null),
  -- Standing Cable Chest Press
  ('7ea61f1a-931e-5c12-b345-b6a8b35d4ca5', 'Press de pecho en polea de pie', 'Pecho', 'Polea', 'Standing_Cable_Chest_Press/0.jpg', null),
  -- Decline Barbell Bench Press
  ('da4ea9eb-51e7-5b56-8056-6af1b5e5d500', 'Press declinado con barra', 'Pecho', 'Barra', 'Decline_Barbell_Bench_Press/0.jpg', null),
  -- Wide-Grip Decline Barbell Bench Press
  ('14dda7c4-5d7b-5941-9fbc-54cce06d367a', 'Press declinado con barra agarre ancho', 'Pecho', 'Barra', 'Wide-Grip_Decline_Barbell_Bench_Press/0.jpg', null),
  -- Decline Dumbbell Bench Press
  ('2eb73e2d-143b-5732-9a55-bf0552085b26', 'Press declinado con mancuernas', 'Pecho', 'Mancuernas', 'Decline_Dumbbell_Bench_Press/0.jpg', null),
  -- Leverage Decline Chest Press
  ('afc95ab8-7779-56ae-b9a5-7892435ce556', 'Press declinado de pecho en máquina', 'Pecho', 'Máquina', 'Leverage_Decline_Chest_Press/0.jpg', null),
  -- Decline Smith Press
  ('fe10cc1b-319b-58c6-a81f-243fd7509874', 'Press declinado en multipower', 'Pecho', 'Máquina', 'Decline_Smith_Press/0.jpg', null),
  -- Barbell Incline Bench Press - Medium Grip
  ('526dbbb1-339f-51d4-b0f3-277053495749', 'Press inclinado con barra', 'Pecho', 'Barra', 'Barbell_Incline_Bench_Press_-_Medium_Grip/0.jpg', null),
  -- Incline Dumbbell Press
  ('5d635cb9-6435-57b8-b70d-856994502a3b', 'Press inclinado con mancuernas', 'Pecho', 'Mancuernas', 'Incline_Dumbbell_Press/0.jpg', null),
  -- Hammer Grip Incline DB Bench Press
  ('3aa9565b-c673-5b5d-b81e-757f174c8058', 'Press inclinado con mancuernas agarre martillo', 'Pecho', 'Mancuernas', 'Hammer_Grip_Incline_DB_Bench_Press/0.jpg', null),
  -- Incline Dumbbell Bench With Palms Facing In
  ('efb3dafc-ad9d-567f-8b0e-54c9ba18bb2b', 'Press inclinado con mancuernas palmas enfrentadas', 'Pecho', 'Mancuernas', 'Incline_Dumbbell_Bench_With_Palms_Facing_In/0.jpg', null),
  -- Leverage Incline Chest Press
  ('499650cb-19bb-592b-af09-f7de5e35b1c6', 'Press inclinado de pecho en máquina', 'Pecho', 'Máquina', 'Leverage_Incline_Chest_Press/0.jpg', null),
  -- Smith Machine Incline Bench Press
  ('3975b067-2e88-54a5-a3d0-03607b2b9aa7', 'Press inclinado en multipower', 'Pecho', 'Máquina', 'Smith_Machine_Incline_Bench_Press/0.jpg', null),
  -- Incline Cable Chest Press
  ('854db727-0f2c-5e02-a93c-4b1633094749', 'Press inclinado en polea', 'Pecho', 'Polea', 'Incline_Cable_Chest_Press/0.jpg', null),
  -- Bent-Arm Dumbbell Pullover
  ('e4c85828-e9de-5f82-963e-b3aea6f01021', 'Pullover con mancuerna con brazos flexionados', 'Pecho', 'Mancuernas', 'Bent-Arm_Dumbbell_Pullover/0.jpg', null),
  -- Straight-Arm Dumbbell Pullover
  ('50f0705e-c0c6-565b-8286-3feaa10d7dad', 'Pullover con mancuerna con brazos rectos', 'Pecho', 'Mancuernas', 'Straight-Arm_Dumbbell_Pullover/0.jpg', null),
  -- Wide-Grip Decline Barbell Pullover
  ('01ef992d-dd4b-573a-b92e-806eaa404002', 'Pullover declinado con barra agarre ancho', 'Pecho', 'Barra', 'Wide-Grip_Decline_Barbell_Pullover/0.jpg', null),
  -- Barbell Shrug
  ('2e0389aa-181f-5052-b7be-d80398e20e10', 'Encogimiento de hombros con barra', 'Trapecios', 'Barra', 'Barbell_Shrug/0.jpg', null),
  -- Barbell Shrug Behind The Back
  ('139542cd-2775-55e3-8fd7-69ade77d7e78', 'Encogimiento de hombros con barra por detrás', 'Trapecios', 'Barra', 'Barbell_Shrug_Behind_The_Back/0.jpg', null),
  -- Dumbbell Shrug
  ('c83ef241-7a21-5808-bee1-18aca40124ea', 'Encogimiento de hombros con mancuernas', 'Trapecios', 'Mancuernas', 'Dumbbell_Shrug/0.jpg', null),
  -- Leverage Shrug
  ('eeae2753-93ae-53ba-b01d-d08af09d33b8', 'Encogimiento de hombros en máquina', 'Trapecios', 'Máquina', 'Leverage_Shrug/0.jpg', null),
  -- Calf-Machine Shoulder Shrug
  ('b157956f-ea20-5b63-b658-d142be349ff7', 'Encogimiento de hombros en máquina de gemelos', 'Trapecios', 'Máquina', 'Calf-Machine_Shoulder_Shrug/0.jpg', null),
  -- Cable Shrugs
  ('49257353-2f0b-50bc-8d1a-60900b04d475', 'Encogimiento de hombros en polea', 'Trapecios', 'Polea', 'Cable_Shrugs/0.jpg', null),
  -- Smith Machine Behind the Back Shrug
  ('9bc49f68-a9e2-50ea-84f0-573c087de3fa', 'Encogimiento por detrás en multipower', 'Trapecios', 'Máquina', 'Smith_Machine_Behind_the_Back_Shrug/0.jpg', null),
  -- Standing Dumbbell Upright Row
  ('d603e38a-3ded-5ad6-8e71-5ed7fc61e08c', 'Remo al mentón de pie con mancuernas', 'Trapecios', 'Mancuernas', 'Standing_Dumbbell_Upright_Row/0.jpg', null),
  -- Smith Machine Upright Row
  ('5afbe70d-2384-5045-a004-e72f7684d1b3', 'Remo al mentón en multipower', 'Trapecios', 'Máquina', 'Smith_Machine_Upright_Row/0.jpg', null),
  -- Upright Cable Row
  ('624271e6-49ba-5116-8901-ab4b918d3c86', 'Remo al mentón en polea', 'Trapecios', 'Polea', 'Upright_Cable_Row/0.jpg', null),
  -- Triceps Pushdown
  ('2065645c-880d-585e-9505-5ac45135023b', 'Empuje de tríceps en polea', 'Tríceps', 'Polea', 'Triceps_Pushdown/0.jpg', null),
  -- Reverse Grip Triceps Pushdown
  ('31be83be-b38d-5aad-92df-05c52ba0e36a', 'Empuje de tríceps en polea agarre supino', 'Tríceps', 'Polea', 'Reverse_Grip_Triceps_Pushdown/0.jpg', null),
  -- Triceps Pushdown - V-Bar Attachment
  ('a5490ece-c957-5971-9d2d-9fdfd71ca4d6', 'Empuje de tríceps en polea con barra V', 'Tríceps', 'Polea', 'Triceps_Pushdown_-_V-Bar_Attachment/0.jpg', null),
  -- Triceps Pushdown - Rope Attachment
  ('d1dd3961-3f27-54f7-b412-38a22b135246', 'Empuje de tríceps en polea con cuerda', 'Tríceps', 'Polea', 'Triceps_Pushdown_-_Rope_Attachment/0.jpg', null),
  -- One Arm Pronated Dumbbell Triceps Extension
  ('eebfab47-0847-5e2c-894c-1cd7a9d0da52', 'Extensión de tríceps a un brazo agarre pronado', 'Tríceps', 'Mancuernas', 'One_Arm_Pronated_Dumbbell_Triceps_Extension/0.jpg', null),
  -- One Arm Supinated Dumbbell Triceps Extension
  ('48ecf4b8-12ba-59e0-99dd-87cbdf1e2818', 'Extensión de tríceps a un brazo agarre supinado', 'Tríceps', 'Mancuernas', 'One_Arm_Supinated_Dumbbell_Triceps_Extension/0.jpg', null),
  -- Dumbbell One-Arm Triceps Extension
  ('93dff429-0091-5ced-a363-e95ba453436d', 'Extensión de tríceps a un brazo con mancuerna', 'Tríceps', 'Mancuernas', 'Dumbbell_One-Arm_Triceps_Extension/0.jpg', null),
  -- Cable One Arm Tricep Extension
  ('79bf3bf2-334e-5a6b-a67e-b09677c0bc31', 'Extensión de tríceps a un brazo en polea', 'Tríceps', 'Polea', 'Cable_One_Arm_Tricep_Extension/0.jpg', null),
  -- Standing Low-Pulley One-Arm Triceps Extension
  ('2900445b-fb9e-5859-95d5-003395167a29', 'Extensión de tríceps a un brazo en polea baja', 'Tríceps', 'Polea', 'Standing_Low-Pulley_One-Arm_Triceps_Extension/0.jpg', null),
  -- Lying Close-Grip Barbell Triceps Extension Behind The Head
  ('26442959-16a5-5be6-bd1b-3987d505e536', 'Extensión de tríceps acostado con barra tras la cabeza', 'Tríceps', 'Barra', 'Lying_Close-Grip_Barbell_Triceps_Extension_Behind_The_Head/0.jpg', null),
  -- Lying Dumbbell Tricep Extension
  ('3c887c01-b207-52d1-afe8-b5051e2e22c2', 'Extensión de tríceps acostado con mancuernas', 'Tríceps', 'Mancuernas', 'Lying_Dumbbell_Tricep_Extension/0.jpg', null),
  -- Cable Lying Triceps Extension
  ('e8bbf21a-b811-5756-852d-c0947a8412a4', 'Extensión de tríceps acostado en polea', 'Tríceps', 'Polea', 'Cable_Lying_Triceps_Extension/0.jpg', null),
  -- Dumbbell Tricep Extension -Pronated Grip
  ('dea1a458-675c-5a07-ad3e-abce3bd019d9', 'Extensión de tríceps con mancuernas agarre pronado', 'Tríceps', 'Mancuernas', 'Dumbbell_Tricep_Extension_-Pronated_Grip/0.jpg', null),
  -- Standing One-Arm Dumbbell Triceps Extension
  ('d75713c4-5349-5210-9027-090941f79c05', 'Extensión de tríceps de pie a un brazo', 'Tríceps', 'Mancuernas', 'Standing_One-Arm_Dumbbell_Triceps_Extension/0.jpg', null),
  -- Standing Overhead Barbell Triceps Extension
  ('ef6dd225-c124-51ff-8294-d77fedf73d19', 'Extensión de tríceps de pie con barra sobre la cabeza', 'Tríceps', 'Barra', 'Standing_Overhead_Barbell_Triceps_Extension/0.jpg', null),
  -- Standing Dumbbell Triceps Extension
  ('a00819be-7ae2-54ec-bcb3-ba4aa348531f', 'Extensión de tríceps de pie con mancuernas', 'Tríceps', 'Mancuernas', 'Standing_Dumbbell_Triceps_Extension/0.jpg', null),
  -- Kneeling Cable Triceps Extension
  ('416b5487-4d60-5a58-9c86-deb57c9d1f0d', 'Extensión de tríceps de rodillas en polea', 'Tríceps', 'Polea', 'Kneeling_Cable_Triceps_Extension/0.jpg', null),
  -- Decline EZ Bar Triceps Extension
  ('72f5c004-4722-5e1e-8d14-0d776a2b48c8', 'Extensión de tríceps declinado con barra Z', 'Tríceps', 'Barra', 'Decline_EZ_Bar_Triceps_Extension/0.jpg', null),
  -- Decline Dumbbell Triceps Extension
  ('c1c8bf0a-ae4e-5fd5-a3b5-d7d94a9f2bb9', 'Extensión de tríceps declinado con mancuernas', 'Tríceps', 'Mancuernas', 'Decline_Dumbbell_Triceps_Extension/0.jpg', null),
  -- Machine Triceps Extension
  ('2aafe783-d227-5ebb-b91e-fbbe70b76cc7', 'Extensión de tríceps en máquina', 'Tríceps', 'Máquina', 'Machine_Triceps_Extension/0.jpg', null),
  -- Low Cable Triceps Extension
  ('f4b32d04-4172-5578-8d3c-0921a55bcf59', 'Extensión de tríceps en polea baja', 'Tríceps', 'Polea', 'Low_Cable_Triceps_Extension/0.jpg', null),
  -- Incline Barbell Triceps Extension
  ('750b40b5-3293-519d-9454-7f7aa5a1062a', 'Extensión de tríceps inclinado con barra', 'Tríceps', 'Barra', 'Incline_Barbell_Triceps_Extension/0.jpg', null),
  -- Cable Incline Triceps Extension
  ('1297d861-159f-597a-a4df-054f3ab38c3a', 'Extensión de tríceps inclinado en polea', 'Tríceps', 'Polea', 'Cable_Incline_Triceps_Extension/0.jpg', null),
  -- Triceps Overhead Extension with Rope
  ('768a614f-c129-541a-aabf-92baebade318', 'Extensión de tríceps sobre la cabeza con cuerda', 'Tríceps', 'Polea', 'Triceps_Overhead_Extension_with_Rope/0.jpg', null),
  -- Cable Rope Overhead Triceps Extension
  ('f44bff44-9071-5f72-8c0e-5bb749f8d355', 'Extensión de tríceps sobre la cabeza en polea con cuerda', 'Tríceps', 'Polea', 'Cable_Rope_Overhead_Triceps_Extension/0.jpg', null),
  -- Dip Machine
  ('c924b59e-68cc-54e3-a6ed-e58ad1b46794', 'Fondos en máquina', 'Tríceps', 'Máquina', 'Dip_Machine/0.jpg', null),
  -- Tricep Dumbbell Kickback
  ('96a15681-78ca-5b16-8efa-a6be9dd26b6b', 'Patada de tríceps con mancuernas', 'Tríceps', 'Mancuernas', 'Tricep_Dumbbell_Kickback/0.jpg', null),
  -- Standing Bent-Over Two-Arm Dumbbell Triceps Extension
  ('0f822e9a-90a6-54b0-9088-b8346570d54c', 'Patada de tríceps de pie a dos brazos', 'Tríceps', 'Mancuernas', 'Standing_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension/0.jpg', null),
  -- Standing Bent-Over One-Arm Dumbbell Triceps Extension
  ('b0edc836-256c-50a6-bd0e-12c70f04715b', 'Patada de tríceps de pie a un brazo', 'Tríceps', 'Mancuernas', 'Standing_Bent-Over_One-Arm_Dumbbell_Triceps_Extension/0.jpg', null),
  -- Seated Bent-Over Two-Arm Dumbbell Triceps Extension
  ('b98aeaeb-698d-5b0b-934e-416954920e60', 'Patada de tríceps sentado inclinado a dos brazos', 'Tríceps', 'Mancuernas', 'Seated_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension/0.jpg', null),
  -- Seated Bent-Over One-Arm Dumbbell Triceps Extension
  ('7e5c46ac-c3dc-5359-83af-6b24a842e405', 'Patada de tríceps sentado inclinado a un brazo', 'Tríceps', 'Mancuernas', 'Seated_Bent-Over_One-Arm_Dumbbell_Triceps_Extension/0.jpg', null),
  -- Close-Grip Dumbbell Press
  ('20866fa7-64a4-59aa-9ca7-0cdd14e5defa', 'Press cerrado con mancuernas', 'Tríceps', 'Mancuernas', 'Close-Grip_Dumbbell_Press/0.jpg', null),
  -- Decline Close-Grip Bench To Skull Crusher
  ('70a6ffb5-3b5f-5c0b-b700-38ed986f7bd6', 'Press cerrado declinado a rompecráneos', 'Tríceps', 'Barra', 'Decline_Close-Grip_Bench_To_Skull_Crusher/0.jpg', null),
  -- Smith Machine Close-Grip Bench Press
  ('690de796-ec20-5800-b69e-8f8d52681367', 'Press cerrado en multipower', 'Tríceps', 'Máquina', 'Smith_Machine_Close-Grip_Bench_Press/0.jpg', null),
  -- Close-Grip EZ-Bar Press
  ('db239025-102e-581d-bef9-8d838bb9712d', 'Press con barra Z agarre cerrado', 'Tríceps', 'Barra Z', 'Close-Grip_EZ-Bar_Press/0.jpg', null),
  -- Close-Grip Barbell Bench Press
  ('7395b85a-be75-5e65-85e3-a341cdff2883', 'Press de banca con barra agarre cerrado', 'Tríceps', 'Barra', 'Close-Grip_Barbell_Bench_Press/0.jpg', null),
  -- Reverse Triceps Bench Press
  ('2ba4846d-5aa6-53e0-b28c-3becf7165d9e', 'Press de banca invertido para tríceps', 'Tríceps', 'Barra', 'Reverse_Triceps_Bench_Press/0.jpg', null),
  -- Lying Close-Grip Barbell Triceps Press To Chin
  ('a109f5e6-3ad7-5c23-80b4-131095245ea0', 'Press de tríceps acostado con barra al mentón', 'Tríceps', 'Barra Z', 'Lying_Close-Grip_Barbell_Triceps_Press_To_Chin/0.jpg', null),
  -- Lying Triceps Press
  ('d8c3d876-79b1-59c9-9cd8-4ed1fcf315eb', 'Press de tríceps acostado con barra Z', 'Tríceps', 'Barra Z', 'Lying_Triceps_Press/0.jpg', null),
  -- Seated Triceps Press
  ('84f5ddfd-acab-5a4c-8ac0-7e47e3050649', 'Press de tríceps sentado con mancuerna', 'Tríceps', 'Mancuernas', 'Seated_Triceps_Press/0.jpg', null),
  -- One Arm Floor Press
  ('1eb20e7b-4074-584b-a7b9-fcf8ea778c2b', 'Press en el piso a un brazo', 'Tríceps', 'Barra', 'One_Arm_Floor_Press/0.jpg', null),
  -- JM Press
  ('7ab41c60-c432-5391-8bbd-a93db316b179', 'Press JM con barra', 'Tríceps', 'Barra', 'JM_Press/0.jpg', null),
  -- Tate Press
  ('e38678c3-1593-503b-8c58-286113eb7194', 'Press Tate', 'Tríceps', 'Mancuernas', 'Tate_Press/0.jpg', null),
  -- EZ-Bar Skullcrusher
  ('fcfd2db4-212a-5d24-89f6-bb66a916bfd7', 'Rompecráneos con barra Z', 'Tríceps', 'Barra Z', 'EZ-Bar_Skullcrusher/0.jpg', null)
on conflict (id) do update set
  nombre         = excluded.nombre,
  grupo_muscular = excluded.grupo_muscular,
  equipamiento   = excluded.equipamiento,
  imagen_url     = excluded.imagen_url;
