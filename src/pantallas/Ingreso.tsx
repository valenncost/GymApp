import { useState, type FormEvent } from 'react';
import { useAuth } from '@/estado/auth';
import { Aviso } from '@/componentes/varios';

type Modo = 'entrar' | 'registro';

export function Ingreso() {
  const { entrar, registrarse, entrarConGoogle } = useAuth();
  const [modo, setModo] = useState<Modo>('entrar');
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setAviso(null);
    setEnviando(true);
    try {
      if (modo === 'entrar') {
        await entrar(email.trim(), clave);
      } else {
        await registrarse(email.trim(), clave, nombre.trim());
        setAviso('Listo. Si te pide confirmar el mail, revisá la casilla.');
      }
    } catch (e2) {
      setError(e2 instanceof Error ? e2.message : 'Algo salió mal.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="safe-arriba safe-abajo mx-auto flex min-h-full max-w-app flex-col justify-center px-5 py-10">
      <div className="mb-8 text-center">
        <img src="/icons/icono.svg" alt="" className="mx-auto h-16 w-16 rounded-tarjeta" />
        <h1 className="titulo mt-4 text-3xl">GymApp</h1>
        <p className="mt-1 text-sm text-tenue">Entrenamiento y comida, en un solo lugar.</p>
      </div>

      <form onSubmit={enviar} className="space-y-3">
        {modo === 'registro' && (
          <input
            className="campo"
            placeholder="Tu nombre"
            autoComplete="name"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            required
          />
        )}
        <input
          className="campo"
          type="email"
          inputMode="email"
          placeholder="Email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          className="campo"
          type="password"
          placeholder="Contraseña"
          autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
          minLength={6}
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          required
        />

        {error && <Aviso>{error}</Aviso>}
        {aviso && (
          <p className="rounded-tarjeta border border-exito/40 bg-exito/10 px-4 py-3 text-sm text-exito">
            {aviso}
          </p>
        )}

        <button type="submit" className="boton-acento w-full" disabled={enviando}>
          {enviando ? 'Un segundo…' : modo === 'entrar' ? 'Entrar' : 'Crear cuenta'}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-tenue">
        <span className="h-px flex-1 bg-borde" />o<span className="h-px flex-1 bg-borde" />
      </div>

      <button type="button" onClick={() => void entrarConGoogle()} className="boton-borde w-full">
        <svg viewBox="0 0 24 24" className="h-5 w-5">
          <path
            fill="#FFFFFF"
            d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.4Z"
          />
          <path
            fill="#A1A1A1"
            d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"
          />
          <path
            fill="#A1A1A1"
            d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14Z"
          />
          <path
            fill="#FFFFFF"
            d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.8-2.8A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.3 3-4.1 5.6-4.1Z"
          />
        </svg>
        Seguir con Google
      </button>

      <button
        type="button"
        className="mt-6 text-center text-sm text-tenue underline underline-offset-4"
        onClick={() => {
          setModo(modo === 'entrar' ? 'registro' : 'entrar');
          setError(null);
          setAviso(null);
        }}
      >
        {modo === 'entrar' ? '¿No tenés cuenta? Creá una' : 'Ya tengo cuenta'}
      </button>
    </div>
  );
}
