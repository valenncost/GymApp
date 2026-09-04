import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './auth';
import { guardarRegistroDiario, registroVacio, traerRegistroDiario } from '@/lib/datos';
import { horaAhora, hoy } from '@/lib/fechas';
import type { RegistroDiario } from '@/lib/tipos';

export const VASO_ML = 250;

/**
 * Registro del dia (agua, creatina, scoops, peso). Se puede tocar desde
 * Inicio y desde Comidas: siempre escribe local primero.
 */
export function useDia(fecha = hoy()) {
  const { usuario, perfil } = useAuth();
  const [registro, setRegistro] = useState<RegistroDiario | null>(null);

  useEffect(() => {
    if (!usuario) return;
    let vivo = true;
    void traerRegistroDiario(usuario.id, fecha).then((r) => {
      if (vivo) setRegistro(r);
    });
    return () => {
      vivo = false;
    };
  }, [usuario, fecha]);

  const cambiar = useCallback(
    (cambios: Partial<RegistroDiario>) => {
      if (!usuario) return;
      const base = registro ?? registroVacio(usuario.id, fecha);
      const nuevo = { ...base, ...cambios };
      setRegistro(nuevo);
      void guardarRegistroDiario(nuevo);
    },
    [registro, usuario, fecha],
  );

  const sumarVaso = useCallback(
    (vasos = 1) => {
      const actual = registro?.agua_ml ?? 0;
      cambiar({ agua_ml: Math.max(0, actual + vasos * VASO_ML) });
    },
    [registro, cambiar],
  );

  const alternarCreatina = useCallback(() => {
    const meta = perfil?.meta_creatina_g ?? 5;
    const tomada = Number(registro?.creatina_g ?? 0) >= meta;
    cambiar({
      creatina_g: tomada ? 0 : meta,
      creatina_hora: tomada ? null : horaAhora(),
    });
  }, [registro, perfil, cambiar]);

  const sumarScoop = useCallback(
    (n = 1) => cambiar({ proteina_scoops: Math.max(0, (registro?.proteina_scoops ?? 0) + n) }),
    [registro, cambiar],
  );

  const anotarPeso = useCallback(
    (kg: number | null) => cambiar({ peso_corporal_kg: kg }),
    [cambiar],
  );

  return { registro, cambiar, sumarVaso, alternarCreatina, sumarScoop, anotarPeso };
}
