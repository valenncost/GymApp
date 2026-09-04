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
`supabase db push`). Si no tenés una computadora a mano, está todo junto
en **`supabase/instalar-todo.sql`**: se copia y se pega una sola vez en
lugar de cinco (ver *Instalar desde el celular*, más abajo).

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

## Instalar desde el celular, sin computadora

Se puede hacer todo desde el navegador del teléfono. Conviene poner
"Solicitar sitio de escritorio" en los dos paneles.

**1. La base.** En Supabase, SQL Editor. Abrir
[`supabase/instalar-todo.sql`](supabase/instalar-todo.sql) en GitHub, tocar
*Raw*, seleccionar todo, copiar, pegar en el editor y Run. Son las cinco
migraciones juntas, en orden. Después, en *Project Settings → API →
Exposed schemas*, agregar `gymapp`.

**2. El deploy.** En el panel de Cloudflare, conectar el repo de GitHub
en vez de usar `wrangler` desde una terminal:

| Campo | Valor |
|---|---|
| Rama | la que estés usando |
| Build command | `npm run build` |
| Output directory | `dist` |
| Variables | `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` |

Cloudflare buildea en sus servidores y te da la URL. Cada push redeploya
solo. Las claves quedan en el panel de Cloudflare, nunca en el repo.

**3. Instalarla.** Abrir esa URL en el teléfono → Compartir → *Agregar a
inicio*. Queda como app, en pantalla completa.

Lo único que no se puede hacer desde el celular es `npm run seed:imagenes`
(necesita Node). No pasa nada: sin eso las imágenes igual se ven, salen del
CDN público de Free Exercise DB.

> La *anon key* es pública por diseño: viaja dentro de la app y cualquiera
> que abra la web la puede leer. Lo que protege los datos es RLS. La
> **service_role key** es otra cosa: se saltea RLS entero, no va nunca ni
> en el repo ni en Cloudflare. Solo se usa desde tu máquina para subir las
> imágenes.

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
