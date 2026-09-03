interface Props {
  /** 0 a 1. Se recorta solo. */
  progreso: number;
  tamano?: number;
  grosor?: number;
  color?: string;
  children?: React.ReactNode;
}

/** Anillo de progreso. El arco arranca arriba y va en sentido horario. */
export function Anillo({
  progreso,
  tamano = 176,
  grosor = 14,
  color = '#FF6B00',
  children,
}: Props) {
  const radio = (tamano - grosor) / 2;
  const vuelta = 2 * Math.PI * radio;
  const p = Math.min(1, Math.max(0, progreso));

  return (
    <div className="relative" style={{ width: tamano, height: tamano }}>
      <svg width={tamano} height={tamano} className="-rotate-90">
        <circle
          cx={tamano / 2}
          cy={tamano / 2}
          r={radio}
          fill="none"
          stroke="#262626"
          strokeWidth={grosor}
        />
        <circle
          cx={tamano / 2}
          cy={tamano / 2}
          r={radio}
          fill="none"
          stroke={color}
          strokeWidth={grosor}
          strokeLinecap="round"
          strokeDasharray={vuelta}
          strokeDashoffset={vuelta * (1 - p)}
          className="transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {children}
      </div>
    </div>
  );
}
