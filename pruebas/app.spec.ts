import { expect, test, type Page } from '@playwright/test';
import {
  estadoBase,
  montarSupabaseFalso,
  ponerSinSenal,
  type EstadoFalso,
} from './apoyo/supabaseFalso';

let estado: EstadoFalso;

test.beforeEach(async ({ page }) => {
  estado = estadoBase();
  await montarSupabaseFalso(page, estado);
});

async function irA(page: Page, ruta: string) {
  await page.goto(ruta);
  await expect(page.locator('#root')).not.toBeEmpty();
}

test('el inicio muestra el objetivo del día', async ({ page }) => {
  await irA(page, '/');

  await expect(page.getByRole('heading', { name: /Hola, Valentino/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Día A' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Iniciar rutina' })).toBeVisible();

  // Anillo de calorias y las cuatro barras.
  await expect(page.getByText('de 2.800 kcal')).toBeVisible();
  for (const etiqueta of ['Proteína', 'Agua', 'Creatina', 'Peso corporal']) {
    await expect(page.getByText(etiqueta, { exact: true })).toBeVisible();
  }
});

test('el agua y la creatina se cargan desde el inicio', async ({ page }) => {
  await irA(page, '/');

  await page.getByText('Tocá para sumar un vaso de 250 ml').click();
  await expect(page.getByText('0,25 / 3,25 L')).toBeVisible();

  await page.getByText('Tocá para marcarla').click();
  await expect(page.getByText('tocá para deshacer')).toBeVisible();

  // Se subieron los dos cambios al registro del dia.
  await expect
    .poll(() => estado.escrituras.filter((e) => e.tabla === 'registros_diarios').length)
    .toBeGreaterThanOrEqual(2);
  const ultima = [...estado.escrituras].reverse().find((e) => e.tabla === 'registros_diarios');
  expect(ultima?.cuerpo).toMatchObject({ agua_ml: 250, creatina_g: 5 });
});

test('la pantalla de series precarga el peso de la última vez y guarda', async ({ page }) => {
  await irA(page, '/');
  await page.getByRole('button', { name: 'Iniciar rutina' }).click();

  await expect(page.getByRole('heading', { name: 'Press de banca con barra' })).toBeVisible();
  await expect(page.getByText('última vez 80 kg × 8')).toBeVisible();

  // El campo de kilos viene con el peso de la vez pasada.
  const kilos = page.getByLabel('Kilos');
  await expect(kilos).toHaveValue('80');

  await kilos.fill('82.5');
  await page.getByLabel('Reps').fill('8');
  await page.getByRole('button', { name: 'Guardar serie' }).click();

  // Queda listada y arranca el descanso solo.
  await expect(page.getByText('82,5', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('Descanso', { exact: true })).toBeVisible();

  // Superó los 80 kg anteriores: avisa el récord.
  await expect(page.getByText(/¡Récord!/)).toBeVisible();

  await expect.poll(() => estado.tablas.series?.length ?? 0).toBe(1);
  expect(estado.tablas.series?.[0]).toMatchObject({ peso_kg: 82.5, reps: 8, numero: 1 });
});

test('sin señal no se pierde ninguna serie: se sube al volver', async ({ page }) => {
  await irA(page, '/');
  await page.getByRole('button', { name: 'Iniciar rutina' }).click();
  await expect(page.getByRole('heading', { name: 'Press de banca con barra' })).toBeVisible();

  // Se corta la señal en pleno gimnasio.
  await ponerSinSenal(page, estado, true);
  await expect(page.getByText(/Sin señal/)).toBeVisible();

  const seriesAntes = estado.tablas.series?.length ?? 0;

  for (const [kilos, reps] of [
    ['80', '8'],
    ['80', '7'],
  ]) {
    await page.getByLabel('Kilos').fill(kilos!);
    await page.getByLabel('Reps').fill(reps!);
    await page.getByRole('button', { name: 'Guardar serie' }).click();
  }

  // La interfaz las muestra igual y el servidor no recibió nada.
  await expect(page.getByText('8 reps', { exact: true })).toBeVisible();
  await expect(page.getByText('7 reps', { exact: true })).toBeVisible();
  expect(estado.tablas.series?.length ?? 0).toBe(seriesAntes);
  await expect(page.getByText(/sin subir/)).toBeVisible();

  // Vuelve la señal: se suben solas, en orden.
  await ponerSinSenal(page, estado, false);
  await expect.poll(() => estado.tablas.series?.length ?? 0, { timeout: 15_000 }).toBe(2);
  await expect(page.getByText(/Sin señal/)).toBeHidden();

  const sesiones = estado.tablas.sesiones ?? [];
  expect(sesiones.length).toBe(1);
  // La sesion entró antes que sus series (si no, la clave foránea falla).
  const orden = estado.escrituras.filter((e) => ['sesiones', 'series'].includes(e.tabla));
  expect(orden[0]?.tabla).toBe('sesiones');
});

test('las series sobreviven a cerrar y volver a abrir la app', async ({ page }) => {
  await irA(page, '/');
  await page.getByRole('button', { name: 'Iniciar rutina' }).click();
  await page.getByLabel('Kilos').fill('75');
  await page.getByLabel('Reps').fill('10');
  await page.getByRole('button', { name: 'Guardar serie' }).click();
  await expect(page.getByText('10 reps', { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Press de banca con barra' })).toBeVisible();
  await expect(page.getByText('10 reps', { exact: true })).toBeVisible();
  await expect(page.getByText('Serie 2')).toBeVisible();
});

test('comidas suma un alimento y actualiza el total del día', async ({ page }) => {
  await irA(page, '/comidas');

  await page.getByRole('button', { name: 'Agregar algo' }).first().click();
  await page.getByPlaceholder('Buscar alimento').fill('pollo');
  await page.getByRole('button', { name: /Pollo, pechuga/ }).click();
  await page.getByRole('button', { name: '2', exact: true }).click();
  await page.getByRole('button', { name: 'Sumar' }).click();

  await expect(page.getByText('330 / 2.800 kcal')).toBeVisible();
  await expect.poll(() => estado.tablas.registros_comida?.length ?? 0).toBe(1);
  expect(estado.tablas.registros_comida?.[0]).toMatchObject({ momento: 'desayuno', cantidad: 2 });
});

test('el perfil guarda las metas', async ({ page }) => {
  await irA(page, '/perfil');

  const kcal = page.locator('label', { hasText: 'Calorías' }).locator('input');
  await kcal.fill('3000');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();

  await expect(page.getByRole('button', { name: 'Guardado' })).toBeVisible();
  await expect.poll(() => estado.tablas.profiles?.[0]?.meta_kcal).toBe(3000);
});
