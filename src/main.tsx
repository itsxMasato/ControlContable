import { createRoot } from 'react-dom/client';
import './index.css';
import MissingConfig from './components/ui/MissingConfig';
import { toast } from './utils/toast';

// Al publicarse una versión nueva se borran los archivos de la anterior. Si la app quedó abierta con la
// vieja, lo que se carga recién al usarlo (PDF, Excel) ya no existe: se recarga para pasar a la nueva.
// Como máximo una vez por minuto, para no entrar en un ciclo si el problema es otro.
const RELOAD_KEY = 'recarga-por-version';
window.addEventListener('vite:preloadError', () => {
  if (Date.now() - Number(sessionStorage.getItem(RELOAD_KEY) ?? 0) < 60_000) return;
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  toast('Hay una versión nueva de la app', 'info', 'Se va a recargar sola. Después volvé a intentarlo.');
  window.setTimeout(() => window.location.reload(), 2500);
});

// Pide al navegador que no borre el almacenamiento local (IndexedDB con la caché de Firestore y los
// cambios pendientes de subir) aunque el teléfono se quede sin espacio. En Android, una PWA instalada
// suele obtener este permiso automáticamente.
if (navigator.storage?.persist) {
  navigator.storage
    .persisted()
    .then((already) => {
      if (!already) void navigator.storage.persist();
    })
    .catch(() => {});
}

const REQUIRED_ENV = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
] as const;
const missing = REQUIRED_ENV.filter((k) => !import.meta.env[k]);

const root = createRoot(document.getElementById('root')!);

// Sin las claves de Firebase, getAuth() lanza "auth/invalid-api-key" y la app queda en blanco.
// En ese caso se muestra una pantalla que explica cómo configurarlas; si están, se carga la app.
if (missing.length > 0) {
  root.render(<MissingConfig missing={[...missing]} />);
} else {
  void import('./bootstrap').then(({ mountApp }) => mountApp(root));
}
