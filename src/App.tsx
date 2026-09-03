import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './estado/auth';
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
