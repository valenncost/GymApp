/**
 * Saca una foto de cada pantalla con datos de mentira. No verifica nada:
 * sirve para mirar como quedo la app sin tener que levantar Supabase.
 *   npm run capturas
 */
import { test } from '@playwright/test';
import { estadoBase, montarSupabaseFalso, type EstadoFalso } from './apoyo/supabaseFalso';

const CARPETA = 'capturas';

// Son muchas pantallas en una sola corrida.
test.setTimeout(180_000);

test('capturas de todas las pantallas', async ({ page }) => {
  const estado: EstadoFalso = estadoBase();
  const hoy = new Date().toISOString().slice(0, 10);
  const diaAtras = (n: number) =>
    new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

  // Un poco de historia para que los graficos tengan algo que mostrar.
  estado.tablas.registros_diarios = [0, 3, 7, 12, 20, 30].map((n, i) => ({
    id: `d${i}`,
    user_id: estado.tablas.profiles![0]!.id,
    fecha: diaAtras(n),
    agua_ml: 2500 + i * 150,
    creatina_g: 5,
    creatina_hora: '09:15',
    proteina_scoops: 1,
    peso_corporal_kg: 82.4 - i * 0.4,
  }));
  estado.tablas.sesiones = [1, 3, 5, 8].map((n, i) => ({
    id: `s${i}`,
    user_id: estado.tablas.profiles![0]!.id,
    rutina_id: estado.tablas.rutinas![0]!.id,
    fecha: diaAtras(n),
    inicio: `${diaAtras(n)}T18:00:00.000Z`,
    fin: `${diaAtras(n)}T19:12:00.000Z`,
    notas: null,
  }));
  estado.tablas.series = estado.tablas.sesiones.flatMap((s, i) =>
    [1, 2, 3].map((numero) => ({
      id: `se${i}-${numero}`,
      sesion_id: s.id,
      ejercicio_id: estado.tablas.ejercicios![0]!.id,
      numero,
      peso_kg: 70 + i * 2.5,
      reps: 8,
      rir: 2,
      nota: null,
      created_at: `${s.fecha}T18:${10 + numero}:00.000Z`,
    })),
  );
  estado.tablas.registros_comida = [
    { id: 'c1', user_id: estado.tablas.profiles![0]!.id, fecha: hoy, momento: 'desayuno', alimento_id: estado.tablas.alimentos![0]!.id, cantidad: 3 },
    { id: 'c2', user_id: estado.tablas.profiles![0]!.id, fecha: hoy, momento: 'almuerzo', alimento_id: estado.tablas.alimentos![1]!.id, cantidad: 2 },
  ];
  estado.tablas.registros_diarios[0] = {
    ...estado.tablas.registros_diarios[0]!,
    fecha: hoy,
    agua_ml: 2000,
    creatina_g: 5,
  };

  await montarSupabaseFalso(page, estado);

  const foto = async (nombre: string) => {
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${CARPETA}/${nombre}.png`, fullPage: true });
  };

  await page.goto('/');
  await page.waitForSelector('text=Hola');
  await foto('1-inicio');

  await page.goto('/entreno');
  await page.waitForSelector('text=Tus rutinas');
  await foto('2-entreno');

  await page.getByRole('button', { name: 'Iniciar rutina' }).click();
  await page.waitForSelector('text=Press de banca con barra');
  await page.getByLabel('Kilos').fill('82.5');
  await page.getByLabel('Reps').fill('8');
  await page.getByRole('button', { name: 'Guardar serie' }).click();
  await page.getByLabel('Reps').fill('7');
  await page.getByRole('button', { name: 'Guardar serie' }).click();
  await foto('3-sesion');

  await page.goto('/comidas');
  await page.waitForSelector('text=Total del día');
  await foto('4-comidas');

  await page.goto('/progreso');
  await page.waitForSelector('text=Peso corporal');
  await foto('5-progreso');

  await page.goto('/perfil');
  await page.waitForSelector('text=Metas del día');
  await foto('6-perfil');

});

test('captura de la pantalla de ingreso', async ({ page }) => {
  // Sin sesion: el arranque de la app.
  await montarSupabaseFalso(page, estadoBase(), { conSesion: false });
  await page.goto('/');
  await page.waitForSelector('text=Entrar');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${CARPETA}/7-ingreso.png`, fullPage: true });
});
