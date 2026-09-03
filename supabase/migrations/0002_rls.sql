-- =====================================================================
-- GymApp · 0002 · Row Level Security
-- =====================================================================
-- Regla general: cada usuario ve y toca unicamente sus filas.
-- Excepcion: `ejercicios` y `alimentos` con user_id null son catalogo
-- publico de solo lectura para todos los usuarios autenticados.
-- No hay roles ni permisos especiales: todos son usuarios comunes.
-- =====================================================================

alter table public.profiles          enable row level security;
alter table public.ejercicios        enable row level security;
alter table public.rutinas           enable row level security;
alter table public.rutina_ejercicios enable row level security;
alter table public.sesiones          enable row level security;
alter table public.series            enable row level security;
alter table public.alimentos         enable row level security;
alter table public.registros_comida  enable row level security;
alter table public.registros_diarios enable row level security;

-- ---------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------
drop policy if exists "profiles_select_propio" on public.profiles;
create policy "profiles_select_propio" on public.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists "profiles_insert_propio" on public.profiles;
create policy "profiles_insert_propio" on public.profiles
  for insert to authenticated with check (id = auth.uid());

drop policy if exists "profiles_update_propio" on public.profiles;
create policy "profiles_update_propio" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ---------------------------------------------------------------------
-- ejercicios · catalogo publico + propios
-- ---------------------------------------------------------------------
drop policy if exists "ejercicios_select_catalogo_o_propio" on public.ejercicios;
create policy "ejercicios_select_catalogo_o_propio" on public.ejercicios
  for select to authenticated using (user_id is null or user_id = auth.uid());

drop policy if exists "ejercicios_insert_propio" on public.ejercicios;
create policy "ejercicios_insert_propio" on public.ejercicios
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "ejercicios_update_propio" on public.ejercicios;
create policy "ejercicios_update_propio" on public.ejercicios
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "ejercicios_delete_propio" on public.ejercicios;
create policy "ejercicios_delete_propio" on public.ejercicios
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- rutinas
-- ---------------------------------------------------------------------
drop policy if exists "rutinas_todo_propio" on public.rutinas;
create policy "rutinas_todo_propio" on public.rutinas
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- rutina_ejercicios · se hereda del dueño de la rutina
-- ---------------------------------------------------------------------
drop policy if exists "rutina_ejercicios_todo_propio" on public.rutina_ejercicios;
create policy "rutina_ejercicios_todo_propio" on public.rutina_ejercicios
  for all to authenticated
  using (
    exists (
      select 1 from public.rutinas r
      where r.id = rutina_ejercicios.rutina_id and r.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.rutinas r
      where r.id = rutina_ejercicios.rutina_id and r.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------
-- sesiones
-- ---------------------------------------------------------------------
drop policy if exists "sesiones_todo_propio" on public.sesiones;
create policy "sesiones_todo_propio" on public.sesiones
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- series · se hereda del dueño de la sesion
-- ---------------------------------------------------------------------
drop policy if exists "series_todo_propio" on public.series;
create policy "series_todo_propio" on public.series
  for all to authenticated
  using (
    exists (
      select 1 from public.sesiones s
      where s.id = series.sesion_id and s.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.sesiones s
      where s.id = series.sesion_id and s.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------
-- alimentos · catalogo publico + propios
-- ---------------------------------------------------------------------
drop policy if exists "alimentos_select_catalogo_o_propio" on public.alimentos;
create policy "alimentos_select_catalogo_o_propio" on public.alimentos
  for select to authenticated using (user_id is null or user_id = auth.uid());

drop policy if exists "alimentos_insert_propio" on public.alimentos;
create policy "alimentos_insert_propio" on public.alimentos
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "alimentos_update_propio" on public.alimentos;
create policy "alimentos_update_propio" on public.alimentos
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "alimentos_delete_propio" on public.alimentos;
create policy "alimentos_delete_propio" on public.alimentos
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- registros_comida
-- ---------------------------------------------------------------------
drop policy if exists "registros_comida_todo_propio" on public.registros_comida;
create policy "registros_comida_todo_propio" on public.registros_comida
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- registros_diarios
-- ---------------------------------------------------------------------
drop policy if exists "registros_diarios_todo_propio" on public.registros_diarios;
create policy "registros_diarios_todo_propio" on public.registros_diarios
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- Vista de ayuda: ultimo peso levantado por ejercicio.
-- Sirve para precargar el campo kg en la pantalla de registro de series.
-- Respeta RLS porque `series` y `sesiones` la tienen activa
-- (security_invoker).
-- ---------------------------------------------------------------------
drop view if exists public.ultimos_pesos;
create view public.ultimos_pesos
with (security_invoker = true)
as
select distinct on (s.user_id, se.ejercicio_id)
  s.user_id,
  se.ejercicio_id,
  se.peso_kg,
  se.reps,
  s.fecha
from public.series se
join public.sesiones s on s.id = se.sesion_id
order by s.user_id, se.ejercicio_id, s.fecha desc, se.created_at desc;

-- ---------------------------------------------------------------------
-- Vista de ayuda: mejor serie historica por ejercicio (record por peso).
-- ---------------------------------------------------------------------
drop view if exists public.records_ejercicio;
create view public.records_ejercicio
with (security_invoker = true)
as
select
  s.user_id,
  se.ejercicio_id,
  max(se.peso_kg)                                      as peso_max,
  max(se.peso_kg * (1 + se.reps::numeric / 30))        as e1rm_max
from public.series se
join public.sesiones s on s.id = se.sesion_id
where se.reps > 0
group by s.user_id, se.ejercicio_id;

-- ---------------------------------------------------------------------
-- Permisos explicitos. Supabase ya suele dejar los defaults puestos,
-- pero dejarlo escrito hace que la migracion sea reproducible en
-- cualquier proyecto. RLS sigue siendo lo que filtra las filas.
-- ---------------------------------------------------------------------
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.ultimos_pesos, public.records_ejercicio to authenticated;

-- El rol anonimo no necesita tocar nada de public: todo pasa por login.
revoke all on all tables in schema public from anon;
