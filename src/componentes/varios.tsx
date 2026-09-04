import type { ReactNode } from 'react';

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-tenue">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-borde border-t-acento" />
      {texto}
    </div>
  );
}

export function Vacio({ titulo, detalle }: { titulo: string; detalle?: string }) {
  return (
    <div className="tarjeta px-5 py-8 text-center">
      <p className="titulo text-base text-texto">{titulo}</p>
      {detalle && <p className="mt-2 text-sm text-tenue">{detalle}</p>}
    </div>
  );
}

export function Aviso({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-tarjeta border border-error/40 bg-error/10 px-4 py-3 text-sm text-error">
      {children}
    </p>
  );
}

export function Seccion({ titulo, accion, children }: {
  titulo: string;
  accion?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="titulo text-sm text-tenue">{titulo}</h2>
        {accion}
      </div>
      {children}
    </section>
  );
}
