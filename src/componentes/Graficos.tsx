/**
 * Graficos en SVG a mano. Son dos y son simples: una linea para las
 * series de tiempo y barras para el volumen semanal. No vale la pena
 * meter una libreria de 300 kB para esto, y asi respetan la paleta.
 */

interface Punto {
  etiqueta: string;
  valor: number;
}

const ALTO = 140;
const ANCHO = 320;
const MARGEN = { arriba: 12, abajo: 22, izq: 6, der: 6 };

export function GraficoLinea({
  puntos,
  unidad = '',
  color = '#FF6B00',
}: {
  puntos: Punto[];
  unidad?: string;
  color?: string;
}) {
  if (puntos.length === 0) {
    return <p className="py-8 text-center text-sm text-tenue">Sin datos todavía.</p>;
  }
  if (puntos.length === 1) {
    const unico = puntos[0]!;
    return (
      <p className="py-8 text-center">
        <span className="cifra text-3xl">
          {unico.valor.toLocaleString('es-AR', { maximumFractionDigits: 1 })}
        </span>
        <span className="text-sm text-tenue"> {unidad}</span>
        <span className="mt-1 block text-xs text-tenue">
          {unico.etiqueta} · con un solo dato no hay curva
        </span>
      </p>
    );
  }

  const valores = puntos.map((p) => p.valor);
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const rango = max - min || 1;
  const util = ALTO - MARGEN.arriba - MARGEN.abajo;

  const x = (i: number) =>
    MARGEN.izq + (i * (ANCHO - MARGEN.izq - MARGEN.der)) / (puntos.length - 1);
  const y = (v: number) => MARGEN.arriba + util - ((v - min) / rango) * util;

  const linea = puntos.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(p.valor)}`).join(' ');
  const area = `${linea} L ${x(puntos.length - 1)} ${ALTO - MARGEN.abajo} L ${x(0)} ${
    ALTO - MARGEN.abajo
  } Z`;
  const ultimo = puntos[puntos.length - 1]!;

  return (
    <div>
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} className="w-full" role="img">
        <path d={area} fill={color} opacity="0.12" />
        <path d={linea} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
        {puntos.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.valor)} r={i === puntos.length - 1 ? 4 : 2.5} fill={color} />
        ))}
        <text x={MARGEN.izq} y={ALTO - 6} fill="#A1A1A1" fontSize="10">
          {puntos[0]!.etiqueta}
        </text>
        <text x={ANCHO - MARGEN.der} y={ALTO - 6} fill="#A1A1A1" fontSize="10" textAnchor="end">
          {ultimo.etiqueta}
        </text>
      </svg>
      <div className="flex justify-between text-xs text-tenue">
        <span className="num">
          mín {min.toLocaleString('es-AR', { maximumFractionDigits: 1 })} {unidad}
        </span>
        <span className="num text-texto">
          ahora {ultimo.valor.toLocaleString('es-AR', { maximumFractionDigits: 1 })} {unidad}
        </span>
        <span className="num">
          máx {max.toLocaleString('es-AR', { maximumFractionDigits: 1 })} {unidad}
        </span>
      </div>
    </div>
  );
}

export function GraficoBarras({
  puntos,
  unidad = '',
  color = '#FF6B00',
}: {
  puntos: Punto[];
  unidad?: string;
  color?: string;
}) {
  if (puntos.length === 0) {
    return <p className="py-8 text-center text-sm text-tenue">Sin datos todavía.</p>;
  }

  const max = Math.max(...puntos.map((p) => p.valor), 1);

  return (
    <div className="space-y-2">
      {puntos.map((p) => (
        <div key={p.etiqueta} className="flex items-center gap-3">
          <span className="w-16 shrink-0 text-xs text-tenue">{p.etiqueta}</span>
          <div className="h-6 flex-1 overflow-hidden rounded-md bg-borde">
            <div
              className="h-full rounded-md transition-[width] duration-500"
              style={{ width: `${(p.valor / max) * 100}%`, backgroundColor: color }}
            />
          </div>
          <span className="num w-20 shrink-0 text-right text-xs">
            {Math.round(p.valor).toLocaleString('es-AR')} {unidad}
          </span>
        </div>
      ))}
    </div>
  );
}
