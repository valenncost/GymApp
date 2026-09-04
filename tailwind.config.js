/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        fondo: '#0A0A0A',
        tarjeta: '#161616',
        borde: '#262626',
        acento: '#FF6B00',
        texto: '#FFFFFF',
        // Texto secundario. Solo para informacion de apoyo.
        tenue: '#A1A1A1',
        exito: '#22C55E',
        error: '#EF4444',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        // Condensada: numeros y titulos.
        cond: ['Roboto Condensed', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        // Tarjetas con esquinas generosas.
        tarjeta: '16px',
      },
      maxWidth: {
        app: '480px',
      },
    },
  },
  plugins: [],
};
