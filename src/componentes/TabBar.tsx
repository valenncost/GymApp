import { NavLink } from 'react-router-dom';
import {
  IconoComida,
  IconoInicio,
  IconoPerfil,
  IconoPesa,
  IconoProgreso,
} from './Iconos';

const TABS = [
  { a: '/', etiqueta: 'Inicio', Icono: IconoInicio },
  { a: '/entreno', etiqueta: 'Entreno', Icono: IconoPesa },
  { a: '/comidas', etiqueta: 'Comidas', Icono: IconoComida },
  { a: '/progreso', etiqueta: 'Progreso', Icono: IconoProgreso },
  { a: '/perfil', etiqueta: 'Perfil', Icono: IconoPerfil },
];

export function TabBar() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-borde bg-fondo/95 backdrop-blur safe-abajo">
      <div className="mx-auto flex max-w-app">
        {TABS.map(({ a, etiqueta, Icono }) => (
          <NavLink
            key={a}
            to={a}
            end={a === '/'}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] transition-colors ${
                isActive ? 'text-acento' : 'text-tenue'
              }`
            }
          >
            <Icono className="h-6 w-6" />
            {etiqueta}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
