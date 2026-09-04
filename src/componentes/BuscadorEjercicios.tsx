import { useMemo, useState } from 'react';
import { normalizar } from '@/lib/formato';
import type { Ejercicio } from '@/lib/tipos';
import { IconoBuscar } from './Iconos';

interface Props {
  ejercicios: Ejercicio[];
  onElegir(e: Ejercicio): void;
  /** Ids ya usados, para marcarlos. */
  yaUsados?: Set<string>;
}

export function BuscadorEjercicios({ ejercicios, onElegir, yaUsados }: Props) {
  const [texto, setTexto] = useState('');
  const [grupo, setGrupo] = useState<string | null>(null);

  const grupos = useMemo(
    () =>
      [...new Set(ejercicios.map((e) => e.grupo_muscular).filter(Boolean))].sort() as string[],
    [ejercicios],
  );

  const resultados = useMemo(() => {
    const q = normalizar(texto.trim());
    return ejercicios
      .filter((e) => (grupo ? e.grupo_muscular === grupo : true))
      .filter((e) => (q ? normalizar(e.nombre).includes(q) : true))
      .slice(0, 80);
  }, [ejercicios, texto, grupo]);

  return (
    <div className="space-y-3">
      <div className="relative">
        <IconoBuscar className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-tenue" />
        <input
          className="campo pl-10"
          placeholder="Buscar ejercicio"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          autoFocus
        />
      </div>

      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
        <Chip activo={grupo === null} onClick={() => setGrupo(null)}>
          Todos
        </Chip>
        {grupos.map((g) => (
          <Chip key={g} activo={grupo === g} onClick={() => setGrupo(g)}>
            {g}
          </Chip>
        ))}
      </div>

      <ul className="divide-y divide-borde">
        {resultados.map((e) => (
          <li key={e.id}>
            <button
              type="button"
              onClick={() => onElegir(e)}
              className="flex w-full items-center justify-between gap-3 py-3 text-left"
            >
              <span>
                <span className="block text-sm">{e.nombre}</span>
                <span className="block text-xs text-tenue">
                  {[e.grupo_muscular, e.equipamiento].filter(Boolean).join(' · ')}
                  {e.user_id ? ' · propio' : ''}
                </span>
              </span>
              {yaUsados?.has(e.id) && <span className="text-xs text-acento">ya está</span>}
            </button>
          </li>
        ))}
        {resultados.length === 0 && (
          <li className="py-6 text-center text-sm text-tenue">Nada con ese nombre.</li>
        )}
      </ul>
    </div>
  );
}

function Chip({
  activo,
  onClick,
  children,
}: {
  activo: boolean;
  onClick(): void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs ${
        activo ? 'border-acento bg-acento text-fondo' : 'border-borde text-tenue'
      }`}
    >
      {children}
    </button>
  );
}
