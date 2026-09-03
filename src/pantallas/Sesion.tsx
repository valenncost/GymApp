import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/estado/auth';
import { traerEjercicios, traerRecords, traerUltimosPesos } from '@/lib/datos';
import {
  agregarEjercicioSuelto,
  agregarSerie,
  borrarSerie,
  descartarSesion,
  irA,
  ponerNota,
  reemplazarEjercicio,
  terminarSesion,
  useSesionActiva,
  useSesionRestaurada,
} from '@/lib/sesionActiva';
import { duracion, mmss } from '@/lib/fechas';
import { kg as fkg, num } from '@/lib/formato';
import { urlImagen, urlYoutube } from '@/lib/imagenes';
import type { Ejercicio, RecordEjercicio, UltimoPeso } from '@/lib/tipos';
import { Descanso } from '@/componentes/Descanso';
import { BuscadorEjercicios } from '@/componentes/BuscadorEjercicios';
import { Hoja } from '@/componentes/Hoja';
import { Cargando } from '@/componentes/varios';
import {
  IconoBasura,
  IconoCambiar,
  IconoFlechaDer,
  IconoFlechaIzq,
  IconoInfo,
  IconoMas,
  IconoTrofeo,
} from '@/componentes/Iconos';

type Hojas = null | 'cambiar' | 'agregar' | 'detalle' | 'terminar';

export function Sesion() {
  const navegar = useNavigate();
  const { perfil } = useAuth();
  const sesion = useSesionActiva();
  const restaurada = useSesionRestaurada();

  const [catalogo, setCatalogo] = useState<Ejercicio[]>([]);
  const [ultimos, setUltimos] = useState<Record<string, UltimoPeso>>({});
  const [records, setRecords] = useState<Record<string, RecordEjercicio>>({});
  const [hoja, setHoja] = useState<Hojas>(null);
  const [finDescanso, setFinDescanso] = useState<number | null>(null);
  const [festejo, setFestejo] = useState<string | null>(null);
  const [notasSesion, setNotasSesion] = useState('');

  useEffect(() => {
    void traerEjercicios().then(setCatalogo).catch(() => {});
    void traerUltimosPesos().then(setUltimos).catch(() => {});
    void traerRecords().then(setRecords).catch(() => {});
  }, []);

  // Sin sesion abierta no hay nada que mostrar acá. Se espera a que
  // termine de leerse IndexedDB para no rebotar de más al recargar.
  useEffect(() => {
    if (restaurada && sesion === null) navegar('/entreno', { replace: true });
  }, [restaurada, sesion, navegar]);

  if (!sesion) return <Cargando texto="Buscando la sesión…" />;

  const actual = sesion.ejercicios[sesion.indice];
  const seriesDeEste = actual
    ? sesion.series.filter((s) => s.ejercicio_id === actual.ejercicio_id)
    : [];
  const descansoSeg = actual?.descanso_seg ?? perfil?.descanso_seg ?? 120;

  async function guardar(peso: number, reps: number, rir: number | null) {
    if (!actual) return;
    const record = records[actual.ejercicio_id];
    await agregarSerie({
      ejercicio_id: actual.ejercicio_id,
      peso_kg: peso,
      reps,
      rir,
    });
    setFinDescanso(Date.now() + descansoSeg * 1000);

    const e1rm = peso * (1 + reps / 30);
    if (record && (peso > Number(record.peso_max) || e1rm > Number(record.e1rm_max))) {
      setFestejo(
        peso > Number(record.peso_max)
          ? `¡Récord! ${fkg(peso)} kg, antes ${fkg(Number(record.peso_max))} kg`
          : '¡Récord! Mejor serie que todo lo anterior',
      );
      setRecords({
        ...records,
        [actual.ejercicio_id]: {
          ejercicio_id: actual.ejercicio_id,
          peso_max: Math.max(peso, Number(record.peso_max)),
          e1rm_max: Math.max(e1rm, Number(record.e1rm_max)),
        },
      });
    } else if (!record) {
      setRecords({
        ...records,
        [actual.ejercicio_id]: { ejercicio_id: actual.ejercicio_id, peso_max: peso, e1rm_max: e1rm },
      });
    }
  }

  const total = sesion.ejercicios.length;

  return (
    <div className="space-y-4 pt-3">
      <Encabezado
        inicio={sesion.sesion.inicio}
        series={sesion.series.length}
        onTerminar={() => setHoja('terminar')}
      />

      <TiraDeEjercicios
        sesion={sesion}
        onIr={(i) => {
          irA(i);
          setFestejo(null);
        }}
        onAgregar={() => setHoja('agregar')}
      />

      {actual ? (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-tenue">
                Ejercicio {sesion.indice + 1} de {total}
              </p>
              <h1 className="titulo text-2xl leading-tight">{actual.ejercicio.nombre}</h1>
              <p className="mt-1 text-xs text-tenue">
                {actual.series_objetivo} series · {actual.reps_min}-{actual.reps_max} reps
                {ultimos[actual.ejercicio_id] && (
                  <>
                    {' · última vez '}
                    {fkg(Number(ultimos[actual.ejercicio_id]!.peso_kg))} kg ×{' '}
                    {ultimos[actual.ejercicio_id]!.reps}
                  </>
                )}
              </p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                aria-label="Ver el ejercicio"
                className="rounded-tarjeta border border-borde p-2 text-tenue"
                onClick={() => setHoja('detalle')}
              >
                <IconoInfo />
              </button>
              <button
                type="button"
                aria-label="Cambiar el ejercicio"
                className="rounded-tarjeta border border-borde p-2 text-tenue"
                onClick={() => setHoja('cambiar')}
              >
                <IconoCambiar />
              </button>
            </div>
          </div>

          {festejo && (
            <div className="flex items-center gap-2 rounded-tarjeta border border-exito/50 bg-exito/10 px-4 py-3 text-sm text-exito">
              <IconoTrofeo />
              {festejo}
            </div>
          )}

          <Descanso finaliza={finDescanso} onCambiar={setFinDescanso} />

          <CargaDeSerie
            key={actual.ejercicio_id}
            proximaSerie={seriesDeEste.length + 1}
            pesoSugerido={
              seriesDeEste[seriesDeEste.length - 1]?.peso_kg ??
              Number(ultimos[actual.ejercicio_id]?.peso_kg ?? 0)
            }
            repsSugeridas={
              seriesDeEste[seriesDeEste.length - 1]?.reps ??
              ultimos[actual.ejercicio_id]?.reps ??
              actual.reps_min
            }
            descansoSeg={descansoSeg}
            onGuardar={guardar}
          />

          <ListaDeSeries
            series={seriesDeEste}
            objetivo={actual.series_objetivo}
            record={records[actual.ejercicio_id]}
          />

          <NotaDelEjercicio
            key={`nota-${actual.ejercicio_id}`}
            valor={seriesDeEste[seriesDeEste.length - 1]?.nota ?? ''}
            onGuardar={(t) => void ponerNota(actual.ejercicio_id, t)}
          />

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              className="boton-borde flex-1"
              disabled={sesion.indice === 0}
              onClick={() => {
                irA(sesion.indice - 1);
                setFestejo(null);
              }}
            >
              <IconoFlechaIzq /> Anterior
            </button>
            <button
              type="button"
              className="boton-acento flex-1"
              disabled={sesion.indice >= total - 1}
              onClick={() => {
                irA(sesion.indice + 1);
                setFestejo(null);
              }}
            >
              Siguiente <IconoFlechaDer />
            </button>
          </div>
        </>
      ) : (
        <div className="tarjeta px-5 py-8 text-center text-sm text-tenue">
          Esta rutina no tiene ejercicios.
          <button
            type="button"
            className="boton-acento mt-4 w-full"
            onClick={() => setHoja('agregar')}
          >
            Agregar uno
          </button>
        </div>
      )}

      <Hoja abierta={hoja === 'cambiar'} titulo="Cambiar ejercicio" onCerrar={() => setHoja(null)}>
        <p className="mb-3 text-xs text-tenue">
          Las series que ya cargaste quedan guardadas con el ejercicio original.
        </p>
        <BuscadorEjercicios
          ejercicios={catalogo}
          onElegir={(e) => {
            reemplazarEjercicio(sesion.indice, e);
            setHoja(null);
          }}
        />
      </Hoja>

      <Hoja abierta={hoja === 'agregar'} titulo="Agregar ejercicio" onCerrar={() => setHoja(null)}>
        <p className="mb-3 text-xs text-tenue">Se suma solo a esta sesión, no a la rutina.</p>
        <BuscadorEjercicios
          ejercicios={catalogo}
          yaUsados={new Set(sesion.ejercicios.map((e) => e.ejercicio_id))}
          onElegir={(e) => {
            agregarEjercicioSuelto(e);
            setHoja(null);
          }}
        />
      </Hoja>

      <Hoja
        abierta={hoja === 'detalle'}
        titulo={actual?.ejercicio.nombre ?? 'Ejercicio'}
        onCerrar={() => setHoja(null)}
      >
        {actual && <DetalleEjercicio ejercicio={actual.ejercicio} />}
      </Hoja>

      <Hoja abierta={hoja === 'terminar'} titulo="Terminar entrenamiento" onCerrar={() => setHoja(null)}>
        <p className="text-sm text-tenue">
          {sesion.series.length} series ·{' '}
          {duracion(Date.now() - new Date(sesion.sesion.inicio).getTime())}
        </p>
        <textarea
          className="campo mt-4 min-h-[90px]"
          placeholder="Notas del día (opcional)"
          value={notasSesion}
          onChange={(e) => setNotasSesion(e.target.value)}
        />
        <button
          type="button"
          className="boton-acento mt-4 w-full"
          onClick={async () => {
            await terminarSesion(notasSesion);
            navegar('/', { replace: true });
          }}
        >
          Guardar y terminar
        </button>
        <button
          type="button"
          className="mt-3 w-full py-3 text-center text-sm text-error"
          onClick={async () => {
            if (!confirm('¿Descartás todo el entrenamiento?')) return;
            await descartarSesion();
            navegar('/entreno', { replace: true });
          }}
        >
          Descartar el entrenamiento
        </button>
      </Hoja>
    </div>
  );
}

// --------------------------------------------------------------- partes

function Encabezado({
  inicio,
  series,
  onTerminar,
}: {
  inicio: string;
  series: number;
  onTerminar(): void;
}) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const transcurrido = (ahora - new Date(inicio).getTime()) / 1000;

  return (
    <div className="flex items-center justify-between">
      <div>
        <p className="cifra text-2xl">{mmss(transcurrido)}</p>
        <p className="text-xs text-tenue">
          {series} {series === 1 ? 'serie' : 'series'} en total
        </p>
      </div>
      <button type="button" className="boton-borde px-4 py-2 text-sm" onClick={onTerminar}>
        Terminar
      </button>
    </div>
  );
}

function TiraDeEjercicios({
  sesion,
  onIr,
  onAgregar,
}: {
  sesion: NonNullable<ReturnType<typeof useSesionActiva>>;
  onIr(i: number): void;
  onAgregar(): void;
}) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {sesion.ejercicios.map((e, i) => {
        const hechas = sesion.series.filter((s) => s.ejercicio_id === e.ejercicio_id).length;
        const completo = hechas >= e.series_objetivo;
        return (
          <button
            key={e.id}
            type="button"
            onClick={() => onIr(i)}
            className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs ${
              i === sesion.indice
                ? 'border-acento text-acento'
                : completo
                  ? 'border-exito/50 text-exito'
                  : 'border-borde text-tenue'
            }`}
          >
            <span className="max-w-[120px] truncate">{e.ejercicio.nombre}</span>
            <span className="num">
              {hechas}/{e.series_objetivo}
            </span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={onAgregar}
        aria-label="Agregar ejercicio"
        className="flex shrink-0 items-center rounded-full border border-borde px-3 py-1.5 text-tenue"
      >
        <IconoMas className="h-4 w-4" />
      </button>
    </div>
  );
}

function CargaDeSerie({
  proximaSerie,
  pesoSugerido,
  repsSugeridas,
  descansoSeg,
  onGuardar,
}: {
  proximaSerie: number;
  pesoSugerido: number;
  repsSugeridas: number;
  descansoSeg: number;
  onGuardar(peso: number, reps: number, rir: number | null): Promise<void>;
}) {
  const [peso, setPeso] = useState(() => (pesoSugerido ? String(pesoSugerido) : ''));
  const [reps, setReps] = useState(() => String(repsSugeridas || ''));
  const [rir, setRir] = useState('');
  const [guardando, setGuardando] = useState(false);
  const campoPeso = useRef<HTMLInputElement>(null);
  // Los pesos de la vez pasada pueden llegar despues de que se dibuje la
  // pantalla. Mientras el usuario no haya tocado nada, los aplicamos.
  const tocado = useRef(false);

  useEffect(() => {
    if (tocado.current) return;
    if (pesoSugerido) setPeso(String(pesoSugerido));
    if (repsSugeridas) setReps(String(repsSugeridas));
  }, [pesoSugerido, repsSugeridas]);

  const pesoNum = Number(peso.replace(',', '.'));
  const repsNum = Number(reps);
  const valido = Number.isFinite(pesoNum) && pesoNum >= 0 && Number.isInteger(repsNum) && repsNum > 0;

  return (
    <div className="tarjeta space-y-3 p-4">
      <div className="flex items-center justify-between">
        <span className="titulo text-sm text-tenue">Serie {proximaSerie}</span>
        <span className="text-xs text-tenue">descanso {mmss(descansoSeg)}</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-xs text-tenue">Kilos</span>
          <input
            ref={campoPeso}
            className="campo cifra text-center text-2xl"
            type="number"
            inputMode="decimal"
            step="0.5"
            min="0"
            value={peso}
            onChange={(e) => {
              tocado.current = true;
              setPeso(e.target.value);
            }}
            onFocus={(e) => e.target.select()}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-tenue">Reps</span>
          <input
            className="campo cifra text-center text-2xl"
            type="number"
            inputMode="numeric"
            step="1"
            min="1"
            value={reps}
            onChange={(e) => {
              tocado.current = true;
              setReps(e.target.value);
            }}
            onFocus={(e) => e.target.select()}
          />
        </label>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-xs text-tenue">RIR</span>
        {['', '0', '1', '2', '3'].map((v) => (
          <button
            key={v || 'sin'}
            type="button"
            onClick={() => setRir(v)}
            className={`min-w-9 rounded-tarjeta border px-2.5 py-1.5 text-xs ${
              rir === v ? 'border-acento text-acento' : 'border-borde text-tenue'
            }`}
          >
            {v === '' ? '—' : v}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="boton-acento w-full py-4 text-lg"
        disabled={!valido || guardando}
        onClick={async () => {
          if (!valido) return;
          setGuardando(true);
          try {
            await onGuardar(pesoNum, repsNum, rir === '' ? null : Number(rir));
            campoPeso.current?.blur();
          } finally {
            setGuardando(false);
          }
        }}
      >
        Guardar serie
      </button>
    </div>
  );
}

function ListaDeSeries({
  series,
  objetivo,
  record,
}: {
  series: { id: string; numero: number; peso_kg: number; reps: number; rir: number | null }[];
  objetivo: number;
  record?: RecordEjercicio;
}) {
  if (series.length === 0) {
    return (
      <p className="text-center text-sm text-tenue">
        Todavía no cargaste ninguna serie. Van {objetivo}.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-borde overflow-hidden rounded-tarjeta border border-borde">
      {series.map((s) => {
        const esRecord = record && Number(s.peso_kg) >= Number(record.peso_max);
        return (
          <li key={s.id} className="flex items-center gap-3 bg-tarjeta px-4 py-3">
            <span className="cifra w-6 text-tenue">{s.numero}</span>
            <span className="cifra text-lg">
              {fkg(Number(s.peso_kg))} <span className="text-sm text-tenue">kg</span>
            </span>
            <span className="cifra text-lg">
              {s.reps} <span className="text-sm text-tenue">reps</span>
            </span>
            {s.rir !== null && <span className="text-xs text-tenue">RIR {s.rir}</span>}
            {esRecord && <IconoTrofeo className="h-4 w-4 text-exito" />}
            <span className="ml-auto text-xs text-tenue num">
              {num(Number(s.peso_kg) * s.reps)} kg
            </span>
            <button
              type="button"
              aria-label={`Borrar la serie ${s.numero}`}
              className="p-1 text-tenue"
              onClick={() => void borrarSerie(s.id)}
            >
              <IconoBasura className="h-4 w-4" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function NotaDelEjercicio({
  valor,
  onGuardar,
}: {
  valor: string;
  onGuardar(texto: string): void;
}) {
  const [texto, setTexto] = useState(valor);
  return (
    <input
      className="campo text-sm"
      placeholder="Nota del ejercicio (agarre, altura del asiento…)"
      value={texto}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={() => {
        if (texto !== valor) onGuardar(texto);
      }}
    />
  );
}

function DetalleEjercicio({ ejercicio }: { ejercicio: Ejercicio }) {
  const [falloImagen, setFalloImagen] = useState(false);
  const imagen = useMemo(() => urlImagen(ejercicio), [ejercicio]);

  return (
    <div className="space-y-4">
      {imagen && !falloImagen ? (
        <img
          src={imagen}
          alt={ejercicio.nombre}
          className="w-full rounded-tarjeta border border-borde bg-fondo"
          onError={() => setFalloImagen(true)}
        />
      ) : (
        <p className="text-sm text-tenue">Este ejercicio no tiene imagen cargada.</p>
      )}

      <p className="text-sm text-tenue">
        {[ejercicio.grupo_muscular, ejercicio.equipamiento].filter(Boolean).join(' · ')}
      </p>

      <a
        className="boton-borde w-full"
        href={urlYoutube(ejercicio.nombre)}
        target="_blank"
        rel="noreferrer"
      >
        Buscar en YouTube
      </a>
    </div>
  );
}
