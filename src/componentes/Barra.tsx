import { porcentaje } from '@/lib/formato';

interface Props {
  etiqueta: string;
  actual: string;
  meta: string;
  unidad?: string;
  valor: number;
  objetivo: number;
  color?: string;
  /** Se pinta de verde cuando esta completa (creatina). */
  verdeAlCompletar?: boolean;
  onClick?: () => void;
  extra?: React.ReactNode;
}

/** Barra horizontal con el numero actual sobre la meta. */
export function Barra({
  etiqueta,
  actual,
  meta,
  unidad,
  valor,
  objetivo,
  color = '#FF6B00',
  verdeAlCompletar = false,
  onClick,
  extra,
}: Props) {
  const p = porcentaje(valor, objetivo);
  const completa = objetivo > 0 && valor >= objetivo;
  const relleno = verdeAlCompletar && completa ? '#22C55E' : color;

  const contenido = (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm text-tenue">{etiqueta}</span>
        <span className="cifra text-base">
          <span className={completa && verdeAlCompletar ? 'text-exito' : 'text-texto'}>
            {actual}
          </span>
          <span className="text-tenue">
            {' / '}
            {meta}
            {unidad ? ` ${unidad}` : ''}
          </span>
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-borde">
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{ width: `${p * 100}%`, backgroundColor: relleno }}
        />
      </div>
      {extra}
    </>
  );

  if (!onClick) return <div className="w-full text-left">{contenido}</div>;

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-left transition-transform active:scale-[0.99]"
    >
      {contenido}
    </button>
  );
}
