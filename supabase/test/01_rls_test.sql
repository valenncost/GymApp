-- =====================================================================
-- Test de aislamiento por RLS. Corre sobre el arnes de prueba
-- (supabase/test/00_harness.sql) despues de aplicar las migraciones.
-- Si alguna assert falla, psql sale con error.
-- =====================================================================

begin;

-- Dos usuarios y un poco de data de cada uno -------------------------
set local role postgres;

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'ana@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'beto@test.local');

-- Nombres a proposito raros: el test corre despues de las semillas y
-- el catalogo tiene indice unico por nombre.
insert into gymapp.ejercicios (id, nombre, grupo_muscular, user_id) values
  ('aaaaaaa1-0000-0000-0000-000000000001', 'Ejercicio de prueba del catalogo', 'piernas', null),
  ('aaaaaaa1-0000-0000-0000-000000000002', 'Invento de Ana',  'pecho', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaa1-0000-0000-0000-000000000003', 'Invento de Beto', 'pecho', '22222222-2222-2222-2222-222222222222');

insert into gymapp.rutinas (id, user_id, nombre, orden) values
  ('bbbbbbb1-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Dia A de Ana',  0),
  ('bbbbbbb1-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'Dia A de Beto', 0);

insert into gymapp.sesiones (id, user_id, rutina_id, fecha) values
  ('ccccccc1-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'bbbbbbb1-0000-0000-0000-000000000001', current_date),
  ('ccccccc1-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'bbbbbbb1-0000-0000-0000-000000000002', current_date);

insert into gymapp.series (sesion_id, ejercicio_id, numero, peso_kg, reps) values
  ('ccccccc1-0000-0000-0000-000000000001', 'aaaaaaa1-0000-0000-0000-000000000001', 1, 80, 10),
  ('ccccccc1-0000-0000-0000-000000000002', 'aaaaaaa1-0000-0000-0000-000000000001', 1, 999, 10);

-- El trigger de alta tiene que haber creado los dos profiles ---------
do $$
begin
  assert (select count(*) from gymapp.profiles) = 2,
    'el trigger on_auth_user_created no creo los profiles';
  assert (select meta_agua_ml from gymapp.profiles
          where id = '11111111-1111-1111-1111-111111111111') = 3250,
    'las metas por defecto no se aplicaron';
end
$$;

-- ------------------------------------------------------------------
-- Ana mira la base
-- ------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111"}';

do $$
begin
  assert (select count(*) from gymapp.profiles) = 1,
    'Ana ve profiles ajenos';

  assert (select count(*) from gymapp.rutinas) = 1
     and (select nombre from gymapp.rutinas) = 'Dia A de Ana',
    'Ana ve rutinas ajenas';

  assert (select count(*) from gymapp.sesiones) = 1,
    'Ana ve sesiones ajenas';

  assert (select count(*) from gymapp.series) = 1
     and (select peso_kg from gymapp.series) = 80,
    'Ana ve series ajenas';

  -- catalogo (user_id null) + el propio, nunca el de Beto.
  -- Contamos solo los que tienen dueño: el catalogo publico ya viene
  -- sembrado y su tamaño no tiene que importar acá.
  assert (select count(*) from gymapp.ejercicios where user_id is not null) = 1,
    'Ana ve ejercicios de otro dueño';
  assert exists (select 1 from gymapp.ejercicios where nombre = 'Invento de Ana'),
    'Ana no ve su propio ejercicio';
  assert exists (select 1 from gymapp.ejercicios
                 where nombre = 'Ejercicio de prueba del catalogo'),
    'Ana no ve el catalogo publico';
  assert not exists (select 1 from gymapp.ejercicios where nombre = 'Invento de Beto'),
    'Ana ve ejercicios propios de Beto';

  -- las vistas de ayuda tambien filtran
  assert (select count(*) from gymapp.ultimos_pesos) = 1,
    'la vista ultimos_pesos no respeta RLS';
  assert (select peso_kg from gymapp.ultimos_pesos) = 80,
    'la vista ultimos_pesos filtro mal';
  assert (select count(*) from gymapp.records_ejercicio) = 1,
    'la vista records_ejercicio no respeta RLS';
end
$$;

-- Escrituras que tienen que fallar ----------------------------------
do $$
declare
  ok boolean;
begin
  begin
    insert into gymapp.rutinas (user_id, nombre) values
      ('22222222-2222-2222-2222-222222222222', 'colada en la rutina de Beto');
    ok := false;
  exception when insufficient_privilege then
    ok := true;
  end;
  assert ok, 'Ana pudo insertar una rutina a nombre de Beto';

  begin
    insert into gymapp.series (sesion_id, ejercicio_id, numero, peso_kg, reps)
    values ('ccccccc1-0000-0000-0000-000000000002',
            'aaaaaaa1-0000-0000-0000-000000000001', 2, 1, 1);
    ok := false;
  exception when insufficient_privilege then
    ok := true;
  end;
  assert ok, 'Ana pudo insertar una serie en la sesion de Beto';

  begin
    update gymapp.profiles set nombre = 'hackeado'
    where id = '22222222-2222-2222-2222-222222222222';
    ok := not found;
  end;
  assert (select nombre from gymapp.profiles
          where id = '22222222-2222-2222-2222-222222222222') is distinct from 'hackeado'
    or not exists (select 1 from gymapp.profiles
                   where id = '22222222-2222-2222-2222-222222222222'),
    'Ana pudo editar el profile de Beto';

  begin
    insert into gymapp.ejercicios (nombre, user_id) values ('catalogo pirata', null);
    ok := false;
  exception when insufficient_privilege then
    ok := true;
  end;
  assert ok, 'Ana pudo escribir en el catalogo publico';
end
$$;

-- ------------------------------------------------------------------
-- Beto mira la base y ve lo suyo
-- ------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222"}';

do $$
begin
  assert (select nombre from gymapp.rutinas) = 'Dia A de Beto',
    'Beto no ve su rutina';
  assert (select peso_kg from gymapp.series) = 999,
    'Beto no ve su serie';
end
$$;

-- ------------------------------------------------------------------
-- Sin sesion (anon) no se ve nada
-- ------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '';

do $$
declare
  n int;
begin
  begin
    select count(*) into n from gymapp.rutinas;
  exception when insufficient_privilege then
    n := 0;
  end;
  assert n = 0, 'un anonimo ve rutinas';
end
$$;

set local role postgres;
select 'RLS OK: aislamiento verificado' as resultado;

rollback;
