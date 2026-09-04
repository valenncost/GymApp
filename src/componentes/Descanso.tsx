import { useEffect, useRef, useState } from 'react';
import { mmss } from '@/lib/fechas';
import { IconoCruz } from './Iconos';

interface Props {
  /** Momento (Date.now()) en el que termina el descanso, o null. */
  finaliza: number | null;
  onCambiar(nuevoFin: number | null): void;
}

/**
 * Timer de descanso. Cuenta contra un instante fijo, no restando de a un
 * segundo: si el telefono se bloquea o el navegador frena el timer, al
 * volver muestra lo que corresponde.
 */
export function Descanso({ finaliza, onCambiar }: Props) {
  const [ahora, setAhora] = useState(() => Date.now());
  const yaAviso = useRef(false);

  useEffect(() => {
    if (finaliza === null) return;
    yaAviso.current = false;
    const id = setInterval(() => setAhora(Date.now()), 250);
    return () => clearInterval(id);
  }, [finaliza]);

  const restante = finaliza === null ? 0 : (finaliza - ahora) / 1000;

  useEffect(() => {
    if (finaliza === null || yaAviso.current || restante > 0) return;
    yaAviso.current = true;
    avisar();
  }, [finaliza, restante]);

  if (finaliza === null) return null;

  const terminado = restante <= 0;

  return (
    <div
      className={`flex items-center gap-3 rounded-tarjeta border px-4 py-3 ${
        terminado ? 'border-exito/50 bg-exito/10' : 'border-borde bg-tarjeta'
      }`}
    >
      <span className={`cifra text-2xl ${terminado ? 'text-exito' : 'text-texto'}`}>
        {terminado ? '¡Dale!' : mmss(restante)}
      </span>
      <span className="text-sm text-tenue">{terminado ? 'Descanso listo' : 'Descanso'}</span>
      <div className="ml-auto flex items-center gap-2">
        {!terminado && (
          <>
            <button
              type="button"
              className="rounded-tarjeta border border-borde px-2.5 py-1.5 text-xs text-tenue"
              onClick={() => onCambiar(Math.max(Date.now(), finaliza - 15_000))}
            >
              −15s
            </button>
            <button
              type="button"
              className="rounded-tarjeta border border-borde px-2.5 py-1.5 text-xs text-tenue"
              onClick={() => onCambiar(finaliza + 15_000)}
            >
              +15s
            </button>
          </>
        )}
        <button
          type="button"
          aria-label="Cancelar descanso"
          className="p-1 text-tenue"
          onClick={() => onCambiar(null)}
        >
          <IconoCruz />
        </button>
      </div>
    </div>
  );
}

/** Vibra y hace un bip corto. Sin archivos de audio. */
function avisar() {
  try {
    navigator.vibrate?.([120, 80, 120]);
  } catch {
    /* el navegador puede no soportarlo */
  }
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const vol = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    vol.gain.setValueAtTime(0.0001, ctx.currentTime);
    vol.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
    vol.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
    osc.connect(vol).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
    osc.onended = () => void ctx.close();
  } catch {
    /* iOS puede bloquear el audio si no hubo interaccion; no pasa nada */
  }
}
