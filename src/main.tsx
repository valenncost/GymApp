import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { ProveedorAuth } from './estado/auth';
import { restaurarSesion } from './lib/sesionActiva';
import './index.css';

// La sesion de entrenamiento que haya quedado abierta se recupera de
// IndexedDB en paralelo: montar no espera a nada, asi que aunque el
// navegador no tenga guardado local la app arranca igual.
void restaurarSesion();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ProveedorAuth>
        <App />
      </ProveedorAuth>
    </BrowserRouter>
  </StrictMode>,
);
