-- =====================================================================
-- GymApp · 0001 · Schema base
-- =====================================================================
-- Todas las tablas viven en `public`. Los ids son uuid generados por el
-- cliente (para poder escribir offline y sincronizar despues) o por la
-- base si el cliente no manda ninguno.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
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

comment on column public.profiles.descanso_seg is
  'Descanso por defecto entre series, en segundos. Se puede pisar por ejercicio.';

-- ---------------------------------------------------------------------
-- ejercicios · user_id null = catalogo publico
-- ---------------------------------------------------------------------
create table if not exists public.ejercicios (
  id              uuid primary key default gen_random_uuid(),
  nombre          text not null,
  grupo_muscular  text,
  equipamiento    text,
  imagen_url      text,
  video_url       text,
  user_id         uuid references auth.users (id) on delete cascade,
  created_at      timestamptz not null default now()
);

create index if not exists ejercicios_user_id_idx on public.ejercicios (user_id);
create index if not exists ejercicios_grupo_idx   on public.ejercicios (grupo_muscular);
create index if not exists ejercicios_nombre_idx  on public.ejercicios (lower(nombre));
-- El catalogo publico no puede tener nombres repetidos: hace que el seed
-- sea idempotente y evita duplicados al re-sembrar.
create unique index if not exists ejercicios_catalogo_nombre_key
  on public.ejercicios (lower(nombre)) where user_id is null;

-- ---------------------------------------------------------------------
-- rutinas
-- ---------------------------------------------------------------------
create table if not exists public.rutinas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  nombre      text not null,
  orden       int  not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists rutinas_user_orden_idx on public.rutinas (user_id, orden);

-- ---------------------------------------------------------------------
-- rutina_ejercicios
-- ---------------------------------------------------------------------
create table if not exists public.rutina_ejercicios (
  id                uuid primary key default gen_random_uuid(),
  rutina_id         uuid not null references public.rutinas (id) on delete cascade,
  ejercicio_id      uuid not null references public.ejercicios (id) on delete restrict,
  orden             int  not null default 0,
  series_objetivo   int  not null default 3,
  reps_min          int  not null default 8,
  reps_max          int  not null default 12,
  descanso_seg      int
);

create index if not exists rutina_ejercicios_rutina_idx on public.rutina_ejercicios (rutina_id, orden);

-- ---------------------------------------------------------------------
-- sesiones
-- ---------------------------------------------------------------------
create table if not exists public.sesiones (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  rutina_id   uuid references public.rutinas (id) on delete set null,
  fecha       date not null default (now() at time zone 'utc')::date,
  inicio      timestamptz not null default now(),
  fin         timestamptz,
  notas       text
);

create index if not exists sesiones_user_fecha_idx on public.sesiones (user_id, fecha desc);

-- ---------------------------------------------------------------------
-- series
-- ---------------------------------------------------------------------
create table if not exists public.series (
  id            uuid primary key default gen_random_uuid(),
  sesion_id     uuid not null references public.sesiones (id) on delete cascade,
  ejercicio_id  uuid not null references public.ejercicios (id) on delete restrict,
  numero        int  not null,
  peso_kg       numeric(6,2) not null default 0,
  reps          int  not null default 0,
  rir           int,
  nota          text,
  created_at    timestamptz not null default now()
);

create index if not exists series_sesion_idx    on public.series (sesion_id);
create index if not exists series_ejercicio_idx on public.series (ejercicio_id, created_at desc);

-- ---------------------------------------------------------------------
-- alimentos · user_id null = catalogo publico
-- ---------------------------------------------------------------------
create table if not exists public.alimentos (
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

create index if not exists alimentos_user_id_idx on public.alimentos (user_id);
create index if not exists alimentos_nombre_idx  on public.alimentos (lower(nombre));
create unique index if not exists alimentos_catalogo_nombre_key
  on public.alimentos (lower(nombre)) where user_id is null;

-- ---------------------------------------------------------------------
-- registros_comida
-- ---------------------------------------------------------------------
create table if not exists public.registros_comida (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  fecha        date not null,
  momento      text not null,
  alimento_id  uuid not null references public.alimentos (id) on delete restrict,
  cantidad     numeric(6,2) not null default 1,
  created_at   timestamptz not null default now(),
  constraint registros_comida_momento_check check (
    momento in ('desayuno','media_manana','almuerzo','merienda','cena','colacion')
  )
);

create index if not exists registros_comida_user_fecha_idx
  on public.registros_comida (user_id, fecha desc);

-- ---------------------------------------------------------------------
-- registros_diarios · una fila por usuario y por dia
-- ---------------------------------------------------------------------
create table if not exists public.registros_diarios (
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
  on public.registros_diarios (user_id, fecha desc);

-- ---------------------------------------------------------------------
-- Alta automatica de profile al registrarse
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, nombre)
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

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
