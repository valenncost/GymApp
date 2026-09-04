import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/estado/auth';
import { useDia, VASO_ML } from '@/estado/dia';
import {
  sumarMacros,
  traerComidas,
  traerRegistrosDiarios,
  traerRutinas,
  traerSesiones,
  type RutinaCompleta,
  type SesionConSeries,
} from '@/lib/datos';
import { iniciarSesion, useSesionActiva } from '@/lib/sesionActiva';
import { duracion, fechaRelativa, haceDias, hoy, lunesDeEstaSemana } from '@/lib/fechas';
import { kg as fkg, litros, num, porcentaje } from '@/lib/formato';
import { Anillo } from '@/componentes/Anillo';
import { Barra } from '@/componentes/Barra';
import { Hoja } from '@/componentes/Hoja';
import { Cargando, Seccion } from '@/componentes/varios';
import { IconoFlechaDer, IconoTilde, IconoVaso } from '@/componentes/Iconos';

export function Inicio() {
  const { usuario, perfil } = useAuth();
  const navegar = useNavigate();
  const sesionAbierta = useSesionActiva();
  const { registro, sumarVaso, alternarCreatina, anotarPeso } = useDia();

  const [rutinas, setRutinas] = useState<RutinaCompleta[] | null>(null);
  const [sesiones, setSesiones] = useState<SesionConSeries[]>([]);
  const [macros, setMacros] = useState({ kcal: 0, proteina_g: 0 });
  const [ultimoPeso, setUltimoPeso] = useState<number | null>(null);
  const [pidiendoPeso, setPidiendoPeso] = useState(false);

  useEffect(() => {
    void traerRutinas().then(setRutinas).catch(() => setRutinas([]));
    void traerSesiones(haceDias(30)).then(setSesiones).catch(() => {});
    void traerComidas(hoy())
      .then((c) => setMacros(sumarMacros(c)))
      .catch(() => {});
    void traerRegistrosDiarios(haceDias(120))
      .then((rs) => {
        const conPeso = rs.filter((r) => r.peso_corporal_kg !== null);
        const ultimo = conPeso[conPeso.length - 1];
        if (ultimo) setUltimoPeso(Number(ultimo.peso_corporal_kg));
      })
      .catch(() => {});
  }, []);

  // El peso de hoy, si ya se cargó, manda sobre el historico.
  const pesoMostrado = registro?.peso_corporal_kg ?? ultimoPeso;

  // La copia local puede venir en cualquier orden: ordenamos nosotros.
  const ultimasSesiones = useMemo(
    () => [...sesiones].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 5),
    [sesiones],
  );

  // "La rutina del dia" = la que sigue a la ultima que hiciste. No hay
  // calendario en el modelo: se rota A, B, C y vuelve a empezar.
  const rutinaDelDia = useMemo(() => {
    if (!rutinas || rutinas.length === 0) return null;
    const ultima = ultimasSesiones.find((s) => s.rutina_id);
    if (!ultima?.rutina_id) return rutinas[0] ?? null;
    const i = rutinas.findIndex((r) => r.id === ultima.rutina_id);
    if (i === -1) return rutinas[0] ?? null;
    return rutinas[(i + 1) % rutinas.length] ?? null;
  }, [rutinas, ultimasSesiones]);

  const lunes = lunesDeEstaSemana();
  const deLaSemana = sesiones.filter((s) => s.fecha >= lunes);
  const minutosSemana = deLaSemana.reduce((acc, s) => {
    if (!s.fin) return acc;
    return acc + (new Date(s.fin).getTime() - new Date(s.inicio).getTime());
  }, 0);

  const metaKcal = perfil?.meta_kcal ?? 2800;
  const metaProte = perfil?.meta_proteina_g ?? 140;
  const metaAgua = perfil?.meta_agua_ml ?? 3250;
  const metaCrea = perfil?.meta_creatina_g ?? 5;

  async function arrancar() {
    if (!usuario || !rutinaDelDia) return;
    if (sesionAbierta) {
      navegar('/sesion');
      return;
    }
    await iniciarSesion(usuario.id, rutinaDelDia.id, rutinaDelDia.ejercicios);
    navegar('/sesion');
  }

  const nombre = perfil?.nombre?.split(' ')[0] ?? '';

  return (
    <div className="space-y-6 pt-6">
      <header>
        <h1 className="titulo text-3xl">Hola{nombre ? `, ${nombre}` : ''}</h1>
        <p className="text-sm text-tenue">{fechaRelativa(hoy())} · a darle</p>
      </header>

      {/* Rutina del dia -------------------------------------------- */}
      {rutinas === null ? (
        <Cargando />
      ) : (
        <div className="tarjeta p-5">
          {sesionAbierta ? (
            <>
              <p className="text-xs text-tenue">Entrenamiento en curso</p>
              <h2 className="titulo mt-1 text-2xl">
                {sesionAbierta.series.length} series cargadas
              </h2>
              <button type="button" className="boton-acento mt-4 w-full" onClick={() => navegar('/sesion')}>
                Seguir entrenando
              </button>
            </>
          ) : rutinaDelDia ? (
            <>
              <p className="text-xs text-tenue">Hoy te toca</p>
              <h2 className="titulo mt-1 text-2xl">{rutinaDelDia.nombre}</h2>
              <p className="mt-1 text-xs text-tenue">
                {rutinaDelDia.ejercicios.length} ejercicios ·{' '}
                {rutinaDelDia.ejercicios.reduce((a, e) => a + e.series_objetivo, 0)} series
              </p>
              <button
                type="button"
                className="boton-acento mt-4 w-full py-4 text-lg"
                onClick={() => void arrancar()}
                disabled={rutinaDelDia.ejercicios.length === 0}
              >
                Iniciar rutina
              </button>
            </>
          ) : (
            <>
              <h2 className="titulo text-xl">Armá tu primera rutina</h2>
              <p className="mt-1 text-sm text-tenue">
                Cargá los ejercicios que hacés y después registrás cada serie.
              </p>
              <button type="button" className="boton-acento mt-4 w-full" onClick={() => navegar('/entreno')}>
                Ir a Entreno
              </button>
            </>
          )}
        </div>
      )}

      {/* Tres tarjetas chicas -------------------------------------- */}
      <div className="grid grid-cols-3 gap-3">
        <TarjetaChica etiqueta="Entrenos" valor={String(deLaSemana.length)} pie="esta semana" />
        <TarjetaChica etiqueta="Calorías" valor={num(Math.round(macros.kcal))} pie="hoy" />
        <TarjetaChica
          etiqueta="Tiempo"
          valor={minutosSemana > 0 ? duracion(minutosSemana) : '—'}
          pie="esta semana"
        />
      </div>

      {/* Objetivo de hoy ------------------------------------------- */}
      <Seccion titulo="Objetivo de hoy">
        <div className="tarjeta space-y-5 p-5">
          <div className="flex justify-center">
            <Anillo progreso={porcentaje(macros.kcal, metaKcal)}>
              <span className="cifra text-4xl leading-none">{num(Math.round(macros.kcal))}</span>
              <span className="mt-1 text-xs text-tenue num">de {num(metaKcal)} kcal</span>
            </Anillo>
          </div>

          <div className="space-y-4">
            <Barra
              etiqueta="Proteína"
              actual={num(Math.round(macros.proteina_g))}
              meta={num(metaProte)}
              unidad="g"
              valor={macros.proteina_g}
              objetivo={metaProte}
              onClick={() => navegar('/comidas')}
            />

            <Barra
              etiqueta="Agua"
              actual={litros(registro?.agua_ml ?? 0)}
              meta={litros(metaAgua)}
              unidad="L"
              valor={registro?.agua_ml ?? 0}
              objetivo={metaAgua}
              onClick={() => sumarVaso(1)}
              extra={
                <p className="mt-1.5 flex items-center gap-1 text-[11px] text-tenue">
                  <IconoVaso className="h-3.5 w-3.5" />
                  Tocá para sumar un vaso de {VASO_ML} ml
                </p>
              }
            />

            <Barra
              etiqueta="Creatina"
              actual={num(Number(registro?.creatina_g ?? 0))}
              meta={num(metaCrea)}
              unidad="g"
              valor={Number(registro?.creatina_g ?? 0)}
              objetivo={metaCrea}
              verdeAlCompletar
              onClick={alternarCreatina}
              extra={
                <p className="mt-1.5 text-[11px] text-tenue">
                  {Number(registro?.creatina_g ?? 0) >= metaCrea
                    ? `Tomada${registro?.creatina_hora ? ` a las ${registro.creatina_hora.slice(0, 5)}` : ''} · tocá para deshacer`
                    : 'Tocá para marcarla'}
                </p>
              }
            />

            <button
              type="button"
              onClick={() => setPidiendoPeso(true)}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="text-sm text-tenue">Peso corporal</span>
              <span className="flex items-center gap-2">
                <span className="cifra text-base">
                  {pesoMostrado !== null ? `${fkg(Number(pesoMostrado))} kg` : 'sin cargar'}
                </span>
                <IconoFlechaDer className="h-4 w-4 text-tenue" />
              </span>
            </button>
          </div>
        </div>
      </Seccion>

      {/* Ultimos entrenamientos ------------------------------------ */}
      <Seccion titulo="Últimos entrenamientos">
        {sesiones.length === 0 ? (
          <p className="text-sm text-tenue">Todavía no registraste ninguno.</p>
        ) : (
          <ul className="divide-y divide-borde overflow-hidden rounded-tarjeta border border-borde">
            {ultimasSesiones.map((s) => (
              <li key={s.id} className="flex items-center gap-3 bg-tarjeta px-4 py-3">
                <IconoTilde className="h-5 w-5 shrink-0 text-exito" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm">
                    {rutinas?.find((r) => r.id === s.rutina_id)?.nombre ?? 'Entrenamiento'}
                  </span>
                  <span className="block text-xs text-tenue">
                    {fechaRelativa(s.fecha)} · {s.series.length} series
                    {s.fin &&
                      ` · ${duracion(new Date(s.fin).getTime() - new Date(s.inicio).getTime())}`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Seccion>

      <PesoHoja
        abierta={pidiendoPeso}
        inicial={pesoMostrado}
        onCerrar={() => setPidiendoPeso(false)}
        onGuardar={(v) => {
          anotarPeso(v);
          setUltimoPeso(v);
          setPidiendoPeso(false);
        }}
      />
    </div>
  );
}

function TarjetaChica({ etiqueta, valor, pie }: { etiqueta: string; valor: string; pie: string }) {
  return (
    <div className="tarjeta px-3 py-4 text-center">
      <p className="text-[11px] text-tenue">{etiqueta}</p>
      <p className="cifra mt-1 text-2xl leading-none">{valor}</p>
      <p className="mt-1 text-[11px] text-tenue">{pie}</p>
    </div>
  );
}

export function PesoHoja({
  abierta,
  inicial,
  onCerrar,
  onGuardar,
}: {
  abierta: boolean;
  inicial: number | null;
  onCerrar(): void;
  onGuardar(v: number): void;
}) {
  const [texto, setTexto] = useState('');

  useEffect(() => {
    if (abierta) setTexto(inicial !== null ? String(inicial) : '');
  }, [abierta, inicial]);

  const valor = Number(texto.replace(',', '.'));
  const valido = Number.isFinite(valor) && valor > 20 && valor < 400;

  return (
    <Hoja abierta={abierta} titulo="Peso corporal" onCerrar={onCerrar}>
      <label className="block">
        <span className="mb-1 block text-xs text-tenue">Kilos de hoy</span>
        <input
          className="campo cifra text-center text-3xl"
          type="number"
          inputMode="decimal"
          step="0.1"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          autoFocus
        />
      </label>
      <button
        type="button"
        className="boton-acento mt-4 w-full"
        disabled={!valido}
        onClick={() => onGuardar(valor)}
      >
        Guardar
      </button>
    </Hoja>
  );
}
