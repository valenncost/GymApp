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
