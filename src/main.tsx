import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initNative} from './native';
import {initWeb} from './web';

// Avant le rendu : le lien d'un coach (web) est mémorisé avant que l'app ne lise l'adresse
initWeb();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

initNative();
