# GymApp

PWA de registro de entrenamiento y nutrición. Uso personal, en castellano
rioplatense, tema oscuro, mobile first.

- **Front:** React + Vite + TypeScript + Tailwind
- **Base y auth:** Supabase (Postgres con RLS, Auth con email y Google, Storage)
- **Deploy:** Cloudflare Workers sirviendo los assets del build
- **Offline:** las series se escriben en IndexedDB y suben solas cuando
  vuelve la señal

---

## Poner en marcha

### 1. Proyecto de Supabase

Sirve tanto un proyecto nuevo en [supabase.com](https://supabase.com) como
uno que ya tengas usando para otra cosa: todo GymApp vive en su propio
schema (`gymapp`), no en `public`, así que no choca con tablas, triggers
ni buckets de lo que ya tengas ahí.

Correr las migraciones en orden desde el SQL Editor (o con la CLI,
`supabase db push`):

| Archivo | Qué hace |
|---|---|
| `supabase/migrations/0001_schema.sql` | Schema `gymapp`, tablas, índices y alta automática de perfil |
| `supabase/migrations/0002_rls.sql` | RLS en todo + vistas de ayuda |
| `supabase/migrations/0003_storage.sql` | Bucket público `gymapp-ejercicios` |
| `supabase/migrations/0004_seed_alimentos.sql` | 112 alimentos argentinos |
| `supabase/migrations/0005_seed_ejercicios.sql` | 364 ejercicios de gimnasio |

Todas son idempotentes: se pueden volver a correr sin duplicar nada.

**Paso que no es opcional:** en *Project Settings → API → Exposed schemas*
agregar `gymapp` a la lista (junto a `public`). Sin esto, PostgREST no
sabe que el schema existe y todas las llamadas de la app devuelven 404.

En **Authentication → Providers** habilitar *Email* y *Google*. Para Google
hace falta un OAuth client en Google Cloud; la URL de redirección es la que
muestra Supabase (`https://<proyecto>.supabase.co/auth/v1/callback`).
En **Authentication → URL Configuration** agregar la URL del sitio.

### 2. Variables

```bash
cp .env.example .env
```

`VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` salen de *Project Settings →
API*. Son claves públicas: van al bundle del navegador y está bien que así
sea. Lo que protege los datos es RLS.

### 3. Imágenes de los ejercicios

`ejercicios.imagen_url` guarda la ruta relativa (`Barbell_Curl/0.jpg`). Sin
configurar nada, la app las busca en el CDN de Free Exercise DB. Para
tenerlas propias, subirlas a Storage:

```bash
SUPABASE_URL=https://xxxx.supabase.co \
SUPABASE_SERVICE_ROLE_KEY=eyJ... \
npm run seed:imagenes
```

y poner en `.env` el `VITE_IMAGENES_BASE` que el script imprime al terminar.
La *service role key* se usa solo desde tu máquina, nunca en el navegador.

### 4. Correr

```bash
npm install
npm run dev          # desarrollo
npm run build        # build de producción
npm test             # pruebas end to end
npm run capturas     # una foto de cada pantalla en capturas/
```

### 5. Deploy en Cloudflare Workers

```bash
npx wrangler login
npm run deploy
```

`wrangler.toml` sirve `dist/` como assets estáticos con fallback a
`index.html` (la app es una SPA). Las variables `VITE_*` se hornean en el
build, así que hay que buildear con el `.env` correcto.

---

## Cómo está armado

```
src/
  lib/
    supabase.ts       cliente
    local.ts          IndexedDB: copias de lectura + cola de escritura
    sync.ts           sube la cola en orden, reintenta, distingue
                      "no hay señal" de "el servidor lo rechazó"
    datos.ts          todas las consultas, siempre con copia local
    sesionActiva.ts   la sesión de entrenamiento en curso
  estado/
    auth.tsx          usuario y perfil
    dia.ts            agua, creatina, scoops y peso de hoy
  pantallas/          Inicio, Entreno, EditorRutina, Sesión, Comidas,
                      Progreso, Perfil, Ingreso
supabase/
  migrations/         schema, RLS y semillas
  test/               arnés para correr todo en un Postgres pelado + test
                      de aislamiento entre usuarios
scripts/              generación del seed de ejercicios, carga de imágenes
                      a Storage, iconos de la PWA
pruebas/              end to end con Playwright y un Supabase simulado
```

### El modo sin señal

En el gimnasio no hay red, así que la pantalla de series nunca espera al
servidor:

1. Los `id` los genera el cliente (uuid v4). Reintentar un `upsert` es
   inofensivo: si ya llegó, se pisa con lo mismo.
2. Cada escritura entra en la cola de IndexedDB y la interfaz sigue.
3. `sync.ts` vacía la cola **en orden estricto** y frena en el primer error
   de red. El orden importa: la sesión tiene que existir antes que sus
   series (clave foránea).
4. Se reintenta al volver la conexión, al volver a la app y cada 15 s.
5. Si el navegador no tiene IndexedDB (Safari en privado, algún webview),
   la app arranca igual y escribe directo contra el servidor.

La sesión en curso también vive en IndexedDB: si se cierra la app en el
medio de la serie 4, al volver está todo.

### Las pruebas

`pruebas/apoyo/supabaseFalso.ts` intercepta las llamadas REST y responde
con datos en memoria, así que las pruebas corren sin proyecto de Supabase.
Cubren: el objetivo del día, cargar agua y creatina desde Inicio, la
precarga del peso de la última vez, el aviso de récord, sumar comida, las
metas del perfil y —la importante— **quedarse sin señal, cargar dos series
y verlas subir solas al volver la conexión**.

Para probar las migraciones sin Supabase, ver `supabase/test/README.md`.

---

## Lo que no está (a propósito)

No hay coaches, gimnasios, turnos, referidos, redes sociales, chat de IA,
ni escaneo de comida por foto o código de barras. El modelo de datos no
estorba para sumarlos después, pero nada de eso está construido.

## Créditos

El catálogo de ejercicios viene de
[Free Exercise DB](https://github.com/yuhonas/free-exercise-db) (Unlicense,
dominio público). Los nombres están traducidos a mano en
`scripts/traducciones-ejercicios.mjs`.
