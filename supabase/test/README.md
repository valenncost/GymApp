# Probar las migraciones sin Supabase

Las migraciones se pueden correr en un Postgres pelado para chequear que
no tengan errores y que RLS aísle de verdad a los usuarios. El arnés
(`00_harness.sql`) emula lo mínimo de Supabase: el schema `auth`, la tabla
`auth.users`, `auth.uid()` y los roles de PostgREST.

```bash
# Postgres de descarte
export PATH=$(ls -d /usr/lib/postgresql/*/bin | head -1):$PATH
mkdir -p /tmp/pgtest/{data,sock} && chown -R postgres:postgres /tmp/pgtest
su postgres -c "initdb -U postgres -A trust /tmp/pgtest/data"
su postgres -c "pg_ctl -D /tmp/pgtest/data -o '-k /tmp/pgtest/sock -p 55432 -c listen_addresses=' -w start"

export PGHOST=/tmp/pgtest/sock PGPORT=55432 PGUSER=postgres

psql -v ON_ERROR_STOP=1 -f supabase/test/00_harness.sql
for m in supabase/migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -f "$m"; done
psql -v ON_ERROR_STOP=1 -f supabase/test/01_rls_test.sql
```

`01_rls_test.sql` crea dos usuarios con rutinas y series, y verifica que:

- el trigger de alta les cree el perfil con las metas por defecto;
- cada uno vea únicamente sus rutinas, sesiones y series;
- el catálogo (`user_id is null`) se vea desde ambas cuentas, pero los
  ejercicios propios de uno no se vean desde la otra;
- no se pueda insertar una rutina ni una serie a nombre de otro;
- no se pueda escribir en el catálogo público;
- las vistas `ultimos_pesos` y `records_ejercicio` también filtren
  (van con `security_invoker`);
- un anónimo no vea nada.

Corre entero adentro de una transacción que termina en `rollback`, así que
no deja rastro. Si alguna `assert` falla, `psql` sale con error.

El `0003_storage.sql` se saltea solo cuando no existe el schema `storage`.
