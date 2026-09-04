// Iconos como SVG inline: no traen dependencias y heredan currentColor.
// Ojo: `className` PISA el valor por defecto, tamaño incluido. Si le pasás
// solo un color, el svg sale del tamaño que quiera. Pasá siempre las dos
// cosas: className="h-5 w-5 text-exito".
type Props = { className?: string };

const base = 'h-6 w-6';

export const IconoInicio = ({ className = base }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <path d="M3 10.5 12 3l9 7.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M5.5 9.5V20h13V9.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconoPesa = ({ className = base }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10" strokeLinecap="round" />
  </svg>
);

export const IconoComida = ({ className = base }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <path d="M6 3v8a2 2 0 0 0 4 0V3M8 11v10" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M16 3c-1.5 1.5-2 3-2 5s.5 3 2 3v10" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconoProgreso = ({ className = base }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <path d="M4 19V5M4 19h16" strokeLinecap="round" />
    <path d="m7 15 3.5-4 3 2.5L20 7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconoPerfil = ({ className = base }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5" strokeLinecap="round" />
  </svg>
);

export const IconoTilde = ({ className = 'h-5 w-5' }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className={className}>
    <path d="m5 12.5 4.5 4.5L19 7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconoMas = ({ className = 'h-5 w-5' }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className={className}>
    <path d="M12 5v14M5 12h14" strokeLinecap="round" />
  </svg>
);

export const IconoMenos = ({ className = 'h-5 w-5' }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className={className}>
    <path d="M5 12h14" strokeLinecap="round" />
  </svg>
);

export const IconoFlechaIzq = ({ className = 'h-5 w-5' }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <path d="M15 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconoFlechaDer = ({ className = 'h-5 w-5' }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconoCruz = ({ className = 'h-5 w-5' }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
  </svg>
);

export const IconoBuscar = ({ className = 'h-5 w-5' }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <circle cx="11" cy="11" r="6" />
    <path d="m16 16 4 4" strokeLinecap="round" />
  </svg>
);

export const IconoVaso = ({ className = 'h-5 w-5' }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <path d="M6 4h12l-1.2 15a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 4Z" strokeLinejoin="round" />
  </svg>
);

export const IconoReloj = ({ className = 'h-5 w-5' }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 7.5V12l3 2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconoTrofeo = ({ className = 'h-5 w-5' }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" strokeLinejoin="round" />
    <path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v3M9 20h6" strokeLinecap="round" />
  </svg>
);

export const IconoNube = ({ className = 'h-4 w-4' }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <path
      d="M7 18h10a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 7.6 9.6 3.7 3.7 0 0 0 7 18Z"
      strokeLinejoin="round"
    />
  </svg>
);

export const IconoBasura = ({ className = 'h-5 w-5' }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconoArriba = ({ className = 'h-4 w-4' }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className={className}>
    <path d="m6 14 6-6 6 6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconoAbajo = ({ className = 'h-4 w-4' }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className={className}>
    <path d="m6 10 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconoCambiar = ({ className = 'h-5 w-5' }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <path d="M4 8h13l-3-3M20 16H7l3 3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconoInfo = ({ className = 'h-5 w-5' }: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5M12 8h.01" strokeLinecap="round" />
  </svg>
);
