import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/estado/auth';
import {
  actualizarCacheRutinas,
  crearRutina,
  traerRutinas,
  type RutinaCompleta,
} from '@/lib/datos';
import { iniciarSesion, useSesionActiva } from '@/lib/sesionActiva';
import { Cargando, Seccion, Vacio } from '@/componentes/varios';
import { IconoFlechaDer, IconoMas } from '@/componentes/Iconos';

export function Entreno() {
  const { usuario } = useAuth();
  const navegar = useNavigate();
  const sesion = useSesionActiva();
  const [rutinas, setRutinas] = useState<RutinaCompleta[] | null>(null);
  const [creando, setCreando] = useState(false);

  useEffect(() => {
    void traerRutinas()
      .then(setRutinas)
      .catch(() => setRutinas([]));
  }, []);

  async function nuevaRutina() {
    if (!usuario || !rutinas) return;
    setCreando(true);
    try {
      const letra = String.fromCharCode(65 + rutinas.length); // A, B, C…
      const rutina = await crearRutina(usuario.id, `Día ${letra}`, rutinas.length);
      const lista = [...rutinas, { ...rutina, ejercicios: [] }];
      setRutinas(lista);
      await actualizarCacheRutinas(lista);
      navegar(`/entreno/${rutina.id}`);
    } finally {
      setCreando(false);
    }
  }

  async function arrancar(rutina: RutinaCompleta) {
    if (!usuario) return;
    await iniciarSesion(usuario.id, rutina.id, rutina.ejercicios);
    navegar('/sesion');
  }

  async function arrancarLibre() {
    if (!usuario) return;
    await iniciarSesion(usuario.id, null, []);
    navegar('/sesion');
  }

  return (
    <div className="space-y-6 pt-6">
      <h1 className="titulo text-3xl">Entreno</h1>

      {sesion && (
        <button
          type="button"
          onClick={() => navegar('/sesion')}
          className="flex w-full items-center justify-between rounded-tarjeta bg-acento px-5 py-4 text-left text-fondo"
        >
          <span>
            <span className="titulo block text-base">Tenés un entrenamiento abierto</span>
            <span className="text-sm opacity-80">
              {sesion.series.length} series cargadas · seguí donde ibas
            </span>
          </span>
          <IconoFlechaDer />
        </button>
      )}

      {rutinas === null ? (
        <Cargando />
      ) : rutinas.length === 0 ? (
        <Vacio
          titulo="Todavía no armaste ninguna rutina"
          detalle="Creá una y cargale los ejercicios que hacés ese día."
        />
      ) : (
        <Seccion titulo="Tus rutinas">
          <ul className="space-y-3">
            {rutinas.map((r) => (
              <li key={r.id} className="tarjeta p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="titulo text-xl">{r.nombre}</h2>
                    <p className="mt-0.5 truncate text-xs text-tenue">
                      {r.ejercicios.length === 0
                        ? 'Sin ejercicios'
                        : r.ejercicios.map((e) => e.ejercicio.nombre).join(' · ')}
                    </p>
                  </div>
                  <Link
                    to={`/entreno/${r.id}`}
                    className="shrink-0 rounded-tarjeta border border-borde px-3 py-1.5 text-xs text-tenue"
                  >
                    Editar
                  </Link>
                </div>
                <button
                  type="button"
                  className="boton-acento mt-4 w-full"
                  disabled={r.ejercicios.length === 0}
                  onClick={() => void arrancar(r)}
                >
                  Iniciar rutina
                </button>
              </li>
            ))}
          </ul>
        </Seccion>
      )}

      <div className="space-y-3">
        <button
          type="button"
          className="boton-borde w-full"
          onClick={() => void nuevaRutina()}
          disabled={creando || rutinas === null}
        >
          <IconoMas /> Nueva rutina
        </button>
        <button type="button" className="boton-borde w-full" onClick={() => void arrancarLibre()}>
          Entrenamiento suelto
        </button>
      </div>
    </div>
  );
}
