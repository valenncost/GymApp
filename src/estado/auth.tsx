import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { borrarCache, guardarCache, leerCache } from '@/lib/local';
import type { Perfil } from '@/lib/tipos';

interface Contexto {
  usuario: User | null;
  perfil: Perfil | null;
  cargando: boolean;
  entrar(email: string, clave: string): Promise<void>;
  registrarse(email: string, clave: string, nombre: string): Promise<void>;
  entrarConGoogle(): Promise<void>;
  salir(): Promise<void>;
  guardarPerfil(cambios: Partial<Perfil>): Promise<void>;
}

const Ctx = createContext<Contexto | null>(null);

const CLAVE_PERFIL = 'perfil';

export function ProveedorAuth({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let vivo = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!vivo) return;
      setSesion(data.session);
      setCargando(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_evento, s) => {
      setSesion(s);
      setCargando(false);
    });
    return () => {
      vivo = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const usuario = sesion?.user ?? null;

  // El perfil se lee de cache primero (para que ande sin red) y se
  // refresca contra el servidor apenas se puede.
  useEffect(() => {
    if (!usuario) {
      setPerfil(null);
      return;
    }
    let vivo = true;
    void (async () => {
      const guardado = await leerCache<Perfil>(CLAVE_PERFIL);
      if (vivo && guardado?.id === usuario.id) setPerfil(guardado);

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', usuario.id)
        .maybeSingle();

      if (!vivo) return;
      if (data) {
        setPerfil(data as Perfil);
        void guardarCache(CLAVE_PERFIL, data);
      } else if (!error) {
        // El trigger de alta no llego a correr (o el usuario es viejo):
        // creamos el perfil con los valores por defecto.
        const nuevo = {
          id: usuario.id,
          nombre:
            (usuario.user_metadata?.nombre as string | undefined) ??
            (usuario.user_metadata?.full_name as string | undefined) ??
            usuario.email?.split('@')[0] ??
            null,
        };
        const { data: creado } = await supabase
          .from('profiles')
          .upsert(nuevo)
          .select()
          .maybeSingle();
        if (vivo && creado) {
          setPerfil(creado as Perfil);
          void guardarCache(CLAVE_PERFIL, creado);
        }
      }
    })();
    return () => {
      vivo = false;
    };
  }, [usuario]);

  const entrar = useCallback(async (email: string, clave: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password: clave });
    if (error) throw new Error(traducirError(error.message));
  }, []);

  const registrarse = useCallback(async (email: string, clave: string, nombre: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password: clave,
      options: { data: { nombre } },
    });
    if (error) throw new Error(traducirError(error.message));
  }, []);

  const entrarConGoogle = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) throw new Error(traducirError(error.message));
  }, []);

  const salir = useCallback(async () => {
    await supabase.auth.signOut();
    await borrarCache(CLAVE_PERFIL);
    setPerfil(null);
  }, []);

  const guardarPerfil = useCallback(
    async (cambios: Partial<Perfil>) => {
      if (!perfil) return;
      const actualizado = { ...perfil, ...cambios };
      setPerfil(actualizado);
      void guardarCache(CLAVE_PERFIL, actualizado);
      const { error } = await supabase
        .from('profiles')
        .update(cambios)
        .eq('id', perfil.id);
      if (error) throw new Error(error.message);
    },
    [perfil],
  );

  const valor = useMemo<Contexto>(
    () => ({
      usuario,
      perfil,
      cargando,
      entrar,
      registrarse,
      entrarConGoogle,
      salir,
      guardarPerfil,
    }),
    [usuario, perfil, cargando, entrar, registrarse, entrarConGoogle, salir, guardarPerfil],
  );

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useAuth(): Contexto {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth tiene que estar adentro de <ProveedorAuth>');
  return ctx;
}

function traducirError(mensaje: string): string {
  const m = mensaje.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Email o contraseña incorrectos.';
  if (m.includes('email not confirmed')) return 'Todavía no confirmaste el mail.';
  if (m.includes('user already registered')) return 'Ese mail ya está registrado.';
  if (m.includes('password should be at least'))
    return 'La contraseña tiene que tener al menos 6 caracteres.';
  if (m.includes('unable to validate email')) return 'Ese mail no parece válido.';
  if (m.includes('failed to fetch')) return 'Sin conexión. Probá de nuevo.';
  return mensaje;
}
