import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/estado/auth';
import { useDia, VASO_ML } from '@/estado/dia';
import {
  agregarComida,
  borrarComida,
  crearAlimento,
  sumarMacros,
  traerAlimentos,
  traerComidas,
  type ComidaDelDia,
} from '@/lib/datos';
import { hoy } from '@/lib/fechas';
import { litros, normalizar, num } from '@/lib/formato';
import { MOMENTOS, type Alimento, type Momento } from '@/lib/tipos';
import { Barra } from '@/componentes/Barra';
import { Hoja } from '@/componentes/Hoja';
import { Cargando, Seccion } from '@/componentes/varios';
import {
  IconoBasura,
  IconoBuscar,
  IconoMas,
  IconoMenos,
  IconoTilde,
  IconoVaso,
} from '@/componentes/Iconos';

export function Comidas() {
  const { usuario, perfil } = useAuth();
  const fecha = hoy();
  const { registro, sumarVaso, alternarCreatina, sumarScoop } = useDia(fecha);

  const [alimentos, setAlimentos] = useState<Alimento[]>([]);
  const [comidas, setComidas] = useState<ComidaDelDia[] | null>(null);
  const [buscandoEn, setBuscandoEn] = useState<Momento | null>(null);

  useEffect(() => {
    void traerAlimentos().then(setAlimentos).catch(() => setAlimentos([]));
    void traerComidas(fecha).then(setComidas).catch(() => setComidas([]));
  }, [fecha]);

  const total = useMemo(() => sumarMacros(comidas ?? []), [comidas]);
  const metaKcal = perfil?.meta_kcal ?? 2800;
  const metaProte = perfil?.meta_proteina_g ?? 140;
  const metaAgua = perfil?.meta_agua_ml ?? 3250;
  const metaCrea = perfil?.meta_creatina_g ?? 5;

  async function sumar(alimento: Alimento, cantidad: number, momento: Momento) {
    if (!usuario) return;
    const item = await agregarComida(usuario.id, fecha, momento, alimento, cantidad);
    setComidas([...(comidas ?? []), item]);
    setBuscandoEn(null);
  }

  async function sacar(id: string) {
    await borrarComida(fecha, id);
    setComidas((comidas ?? []).filter((c) => c.id !== id));
  }

  async function nuevoAlimento(datos: Omit<Alimento, 'id' | 'user_id'>) {
    if (!usuario) return null;
    const a = await crearAlimento(usuario.id, datos);
    setAlimentos([...alimentos, a].sort((x, y) => x.nombre.localeCompare(y.nombre)));
    return a;
  }

  const creatinaLista = Number(registro?.creatina_g ?? 0) >= metaCrea;

  return (
    <div className="space-y-6 pt-6">
      <h1 className="titulo text-3xl">Comidas</h1>

      {/* Total del dia -------------------------------------------- */}
      <div className="tarjeta space-y-4 p-5">
        <div className="flex items-baseline justify-between">
          <span className="titulo text-sm text-tenue">Total del día</span>
          <span className="cifra text-2xl">
            {num(Math.round(total.kcal))}
            <span className="ml-1 text-sm text-tenue">/ {num(metaKcal)} kcal</span>
          </span>
        </div>
        <Barra
          etiqueta="Calorías"
          actual={num(Math.round(total.kcal))}
          meta={num(metaKcal)}
          unidad="kcal"
          valor={total.kcal}
          objetivo={metaKcal}
        />
        <Barra
          etiqueta="Proteína"
          actual={num(Math.round(total.proteina_g))}
          meta={num(metaProte)}
          unidad="g"
          valor={total.proteina_g}
          objetivo={metaProte}
        />
        <div className="flex justify-between text-xs text-tenue">
          <span className="num">Carbos {num(Math.round(total.carbos_g))} g</span>
          <span className="num">Grasa {num(Math.round(total.grasa_g))} g</span>
        </div>
      </div>

      {/* Momentos -------------------------------------------------- */}
      {comidas === null ? (
        <Cargando />
      ) : (
        MOMENTOS.map(({ valor, etiqueta }) => {
          const delMomento = comidas.filter((c) => c.momento === valor);
          const macros = sumarMacros(delMomento);
          return (
            <Seccion
              key={valor}
              titulo={etiqueta}
              accion={
                <span className="cifra text-xs text-tenue">
                  {macros.kcal > 0 ? `${num(Math.round(macros.kcal))} kcal` : ''}
                </span>
              }
            >
              <div className="overflow-hidden rounded-tarjeta border border-borde">
                {delMomento.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center gap-3 border-b border-borde bg-tarjeta px-4 py-3 last:border-b-0"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{c.alimento.nombre}</span>
                      <span className="block text-xs text-tenue num">
                        {num(Number(c.cantidad), Number.isInteger(Number(c.cantidad)) ? 0 : 1)} ×{' '}
                        {c.alimento.porcion_desc} ·{' '}
                        {num(Math.round(c.alimento.kcal * Number(c.cantidad)))} kcal ·{' '}
                        {num(Number(c.alimento.proteina_g) * Number(c.cantidad), 1)} g prot
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Sacar ${c.alimento.nombre}`}
                      className="p-1 text-tenue"
                      onClick={() => void sacar(c.id)}
                    >
                      <IconoBasura className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="flex w-full items-center gap-2 bg-tarjeta px-4 py-3 text-sm text-tenue"
                  onClick={() => setBuscandoEn(valor)}
                >
                  <IconoBuscar className="h-4 w-4" /> Agregar algo
                </button>
              </div>
            </Seccion>
          );
        })
      )}

      {/* Contadores del dia ---------------------------------------- */}
      <Seccion titulo="Del día">
        <div className="tarjeta space-y-5 p-5">
          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-tenue">Agua</span>
              <span className="cifra text-base">
                {litros(registro?.agua_ml ?? 0)}
                <span className="text-tenue"> / {litros(metaAgua)} L</span>
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {Array.from({ length: Math.ceil(metaAgua / VASO_ML) }).map((_, i) => {
                const lleno = (registro?.agua_ml ?? 0) >= (i + 1) * VASO_ML;
                return (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Vaso ${i + 1}`}
                    onClick={() => sumarVaso(lleno ? -1 : 1)}
                    className={`rounded-tarjeta border p-2 ${
                      lleno ? 'border-acento text-acento' : 'border-borde text-tenue'
                    }`}
                  >
                    <IconoVaso />
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-tenue">Cada vaso son {VASO_ML} ml.</p>
          </div>

          <button
            type="button"
            onClick={alternarCreatina}
            className={`flex w-full items-center justify-between rounded-tarjeta border px-4 py-3 ${
              creatinaLista ? 'border-exito/50 bg-exito/10' : 'border-borde'
            }`}
          >
            <span className="text-left">
              <span className={`block text-sm ${creatinaLista ? 'text-exito' : 'text-texto'}`}>
                Creatina {num(metaCrea)} g
              </span>
              <span className="block text-xs text-tenue">
                {creatinaLista
                  ? registro?.creatina_hora
                    ? `Tomada a las ${registro.creatina_hora.slice(0, 5)}`
                    : 'Tomada'
                  : 'Sin tomar'}
              </span>
            </span>
            {creatinaLista && <IconoTilde className="text-exito" />}
          </button>

          <div className="flex items-center justify-between">
            <span className="text-sm text-tenue">Scoops de proteína</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Uno menos"
                className="rounded-tarjeta border border-borde p-2 text-tenue"
                onClick={() => sumarScoop(-1)}
              >
                <IconoMenos />
              </button>
              <span className="cifra w-6 text-center text-xl">
                {registro?.proteina_scoops ?? 0}
              </span>
              <button
                type="button"
                aria-label="Uno más"
                className="rounded-tarjeta border border-borde p-2 text-tenue"
                onClick={() => sumarScoop(1)}
              >
                <IconoMas />
              </button>
            </div>
          </div>
        </div>
      </Seccion>

      <BuscadorAlimentos
        abierta={buscandoEn !== null}
        momento={buscandoEn}
        alimentos={alimentos}
        onCerrar={() => setBuscandoEn(null)}
        onAgregar={sumar}
        onCrear={nuevoAlimento}
      />
    </div>
  );
}

// ------------------------------------------------------- buscador + alta

function BuscadorAlimentos({
  abierta,
  momento,
  alimentos,
  onCerrar,
  onAgregar,
  onCrear,
}: {
  abierta: boolean;
  momento: Momento | null;
  alimentos: Alimento[];
  onCerrar(): void;
  onAgregar(a: Alimento, cantidad: number, m: Momento): Promise<void>;
  onCrear(datos: Omit<Alimento, 'id' | 'user_id'>): Promise<Alimento | null>;
}) {
  const [texto, setTexto] = useState('');
  const [elegido, setElegido] = useState<Alimento | null>(null);
  const [cantidad, setCantidad] = useState('1');
  const [creando, setCreando] = useState(false);

  useEffect(() => {
    if (!abierta) {
      setTexto('');
      setElegido(null);
      setCantidad('1');
      setCreando(false);
    }
  }, [abierta]);

  const resultados = useMemo(() => {
    const q = normalizar(texto.trim());
    const lista = q ? alimentos.filter((a) => normalizar(a.nombre).includes(q)) : alimentos;
    return lista.slice(0, 60);
  }, [alimentos, texto]);

  const etiqueta = MOMENTOS.find((m) => m.valor === momento)?.etiqueta ?? 'Comida';
  const n = Number(cantidad.replace(',', '.'));
  const cantidadValida = Number.isFinite(n) && n > 0;

  return (
    <Hoja abierta={abierta} titulo={etiqueta} onCerrar={onCerrar}>
      {creando ? (
        <AltaDeAlimento
          nombreInicial={texto}
          onCancelar={() => setCreando(false)}
          onGuardar={async (datos) => {
            const a = await onCrear(datos);
            setCreando(false);
            if (a) setElegido(a);
          }}
        />
      ) : elegido ? (
        <div className="space-y-4">
          <div>
            <p className="titulo text-lg">{elegido.nombre}</p>
            <p className="text-xs text-tenue num">
              {elegido.porcion_desc} · {elegido.kcal} kcal · {num(Number(elegido.proteina_g), 1)} g
              prot · {num(Number(elegido.carbos_g), 1)} g carb ·{' '}
              {num(Number(elegido.grasa_g), 1)} g grasa
            </p>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs text-tenue">
              ¿Cuántas porciones? ({elegido.porcion_desc})
            </span>
            <input
              className="campo cifra text-center text-2xl"
              type="number"
              inputMode="decimal"
              step="0.25"
              min="0.25"
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
              autoFocus
            />
          </label>

          <div className="flex gap-2">
            {[0.5, 1, 1.5, 2, 3].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setCantidad(String(v))}
                className={`flex-1 rounded-tarjeta border py-2 text-sm ${
                  n === v ? 'border-acento text-acento' : 'border-borde text-tenue'
                }`}
              >
                {num(v, Number.isInteger(v) ? 0 : 1)}
              </button>
            ))}
          </div>

          <p className="cifra text-center text-xl">
            {cantidadValida ? num(Math.round(elegido.kcal * n)) : '—'}{' '}
            <span className="text-sm text-tenue">kcal</span>
          </p>

          <div className="flex gap-3">
            <button type="button" className="boton-borde flex-1" onClick={() => setElegido(null)}>
              Volver
            </button>
            <button
              type="button"
              className="boton-acento flex-1"
              disabled={!cantidadValida || !momento}
              onClick={() => momento && void onAgregar(elegido, n, momento)}
            >
              Sumar
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <IconoBuscar className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-tenue" />
            <input
              className="campo pl-10"
              placeholder="Buscar alimento"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              autoFocus
            />
          </div>

          <ul className="divide-y divide-borde">
            {resultados.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => setElegido(a)}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm">{a.nombre}</span>
                    <span className="block text-xs text-tenue num">
                      {a.porcion_desc} · {a.kcal} kcal · {num(Number(a.proteina_g), 1)} g prot
                      {a.user_id ? ' · propio' : ''}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <button type="button" className="boton-borde w-full" onClick={() => setCreando(true)}>
            <IconoMas /> Crear un alimento
          </button>
        </div>
      )}
    </Hoja>
  );
}

function AltaDeAlimento({
  nombreInicial,
  onCancelar,
  onGuardar,
}: {
  nombreInicial: string;
  onCancelar(): void;
  onGuardar(datos: Omit<Alimento, 'id' | 'user_id'>): Promise<void>;
}) {
  const [nombre, setNombre] = useState(nombreInicial);
  const [porcion, setPorcion] = useState('1 porción');
  const [kcal, setKcal] = useState('');
  const [prot, setProt] = useState('');
  const [carb, setCarb] = useState('');
  const [grasa, setGrasa] = useState('');

  const n = (v: string) => Number(v.replace(',', '.')) || 0;
  const valido = nombre.trim().length > 1 && porcion.trim().length > 0 && n(kcal) > 0;

  return (
    <div className="space-y-3">
      <input
        className="campo"
        placeholder="Nombre"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
      />
      <input
        className="campo"
        placeholder="Porción (1 taza, 100 g, 1 unidad…)"
        value={porcion}
        onChange={(e) => setPorcion(e.target.value)}
      />
      <div className="grid grid-cols-2 gap-3">
        <Campito etiqueta="Calorías" valor={kcal} onCambiar={setKcal} />
        <Campito etiqueta="Proteína (g)" valor={prot} onCambiar={setProt} />
        <Campito etiqueta="Carbos (g)" valor={carb} onCambiar={setCarb} />
        <Campito etiqueta="Grasa (g)" valor={grasa} onCambiar={setGrasa} />
      </div>
      <p className="text-[11px] text-tenue">
        Los valores son por porción. Queda guardado para siempre en tu lista.
      </p>
      <div className="flex gap-3">
        <button type="button" className="boton-borde flex-1" onClick={onCancelar}>
          Cancelar
        </button>
        <button
          type="button"
          className="boton-acento flex-1"
          disabled={!valido}
          onClick={() =>
            void onGuardar({
              nombre: nombre.trim(),
              porcion_desc: porcion.trim(),
              kcal: Math.round(n(kcal)),
              proteina_g: n(prot),
              carbos_g: n(carb),
              grasa_g: n(grasa),
            })
          }
        >
          Guardar
        </button>
      </div>
    </div>
  );
}

function Campito({
  etiqueta,
  valor,
  onCambiar,
}: {
  etiqueta: string;
  valor: string;
  onCambiar(v: string): void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-tenue">{etiqueta}</span>
      <input
        className="campo cifra text-center"
        type="number"
        inputMode="decimal"
        step="0.1"
        min="0"
        value={valor}
        onChange={(e) => onCambiar(e.target.value)}
      />
    </label>
  );
}
