import { useEffect, useState } from 'react';
import { alCambiarPendientes, sincronizar } from '@/lib/sync';
import { IconoNube } from './Iconos';

/**
 * Cintita de estado. Solo aparece cuando hay algo que decir: que estás
 * sin señal o que quedan series por subir. Si esta todo al dia, no
 * molesta.
 */
export function EstadoConexion() {
  const [enLinea, setEnLinea] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [pendientes, setPendientes] = useState(0);

  useEffect(() => {
    const arriba = () => {
      setEnLinea(true);
      void sincronizar();
    };
    const abajo = () => setEnLinea(false);
    window.addEventListener('online', arriba);
    window.addEventListener('offline', abajo);
    return () => {
      window.removeEventListener('online', arriba);
      window.removeEventListener('offline', abajo);
    };
  }, []);

  useEffect(() => alCambiarPendientes(setPendientes), []);

  if (enLinea && pendientes === 0) return null;

  const texto = !enLinea
    ? pendientes > 0
      ? `Sin señal · ${pendientes} sin subir`
      : 'Sin señal · se guarda en el teléfono'
    : `Subiendo ${pendientes}…`;

  return (
    <div className="sticky top-0 z-40 bg-fondo/95 backdrop-blur">
      <div className="mx-auto flex max-w-app items-center justify-center gap-2 px-4 py-1.5 text-xs text-tenue">
        <IconoNube className={`h-4 w-4 ${enLinea ? 'text-acento' : 'text-tenue'}`} />
        {texto}
      </div>
    </div>
  );
}
