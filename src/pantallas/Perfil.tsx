import { useEffect, useState } from 'react';
import { useAuth } from '@/estado/auth';
import { mmss } from '@/lib/fechas';
import { litros } from '@/lib/formato';
import { Aviso, Seccion } from '@/componentes/varios';

export function Perfil() {
  const { usuario, perfil, guardarPerfil, salir } = useAuth();
  const [borrador, setBorrador] = useState(perfil);
  const [estado, setEstado] = useState<'quieto' | 'guardando' | 'listo'>('quieto');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setBorrador(perfil), [perfil]);

  if (!perfil || !borrador) return null;

  const cambio = JSON.stringify(borrador) !== JSON.stringify(perfil);

  async function guardar() {
    if (!borrador) return;
    setEstado('guardando');
    setError(null);
    try {
      await guardarPerfil({
        nombre: borrador.nombre,
        altura_cm: borrador.altura_cm,
        meta_kcal: borrador.meta_kcal,
        meta_proteina_g: borrador.meta_proteina_g,
        meta_agua_ml: borrador.meta_agua_ml,
        meta_creatina_g: borrador.meta_creatina_g,
        descanso_seg: borrador.descanso_seg,
      });
      setEstado('listo');
      setTimeout(() => setEstado('quieto'), 1500);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pude guardar.');
      setEstado('quieto');
    }
  }

  return (
    <div className="space-y-6 pt-6">
      <h1 className="titulo text-3xl">Perfil</h1>

      <Seccion titulo="Vos">
        <div className="tarjeta space-y-3 p-4">
          <label className="block">
            <span className="mb-1 block text-xs text-tenue">Nombre</span>
            <input
              className="campo"
              value={borrador.nombre ?? ''}
              onChange={(e) => setBorrador({ ...borrador, nombre: e.target.value })}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-tenue">Altura (cm)</span>
            <input
              className="campo cifra"
              type="number"
              inputMode="numeric"
              value={borrador.altura_cm ?? ''}
              onChange={(e) =>
                setBorrador({
                  ...borrador,
                  altura_cm: e.target.value === '' ? null : Number(e.target.value),
                })
              }
            />
          </label>
          <p className="text-xs text-tenue">{usuario?.email}</p>
        </div>
      </Seccion>

      <Seccion titulo="Metas del día">
        <div className="tarjeta space-y-3 p-4">
          <Meta
            etiqueta="Calorías"
            unidad="kcal"
            valor={borrador.meta_kcal}
            paso={50}
            onCambiar={(v) => setBorrador({ ...borrador, meta_kcal: v })}
          />
          <Meta
            etiqueta="Proteína"
            unidad="g"
            valor={borrador.meta_proteina_g}
            paso={5}
            onCambiar={(v) => setBorrador({ ...borrador, meta_proteina_g: v })}
          />
          <Meta
            etiqueta="Agua"
            unidad="ml"
            valor={borrador.meta_agua_ml}
            paso={250}
            ayuda={`${litros(borrador.meta_agua_ml)} L`}
            onCambiar={(v) => setBorrador({ ...borrador, meta_agua_ml: v })}
          />
          <Meta
            etiqueta="Creatina"
            unidad="g"
            valor={borrador.meta_creatina_g}
            paso={1}
            onCambiar={(v) => setBorrador({ ...borrador, meta_creatina_g: v })}
          />
        </div>
      </Seccion>

      <Seccion titulo="Entrenamiento">
        <div className="tarjeta p-4">
          <label className="block">
            <span className="mb-1 block text-xs text-tenue">
              Descanso entre series (se puede cambiar por ejercicio)
            </span>
            <select
              className="campo"
              value={borrador.descanso_seg}
              onChange={(e) => setBorrador({ ...borrador, descanso_seg: Number(e.target.value) })}
            >
              {[45, 60, 90, 120, 150, 180, 240, 300].map((s) => (
                <option key={s} value={s}>
                  {mmss(s)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Seccion>

      {error && <Aviso>{error}</Aviso>}

      <button
        type="button"
        className="boton-acento w-full"
        disabled={!cambio || estado === 'guardando'}
        onClick={() => void guardar()}
      >
        {estado === 'guardando' ? 'Guardando…' : estado === 'listo' ? 'Guardado' : 'Guardar cambios'}
      </button>

      <button
        type="button"
        className="w-full py-3 text-center text-sm text-error"
        onClick={() => void salir()}
      >
        Cerrar sesión
      </button>
    </div>
  );
}

function Meta({
  etiqueta,
  unidad,
  valor,
  paso,
  ayuda,
  onCambiar,
}: {
  etiqueta: string;
  unidad: string;
  valor: number;
  paso: number;
  ayuda?: string;
  onCambiar(v: number): void;
}) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span>
        <span className="block text-sm">{etiqueta}</span>
        {ayuda && <span className="block text-xs text-tenue num">{ayuda}</span>}
      </span>
      <span className="flex items-center gap-2">
        <input
          className="campo cifra w-28 px-2 py-2 text-center"
          type="number"
          inputMode="numeric"
          step={paso}
          min={0}
          value={valor}
          onChange={(e) => onCambiar(Math.max(0, Number(e.target.value)))}
        />
        <span className="w-8 text-xs text-tenue">{unidad}</span>
      </span>
    </label>
  );
}
