import { useEffect, type ReactNode } from 'react';
import { IconoCruz } from './Iconos';

interface Props {
  abierta: boolean;
  titulo: string;
  onCerrar(): void;
  children: ReactNode;
}

/** Panel que sube desde abajo. Se usa para todo lo que es "cargar algo". */
export function Hoja({ abierta, titulo, onCerrar, children }: Props) {
  useEffect(() => {
    if (!abierta) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar();
    };
    document.addEventListener('keydown', alTeclear);
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', alTeclear);
      document.body.style.overflow = overflowPrevio;
    };
  }, [abierta, onCerrar]);

  if (!abierta) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button
        type="button"
        aria-label="Cerrar"
        onClick={onCerrar}
        className="absolute inset-0 bg-black/70"
      />
      <div className="relative flex max-h-[88vh] w-full max-w-app flex-col rounded-t-[20px] border border-borde bg-tarjeta">
        <div className="flex items-center justify-between border-b border-borde px-5 py-4">
          <h2 className="titulo text-base">{titulo}</h2>
          <button type="button" onClick={onCerrar} className="p-1 text-tenue">
            <IconoCruz />
          </button>
        </div>
        <div className="safe-abajo overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
