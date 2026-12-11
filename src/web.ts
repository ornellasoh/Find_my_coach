import { Capacitor } from '@capacitor/core';

/**
 * Version web (navigateur) : ouvre la fiche d'un coach depuis son lien.
 * - app.findmycoach.io/coach/<identifiant court ou id>
 * - …/?coach=<identifiant court ou id> (lien depuis le site findmycoach.io)
 * La fiche s'ouvre une fois la personne connectée (même mécanisme que l'app : fmc_pending_coach).
 */
export function initWeb() {
  if (Capacitor.isNativePlatform()) return;
  const params = new URLSearchParams(window.location.search);
  const fromPath = window.location.pathname.match(/^\/coach\/([^/?#]+)/)?.[1];
  const ref = params.get('coach') || fromPath;
  if (!ref) return;
  try { localStorage.setItem('fmc_pending_coach', decodeURIComponent(ref)); } catch { /* ignore */ }
  params.delete('coach');
  const rest = params.toString();
  window.history.replaceState({}, '', `/${rest ? `?${rest}` : ''}`);
}
