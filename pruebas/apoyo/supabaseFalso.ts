/**
 * Supabase de mentira para las pruebas: intercepta las llamadas REST y
 * responde con datos en memoria. Sirve para probar la app entera sin
 * levantar un proyecto de verdad, y para simular quedarse sin señal.
 */
import type { Page, Route } from '@playwright/test';

export interface Escritura {
  tabla: string;
  metodo: string;
  cuerpo: unknown;
}

export interface EstadoFalso {
  tablas: Record<string, Record<string, unknown>[]>;
  escrituras: Escritura[];
  /** Cuando es true, toda llamada a Supabase falla como si no hubiera red. */
  sinSenal: boolean;
}

export const USUARIO_ID = '11111111-1111-1111-1111-111111111111';

function jwtFalso(): string {
  const parte = (o: unknown) =>
    Buffer.from(JSON.stringify(o))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365;
  return `${parte({ alg: 'HS256', typ: 'JWT' })}.${parte({
    sub: USUARIO_ID,
    role: 'authenticated',
    exp,
  })}.firma`;
}

export function estadoBase(): EstadoFalso {
  const ejercicios = [
    {
      id: 'e0000000-0000-4000-8000-000000000001',
      nombre: 'Press de banca con barra',
      grupo_muscular: 'Pecho',
      equipamiento: 'Barra',
      imagen_url: null,
      user_id: null,
    },
    {
      id: 'e0000000-0000-4000-8000-000000000002',
      nombre: 'Jalón al pecho agarre ancho',
      grupo_muscular: 'Dorsales',
      equipamiento: 'Polea',
      imagen_url: null,
      user_id: null,
    },
    {
      id: 'e0000000-0000-4000-8000-000000000003',
      nombre: 'Prensa de piernas',
      grupo_muscular: 'Cuádriceps',
      equipamiento: 'Máquina',
      imagen_url: null,
      user_id: null,
    },
  ];

  return {
    sinSenal: false,
    escrituras: [],
    tablas: {
      profiles: [
        {
          id: USUARIO_ID,
          nombre: 'Valentino',
          altura_cm: 178,
          meta_kcal: 2800,
          meta_proteina_g: 140,
          meta_agua_ml: 3250,
          meta_creatina_g: 5,
          descanso_seg: 120,
        },
      ],
      ejercicios,
      rutinas: [{ id: 'r0000000-0000-4000-8000-000000000001', user_id: USUARIO_ID, nombre: 'Día A', orden: 0 }],
      rutina_ejercicios: [
        {
          id: 're000000-0000-4000-8000-000000000001',
          rutina_id: 'r0000000-0000-4000-8000-000000000001',
          ejercicio_id: ejercicios[0]!.id,
          orden: 0,
          series_objetivo: 3,
          reps_min: 6,
          reps_max: 10,
          descanso_seg: null,
        },
        {
          id: 're000000-0000-4000-8000-000000000002',
          rutina_id: 'r0000000-0000-4000-8000-000000000001',
          ejercicio_id: ejercicios[1]!.id,
          orden: 1,
          series_objetivo: 3,
          reps_min: 8,
          reps_max: 12,
          descanso_seg: 90,
        },
      ],
      sesiones: [],
      series: [],
      alimentos: [
        {
          id: 'a0000000-0000-4000-8000-000000000001',
          nombre: 'Huevo',
          porcion_desc: '1 unidad',
          kcal: 78,
          proteina_g: 6.3,
          carbos_g: 0.6,
          grasa_g: 5.3,
          user_id: null,
        },
        {
          id: 'a0000000-0000-4000-8000-000000000002',
          nombre: 'Pollo, pechuga',
          porcion_desc: '100 g',
          kcal: 165,
          proteina_g: 23,
          carbos_g: 0,
          grasa_g: 7,
          user_id: null,
        },
      ],
      registros_comida: [],
      registros_diarios: [],
      // La ultima vez hizo 80 kg en press de banca: la app tiene que
      // precargar ese numero.
      ultimos_pesos: [
        { ejercicio_id: ejercicios[0]!.id, peso_kg: 80, reps: 8, fecha: '2026-08-30' },
      ],
      records_ejercicio: [
        { ejercicio_id: ejercicios[0]!.id, peso_max: 80, e1rm_max: 101.3 },
      ],
    },
  };
}

/** Filtros de PostgREST que nos alcanzan: eq, gte, in. */
function filtrar(filas: Record<string, unknown>[], parametros: URLSearchParams) {
  let salida = filas;
  for (const [columna, expresion] of parametros.entries()) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict'].includes(columna)) continue;
    const [operador, ...resto] = expresion.split('.');
    const valor = resto.join('.');
    salida = salida.filter((f) => {
      const actual = f[columna];
      if (operador === 'eq') return String(actual) === valor;
      if (operador === 'gte') return String(actual) >= valor;
      if (operador === 'lte') return String(actual) <= valor;
      if (operador === 'in') return valor.replace(/[()"]/g, '').split(',').includes(String(actual));
      return true;
    });
  }
  return salida;
}

/** Arma las relaciones que pide la app (`*, ejercicio:ejercicios(*)`). */
function embeber(tabla: string, filas: Record<string, unknown>[], estado: EstadoFalso) {
  const buscar = (t: string, id: unknown) => estado.tablas[t]?.find((x) => x.id === id) ?? null;
  if (tabla === 'rutina_ejercicios') {
    return filas.map((f) => ({ ...f, ejercicio: buscar('ejercicios', f.ejercicio_id) }));
  }
  if (tabla === 'sesiones') {
    return filas.map((f) => ({
      ...f,
      series: (estado.tablas.series ?? []).filter((s) => s.sesion_id === f.id),
    }));
  }
  if (tabla === 'series') {
    return filas.map((f) => ({ ...f, sesion: buscar('sesiones', f.sesion_id) }));
  }
  if (tabla === 'registros_comida') {
    return filas.map((f) => ({ ...f, alimento: buscar('alimentos', f.alimento_id) }));
  }
  return filas;
}

export async function montarSupabaseFalso(
  page: Page,
  estado: EstadoFalso,
  opciones: { conSesion?: boolean } = {},
) {
  // Por defecto la app arranca con la sesion ya iniciada. Con
  // `conSesion: false` se ve la pantalla de ingreso.
  const token = jwtFalso();
  if (opciones.conSesion !== false)
    await page.addInitScript(
    ([clave, sesion]) => {
      window.localStorage.setItem(clave as string, sesion as string);
    },
    [
      'gymapp-auth',
      JSON.stringify({
        access_token: token,
        token_type: 'bearer',
        expires_in: 60 * 60 * 24 * 365,
        expires_at: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365,
        refresh_token: 'refresco-falso',
        user: {
          id: USUARIO_ID,
          aud: 'authenticated',
          role: 'authenticated',
          email: 'valen@test.local',
          user_metadata: { nombre: 'Valentino' },
          app_metadata: {},
          created_at: new Date().toISOString(),
        },
      }),
    ],
  );

  const responder = async (ruta: Route) => {
    if (estado.sinSenal) {
      await ruta.abort('internetdisconnected');
      return;
    }
    const url = new URL(ruta.request().url());
    const tabla = url.pathname.split('/rest/v1/')[1]?.split('/')[0] ?? '';
    const metodo = ruta.request().method();
    const filas = estado.tablas[tabla] ?? [];

    if (metodo === 'GET') {
      const encontradas = embeber(tabla, filtrar(filas, url.searchParams), estado);
      await ruta.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(encontradas),
      });
      return;
    }

    let cuerpo: unknown = null;
    try {
      cuerpo = JSON.parse(ruta.request().postData() ?? 'null');
    } catch {
      cuerpo = null;
    }
    estado.escrituras.push({ tabla, metodo, cuerpo });

    if (metodo === 'PATCH') {
      // update(): las filas a tocar salen del filtro de la URL.
      const objetivo = new Set(filtrar(filas, url.searchParams));
      estado.tablas[tabla] = filas.map((f) =>
        objetivo.has(f) ? { ...f, ...(cuerpo as Record<string, unknown>) } : f,
      );
    }

    if (metodo === 'POST') {
      // upsert(): por id, o por las columnas de on_conflict si vinieron.
      const conflicto = (url.searchParams.get('on_conflict') ?? 'id').split(',');
      for (const fila of Array.isArray(cuerpo) ? cuerpo : [cuerpo]) {
        if (!fila || typeof fila !== 'object') continue;
        const f = fila as Record<string, unknown>;
        const i = filas.findIndex((x) => conflicto.every((c) => x[c] === f[c]));
        if (i >= 0) filas[i] = { ...filas[i], ...f };
        else filas.push({ ...f });
      }
      estado.tablas[tabla] = filas;
    }

    if (metodo === 'DELETE') {
      const id = url.searchParams.get('id')?.replace('eq.', '');
      estado.tablas[tabla] = filas.filter((f) => f.id !== id);
    }

    await ruta.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  };

  await page.route('**/rest/v1/**', responder);
  await page.route('**/auth/v1/**', async (ruta) => {
    if (estado.sinSenal) {
      await ruta.abort('internetdisconnected');
      return;
    }
    await ruta.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  // Las fuentes de Google no hacen falta para probar.
  await page.route('**/fonts.g*', (ruta) => ruta.abort());
}

/** Simula perder y recuperar la señal (incluye navigator.onLine). */
export async function ponerSinSenal(page: Page, estado: EstadoFalso, sinSenal: boolean) {
  estado.sinSenal = sinSenal;
  await page.evaluate((offline) => {
    Object.defineProperty(window.navigator, 'onLine', {
      value: !offline,
      configurable: true,
    });
    window.dispatchEvent(new Event(offline ? 'offline' : 'online'));
  }, sinSenal);
}
