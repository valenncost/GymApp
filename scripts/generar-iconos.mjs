#!/usr/bin/env node
// Genera los iconos de la PWA sin dependencias: dibuja una mancuerna
// naranja sobre fondo oscuro y escribe los PNG a mano (zlib + CRC32).
//   node scripts/generar-iconos.mjs

import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DESTINO = fileURLToPath(new URL('../public/icons/', import.meta.url));
mkdirSync(DESTINO, { recursive: true });

const FONDO = [0x0a, 0x0a, 0x0a];
const ACENTO = [0xff, 0x6b, 0x00];

const tablaCrc = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = tablaCrc[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

function chunk(tipo, data) {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(data.length);
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(cuerpo));
  return Buffer.concat([largo, cuerpo, crc]);
}

function png(ancho, alto, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(ancho, 0);
  ihdr.writeUInt32BE(alto, 4);
  ihdr[8] = 8; // bits por canal
  ihdr[9] = 2; // color type 2 = RGB
  const filas = Buffer.alloc(alto * (1 + ancho * 3));
  for (let y = 0; y < alto; y++) {
    const base = y * (1 + ancho * 3);
    filas[base] = 0; // filtro none
    for (let x = 0; x < ancho; x++) {
      const [r, g, b] = rgb(x, y);
      filas[base + 1 + x * 3] = r;
      filas[base + 2 + x * 3] = g;
      filas[base + 3 + x * 3] = b;
    }
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(filas, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Mancuerna en coordenadas relativas (0..1), centrada.
// Escala < 1 la achica para dejar zona segura en el icono maskable.
function dibujar(size, escala) {
  const dentro = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  return (px, py) => {
    // a coordenadas relativas al centro, ya des-escaladas
    const x = (px / size - 0.5) / escala + 0.5;
    const y = (py / size - 0.5) / escala + 0.5;
    const esMancuerna =
      dentro(x, y, 0.34, 0.455, 0.66, 0.545) || // barra
      dentro(x, y, 0.17, 0.33, 0.28, 0.67) || // disco izquierdo
      dentro(x, y, 0.72, 0.33, 0.83, 0.67) || // disco derecho
      dentro(x, y, 0.28, 0.39, 0.34, 0.61) || // tope izquierdo
      dentro(x, y, 0.66, 0.39, 0.72, 0.61); // tope derecho
    return esMancuerna ? ACENTO : FONDO;
  };
}

const salidas = [
  ['icono-192.png', 192, 0.86],
  ['icono-512.png', 512, 0.86],
  ['icono-maskable-512.png', 512, 0.62], // zona segura para el recorte
  ['apple-touch-icon.png', 180, 0.86],
];

for (const [nombre, size, escala] of salidas) {
  writeFileSync(DESTINO + nombre, png(size, size, dibujar(size, escala)));
  console.log(`  ${nombre} · ${size}x${size}`);
}

writeFileSync(
  DESTINO + 'icono.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#0A0A0A"/>
  <g fill="#FF6B00">
    <rect x="34" y="45.5" width="32" height="9"/>
    <rect x="17" y="33" width="11" height="34" rx="2"/>
    <rect x="72" y="33" width="11" height="34" rx="2"/>
    <rect x="28" y="39" width="6" height="22"/>
    <rect x="66" y="39" width="6" height="22"/>
  </g>
</svg>
`,
);
console.log('  icono.svg');
