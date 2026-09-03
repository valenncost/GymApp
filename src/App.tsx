import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './estado/auth';
import { configurado } from './lib/supabase';
import { engancharSincronizacion } from './lib/sync';
import { TabBar } from './componentes/TabBar';
import { EstadoConexion } from './componentes/EstadoConexion';
import { Cargando } from './componentes/varios';
import { Ingreso } from './pantallas/Ingreso';
import { Inicio } from './pantallas/Inicio';
import { Entreno } from './pantallas/Entreno';
import { EditorRutina } from './pantallas/EditorRutina';
import { Sesion } from './pantallas/Sesion';
import { Comidas } from './pantallas/Comidas';
import { Progreso } from './pantallas/Progreso';
import { Perfil } from './pantallas/Perfil';

export function App() {
  const { usuario, cargando } = useAuth();
  const { pathname } = useLocation();

  useEffect(() => engancharSincronizacion(), []);

  // Cada cambio de pantalla arranca arriba.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  if (!configurado) return <FaltaConfigurar />;

  if (cargando) {
    return (
      <div className="flex min-h-full items-center justify-center">
        <Cargando texto="Abriendo…" />
      </div>
    );
  }

  if (!usuario) return <Ingreso />;

  // La sesion de entrenamiento va a pantalla completa, sin tabs:
  // mientras entrenás no hay a donde irse.
  const enSesion = pathname.startsWith('/sesion');

  return (
    // El area segura de arriba se maneja acá: con la barra de estado
    // translucida de iOS, el contenido arranca abajo de la hora.
    <div className="min-h-full safe-arriba">
      <EstadoConexion />
      <main className={`mx-auto max-w-app px-4 ${enSesion ? 'pb-6' : 'pb-24'}`}>
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/entreno" element={<Entreno />} />
          <Route path="/entreno/:rutinaId" element={<EditorRutina />} />
          <Route path="/sesion" element={<Sesion />} />
          <Route path="/comidas" element={<Comidas />} />
          <Route path="/progreso" element={<Progreso />} />
          <Route path="/perfil" element={<Perfil />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!enSesion && <TabBar />}
    </div>
  );
}

function FaltaConfigurar() {
  return (
    <div className="mx-auto flex min-h-full max-w-app flex-col justify-center gap-4 px-5 py-10">
      <h1 className="titulo text-2xl">Falta configurar Supabase</h1>
      <p className="text-sm text-tenue">
        La app no encuentra las claves del proyecto. Copiá <code>.env.example</code> a{' '}
        <code>.env</code>, completá <code>VITE_SUPABASE_URL</code> y{' '}
        <code>VITE_SUPABASE_ANON_KEY</code> con los datos de tu proyecto (Project Settings
        → API) y volvé a buildear.
      </p>
      <p className="text-sm text-tenue">
        Los pasos completos están en el README.
      </p>
    </div>
  );
}
