import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/estado/auth';
import { useDia } from '@/estado/dia';
import {
  traerEjercicios,
  traerProgresion,
  traerRegistrosDiarios,
  traerSesiones,
  type PuntoProgresion,
  type SesionConSeries,
} from '@/lib/datos';
import { desdeISO, fechaCorta, haceDias } from '@/lib/fechas';
import { kg as fkg, litros, num } from '@/lib/formato';
import type { Ejercicio, RegistroDiario } from '@/lib/tipos';
import { GraficoBarras, GraficoLinea } from '@/componentes/Graficos';
import { Cargando, Seccion } from '@/componentes/varios';
import { PesoHoja } from './Inicio';

export function Progreso() {
  const { perfil } = useAuth();
  const { registro, anotarPeso } = useDia();

  const [diarios, setDiarios] = useState<RegistroDiario[] | null>(null);
  const [sesiones, setSesiones] = useState<SesionConSeries[]>([]);
  const [ejercicios, setEjercicios] = useState<Ejercicio[]>([]);
  const [elegido, setElegido] = useState<string>('');
  const [progresion, setProgresion] = useState<PuntoProgresion[]>([]);
  const [pidiendoPeso, setPidiendoPeso] = useState(false);

  useEffect(() => {
    void traerRegistrosDiarios(haceDias(180)).then(setDiarios).catch(() => setDiarios([]));
    void traerSesiones(haceDias(120)).then(setSesiones).catch(() => {});
    void traerEjercicios().then(setEjercicios).catch(() => {});
  }, []);

  // Por defecto, el ejercicio que mas veces entrenaste.
  const masFrecuentes = useMemo(() => {
    const cuenta = new Map<string, number>();
    for (const s of sesiones) {
      for (const serie of s.series) {
        cuenta.set(serie.ejercicio_id, (cuenta.get(serie.ejercicio_id) ?? 0) + 1);
      }
    }
    return [...cuenta.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => ejercicios.find((e) => e.id === id))
      .filter((e): e is Ejercicio => Boolean(e));
  }, [sesiones, ejercicios]);

  useEffect(() => {
    if (!elegido && masFrecuentes[0]) setElegido(masFrecuentes[0].id);
  }, [masFrecuentes, elegido]);

  useEffect(() => {
    if (!elegido) return;
    void traerProgresion(elegido).then(setProgresion).catch(() => setProgresion([]));
  }, [elegido]);

  const pesos = useMemo(
    () =>
      (diarios ?? [])
        .filter((d) => d.peso_corporal_kg !== null)
        // Ordenamos acá: la copia local puede tener las fechas mezcladas.
        .sort((a, b) => a.fecha.localeCompare(b.fecha))
        .map((d) => ({ etiqueta: fechaCorta(d.fecha), valor: Number(d.peso_corporal_kg) })),
    [diarios],
  );

  const volumenSemanal = useMemo(() => {
    const porSemana = new Map<string, number>();
    for (const s of [...sesiones].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
      const d = desdeISO(s.fecha);
      d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // al lunes
      const clave = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      const vol = s.series.reduce((a, x) => a + Number(x.peso_kg) * x.reps, 0);
      porSemana.set(clave, (porSemana.get(clave) ?? 0) + vol);
    }
    return [...porSemana.entries()]
      .slice(-8)
      .map(([etiqueta, valor]) => ({ etiqueta, valor }));
  }, [sesiones]);

  const rachaCreatina = useMemo(() => {
    const meta = perfil?.meta_creatina_g ?? 5;
    const porFecha = new Map((diarios ?? []).map((d) => [d.fecha, Number(d.creatina_g)]));
    let racha = 0;
    for (let i = 0; i < 400; i++) {
      const f = haceDias(i);
      const g = porFecha.get(f) ?? 0;
      if (g >= meta) racha++;
      else if (i > 0) break; // el dia de hoy todavia puede completarse
    }
    return racha;
  }, [diarios, perfil]);

  const aguaPromedio = useMemo(() => {
    const ultimos = Array.from({ length: 7 }, (_, i) => haceDias(i));
    const porFecha = new Map((diarios ?? []).map((d) => [d.fecha, d.agua_ml]));
    const suma = ultimos.reduce((a, f) => a + (porFecha.get(f) ?? 0), 0);
    return suma / 7;
  }, [diarios]);

  if (diarios === null) return <Cargando />;

  return (
    <div className="space-y-6 pt-6">
      <h1 className="titulo text-3xl">Progreso</h1>

      <Seccion
        titulo="Peso corporal"
        accion={
          <button
            type="button"
            className="text-xs text-acento"
            onClick={() => setPidiendoPeso(true)}
          >
            Cargar
          </button>
        }
      >
        <div className="tarjeta p-4">
          <GraficoLinea puntos={pesos} unidad="kg" />
        </div>
      </Seccion>

      <Seccion titulo="Progresión de carga">
        <div className="tarjeta space-y-3 p-4">
          <select
            className="campo"
            value={elegido}
            onChange={(e) => setElegido(e.target.value)}
          >
            {masFrecuentes.length === 0 && <option value="">Sin ejercicios registrados</option>}
            {masFrecuentes.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre}
              </option>
            ))}
          </select>
          <GraficoLinea
            puntos={progresion.map((p) => ({
              etiqueta: fechaCorta(p.fecha),
              valor: p.peso_max,
            }))}
            unidad="kg"
          />
          {progresion.length > 1 && (
            <p className="text-center text-xs text-tenue">
              De {fkg(progresion[0]!.peso_max)} kg a{' '}
              {fkg(progresion[progresion.length - 1]!.peso_max)} kg en {progresion.length}{' '}
              entrenamientos.
            </p>
          )}
        </div>
      </Seccion>

      <Seccion titulo="Volumen semanal">
        <div className="tarjeta p-4">
          <GraficoBarras puntos={volumenSemanal} unidad="kg" />
        </div>
      </Seccion>

      <div className="grid grid-cols-2 gap-3">
        <div className="tarjeta p-4 text-center">
          <p className="text-xs text-tenue">Racha de creatina</p>
          <p className={`cifra mt-1 text-3xl ${rachaCreatina > 0 ? 'text-exito' : ''}`}>
            {rachaCreatina}
          </p>
          <p className="text-xs text-tenue">{rachaCreatina === 1 ? 'día' : 'días'} seguidos</p>
        </div>
        <div className="tarjeta p-4 text-center">
          <p className="text-xs text-tenue">Agua promedio</p>
          <p className="cifra mt-1 text-3xl">{litros(aguaPromedio)}</p>
          <p className="text-xs text-tenue">L por día, últimos 7</p>
        </div>
      </div>

      <div className="tarjeta p-4 text-center">
        <p className="text-xs text-tenue">Entrenamientos registrados</p>
        <p className="cifra mt-1 text-3xl">{num(sesiones.length)}</p>
        <p className="text-xs text-tenue">en los últimos 120 días</p>
      </div>

      <PesoHoja
        abierta={pidiendoPeso}
        inicial={
          registro?.peso_corporal_kg !== null && registro?.peso_corporal_kg !== undefined
            ? Number(registro.peso_corporal_kg)
            : (pesos[pesos.length - 1]?.valor ?? null)
        }
        onCerrar={() => setPidiendoPeso(false)}
        onGuardar={(v) => {
          anotarPeso(v);
          setPidiendoPeso(false);
          void traerRegistrosDiarios(haceDias(180)).then(setDiarios).catch(() => {});
        }}
      />
    </div>
  );
}
