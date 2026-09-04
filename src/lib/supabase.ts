import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * false cuando falta el .env. En vez de reventar al importar (y dejar la
 * pantalla en blanco), la app muestra un cartel explicando que falta.
 */
export const configurado = Boolean(url && anon);

// Estas claves son publicas y van al bundle: esta bien que asi sea. Lo
// que protege los datos es RLS, no esconderlas.
export const supabase = createClient(
  url || 'https://sin-configurar.supabase.co',
  anon || 'sin-configurar',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'gymapp-auth',
    },
    // Las tablas viven en `gymapp`, no en `public`: asi el proyecto de
    // Supabase se puede compartir con otra app sin chocar nombres.
    // Tiene que estar agregado en Project Settings -> API -> Exposed
    // schemas, si no PostgREST devuelve 404 para todo.
    db: { schema: 'gymapp' },
  },
);
