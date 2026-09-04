#!/usr/bin/env node
/**
 * Junta las migraciones en un solo archivo, supabase/instalar-todo.sql,
 * para poder pegarlo de una sola vez en el SQL Editor de Supabase.
 * Pensado para cuando no tenés una computadora a mano.
 *
 *   node scripts/armar-sql-completo.mjs
 *
 * El archivo es GENERADO: no editarlo. Si cambia una migracion, correr
 * esto de nuevo.
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../supabase/migrations/', import.meta.url));
const SALIDA = fileURLToPath(new URL('../supabase/instalar-todo.sql', import.meta.url));

const archivos = readdirSync(DIR)
  .filter((n) => n.endsWith('.sql'))
  .sort();

const partes = archivos.map((nombre) => {
  const contenido = readFileSync(DIR + nombre, 'utf8').trimEnd();
  return [
    '-- ' + '='.repeat(69),
    `-- ${nombre}`,
    '-- ' + '='.repeat(69),
    '',
    contenido,
    '',
  ].join('\n');
});

const encabezado = `-- =====================================================================
-- GymApp · instalacion completa
-- =====================================================================
-- ARCHIVO GENERADO. No editar a mano.
--   generar con: node scripts/armar-sql-completo.mjs
--
-- Son las ${archivos.length} migraciones de supabase/migrations/ una atras de otra, en
-- orden. Copiar todo esto y pegarlo en el SQL Editor de Supabase, en una
-- sola corrida. Sirve para instalar desde el celular, sin computadora.
--
-- Es idempotente: se puede volver a correr sin duplicar nada.
--
-- DESPUES DE CORRER ESTO, un paso que no es opcional: en
-- Project Settings -> API -> Exposed schemas, agregar \`gymapp\` a la
-- lista. Si no, la app recibe 404 en todo.
-- =====================================================================

`;

writeFileSync(SALIDA, encabezado + partes.join('\n'), 'utf8');

const lineas = (encabezado + partes.join('\n')).split('\n').length;
console.log(`supabase/instalar-todo.sql · ${archivos.length} migraciones · ${lineas} lineas`);
for (const a of archivos) console.log(`  ${a}`);
