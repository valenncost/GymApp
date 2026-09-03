import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  actualizarCacheRutinas,
  borrarRutina,
  guardarEjercicioDeRutina,
  quitarEjercicioDeRutina,
  renombrarRutina,
  traerEjercicios,
  traerRutinas,
  type RutinaCompleta,
} from '@/lib/datos';
import { uuid } from '@/lib/formato';
import { mmss } from '@/lib/fechas';
import type { Ejercicio, EjercicioDeRutina } from '@/lib/tipos';
import { BuscadorEjercicios } from '@/componentes/BuscadorEjercicios';
import { Hoja } from '@/componentes/Hoja';
import { Cargando } from '@/componentes/varios';
import {
  IconoAbajo,
  IconoArriba,
  IconoBasura,
  IconoFlechaIzq,
  IconoMas,
} from '@/componentes/Iconos';

export function EditorRutina() {
  const { rutinaId } = useParams();
  const navegar = useNavigate();

  const [todas, setTodas] = useState<RutinaCompleta[] | null>(null);
  const [catalogo, setCatalogo] = useState<Ejercicio[]>([]);
  const [agregando, setAgregando] = useState(false);

  useEffect(() => {
    void traerRutinas()
      .then(setTodas)
      .catch(() => setTodas([]));
    void traerEjercicios().then(setCatalogo).catch(() => {});
  }, []);

  const rutina = useMemo(
    () => todas?.find((r) => r.id === rutinaId) ?? null,
    [todas, rutinaId],
  );

  /** Guarda la rutina editada en memoria y en la copia local. */
  async function aplicar(nueva: RutinaCompleta) {
    if (!todas) return;
    const lista = todas.map((r) => (r.id === nueva.id ? nueva : r));
    setTodas(lista);
    await actualizarCacheRutinas(lista);
  }

  async function reordenar(ejercicios: EjercicioDeRutina[]) {
    if (!rutina) return;
    const conOrden = ejercicios.map((e, i) => ({ ...e, orden: i }));
    await aplicar({ ...rutina, ejercicios: conOrden });
    for (const e of conOrden) {
      const { ejercicio: _e, ...fila } = e;
      await guardarEjercicioDeRutina(fila);
    }
  }

  async function cambiar(id: string, cambios: Partial<EjercicioDeRutina>) {
    if (!rutina) return;
    const ejercicios = rutina.ejercicios.map((e) => (e.id === id ? { ...e, ...cambios } : e));
    await aplicar({ ...rutina, ejercicios });
    const editado = ejercicios.find((e) => e.id === id);
    if (editado) {
      const { ejercicio: _e, ...fila } = editado;
      await guardarEjercicioDeRutina(fila);
    }
  }

  async function agregar(ejercicio: Ejercicio) {
    if (!rutina) return;
    const nuevo: EjercicioDeRutina = {
      id: uuid(),
      rutina_id: rutina.id,
      ejercicio_id: ejercicio.id,
      orden: rutina.ejercicios.length,
      series_objetivo: 3,
      reps_min: 8,
      reps_max: 12,
      descanso_seg: null,
      ejercicio,
    };
    await aplicar({ ...rutina, ejercicios: [...rutina.ejercicios, nuevo] });
    const { ejercicio: _e, ...fila } = nuevo;
    await guardarEjercicioDeRutina(fila);
    setAgregando(false);
  }

  async function quitar(id: string) {
    if (!rutina) return;
    await aplicar({ ...rutina, ejercicios: rutina.ejercicios.filter((e) => e.id !== id) });
    await quitarEjercicioDeRutina(id);
  }

  if (todas === null) return <Cargando />;
  if (!rutina) {
    return (
      <div className="pt-6">
        <p className="text-tenue">No encontré esa rutina.</p>
        <button type="button" className="boton-borde mt-4 w-full" onClick={() => navegar('/entreno')}>
          Volver
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 pt-6">
      <button
        type="button"
        onClick={() => navegar('/entreno')}
        className="flex items-center gap-1 text-sm text-tenue"
      >
        <IconoFlechaIzq /> Entreno
      </button>

      <input
        className="campo titulo text-2xl"
        value={rutina.nombre}
        onChange={(e) => void aplicar({ ...rutina, nombre: e.target.value })}
        onBlur={() => void renombrarRutina(rutina.id, rutina.nombre)}
      />

      <ul className="space-y-3">
        {rutina.ejercicios.map((e, i) => (
          <li key={e.id} className="tarjeta p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-base">{e.ejercicio.nombre}</p>
                <p className="text-xs text-tenue">
                  {[e.ejercicio.grupo_muscular, e.ejercicio.equipamiento]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-label="Subir"
                  disabled={i === 0}
                  className="p-1.5 text-tenue disabled:opacity-30"
                  onClick={() => {
                    const l = [...rutina.ejercicios];
                    const [x] = l.splice(i, 1);
                    if (x) l.splice(i - 1, 0, x);
                    void reordenar(l);
                  }}
                >
                  <IconoArriba />
                </button>
                <button
                  type="button"
                  aria-label="Bajar"
                  disabled={i === rutina.ejercicios.length - 1}
                  className="p-1.5 text-tenue disabled:opacity-30"
                  onClick={() => {
                    const l = [...rutina.ejercicios];
                    const [x] = l.splice(i, 1);
                    if (x) l.splice(i + 1, 0, x);
                    void reordenar(l);
                  }}
                >
                  <IconoAbajo />
                </button>
                <button
                  type="button"
                  aria-label="Sacar de la rutina"
                  className="p-1.5 text-error"
                  onClick={() => void quitar(e.id)}
                >
                  <IconoBasura />
                </button>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-4 gap-2">
              <Numerito
                etiqueta="Series"
                valor={e.series_objetivo}
                min={1}
                max={12}
                onCambiar={(v) => void cambiar(e.id, { series_objetivo: v })}
              />
              <Numerito
                etiqueta="Reps mín"
                valor={e.reps_min}
                min={1}
                max={50}
                onCambiar={(v) => void cambiar(e.id, { reps_min: v })}
              />
              <Numerito
                etiqueta="Reps máx"
                valor={e.reps_max}
                min={1}
                max={50}
                onCambiar={(v) => void cambiar(e.id, { reps_max: v })}
              />
              <label className="block">
                <span className="mb-1 block text-[11px] text-tenue">Descanso</span>
                <select
                  className="campo px-2 py-2 text-center text-sm"
                  value={e.descanso_seg ?? ''}
                  onChange={(ev) =>
                    void cambiar(e.id, {
                      descanso_seg: ev.target.value === '' ? null : Number(ev.target.value),
                    })
                  }
                >
                  <option value="">—</option>
                  {[45, 60, 90, 120, 150, 180, 240, 300].map((s) => (
                    <option key={s} value={s}>
                      {mmss(s)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </li>
        ))}
      </ul>

      <button type="button" className="boton-borde w-full" onClick={() => setAgregando(true)}>
        <IconoMas /> Agregar ejercicio
      </button>

      <button
        type="button"
        className="w-full py-3 text-center text-sm text-error"
        onClick={async () => {
          if (!confirm(`¿Borrar la rutina "${rutina.nombre}"?`)) return;
          const lista = todas.filter((r) => r.id !== rutina.id);
          setTodas(lista);
          await actualizarCacheRutinas(lista);
          await borrarRutina(rutina.id);
          navegar('/entreno');
        }}
      >
        Borrar rutina
      </button>

      <Hoja abierta={agregando} titulo="Agregar ejercicio" onCerrar={() => setAgregando(false)}>
        <BuscadorEjercicios
          ejercicios={catalogo}
          yaUsados={new Set(rutina.ejercicios.map((e) => e.ejercicio_id))}
          onElegir={(e) => void agregar(e)}
        />
      </Hoja>
    </div>
  );
}

function Numerito({
  etiqueta,
  valor,
  min,
  max,
  onCambiar,
}: {
  etiqueta: string;
  valor: number;
  min: number;
  max: number;
  onCambiar(v: number): void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] text-tenue">{etiqueta}</span>
      <input
        className="campo cifra px-2 py-2 text-center text-sm"
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={valor}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (Number.isInteger(v) && v >= min && v <= max) onCambiar(v);
        }}
      />
    </label>
  );
}
