# GymApp

PWA de entrenamiento y nutrición. Español rioplatense (vos, no tú) en toda
la interfaz, el código y los commits.

## Comandos

```bash
npm run dev            # desarrollo
npm run build          # tsc -b && vite build
npm test               # end to end con Playwright (Supabase simulado)
npm run capturas       # una foto de cada pantalla en capturas/
npm run seed:ejercicios  # regenera 0005_seed_ejercicios.sql
npm run seed:imagenes    # sube las imágenes a Supabase Storage
```

Antes de dar algo por terminado: `npm run build && npm test`.

## Reglas de la casa

- **Nombres en castellano** en todo el código nuestro (`traerRutinas`,
  `guardarSerie`, `sinSenal`). Lo de las librerías queda como está.
- **Nada bloquea la interfaz esperando al servidor.** Toda escritura pasa
  por `mutar()` (`src/lib/sync.ts`), que encola en IndexedDB y sube después.
  Los `id` los genera el cliente para que reintentar sea inofensivo.
- **Toda lectura deja copia local** (`conCopia()` en `src/lib/datos.ts`).
  En el gimnasio no hay señal.
- **El orden de la cola importa**: la sesión tiene que subir antes que sus
  series (clave foránea). No paralelizar el vaciado de la cola.
- **RLS es la seguridad**, no esconder la anon key. Cualquier tabla nueva
  arranca con RLS activa y política propia en `supabase/migrations`.
- **Paleta fija**: naranja `#FF6B00` solo para acento y acciones
  principales, verde `#22C55E` solo para "completado", rojo `#EF4444` solo
  para errores. Sin sombras ni degradados. Números con `tabular-nums`
  (clase `.num` o `.cifra`).
- Las migraciones son **idempotentes**: se tienen que poder correr de nuevo.
  Verificarlas con `supabase/test` (ver su README).

## Fuera de alcance (v1)

Coaches, gimnasios, turnos, referidos, redes sociales, chat de IA, escaneo
de comida por foto o código de barras. El modelo de datos no estorba para
sumarlos, pero no se construyen.
