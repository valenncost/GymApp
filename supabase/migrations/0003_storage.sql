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
