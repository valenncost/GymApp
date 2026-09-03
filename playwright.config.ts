import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './pruebas',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    // Viewport de telefono, pero sobre Chromium: es el unico navegador
    // que viene con el contenedor.
    ...devices['Pixel 7'],
    browserName: 'chromium',
    launchOptions: {
      args: ['--no-sandbox'],
      // El contenedor ya trae Chromium; no se descarga nada.
      // En CI, con playwright install, se deja vacio y usa el suyo.
      ...(process.env.CHROMIUM_BIN === ''
        ? {}
        : { executablePath: process.env.CHROMIUM_BIN ?? '/opt/pw-browsers/chromium' }),
    },
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
