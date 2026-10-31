import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { supabase, authErrorFr, markPasswordRecovery } from './supabase';
import { openInApp } from './inAppBrowser';

/**
 * Connexion avec Google ou Apple (Supabase Auth).
 * - Web : redirection classique, la session est récupérée au retour (detectSessionInUrl).
 * - iPhone / iPad : fenêtre de connexion du système (WebAuth, AppDelegate.swift) qui récupère
 *   elle-même le lien io.findmycoach.app://auth-callback, puis création de la session.
 * - Android : ouverture dans le navigateur intégré, retour dans l'app par ce même lien.
 */
export type OAuthProvider = 'google' | 'apple';

interface WebAuthPlugin {
  start(options: { url: string; callbackScheme: string }): Promise<{ url?: string; canceled?: boolean }>;
}
const WebAuth = registerPlugin<WebAuthPlugin>('WebAuth');

const NATIVE_SCHEME = 'io.findmycoach.app';
const NATIVE_REDIRECT = `${NATIVE_SCHEME}://auth-callback`;
const PENDING_ROLE_KEY = 'fmc_oauth_role';
const PROVIDER_NAME: Record<OAuthProvider, string> = { google: 'Google', apple: 'Apple' };

/** Connexion Google/Apple en cours dans le navigateur (null : aucune). */
let pendingProvider: OAuthProvider | null = null;

/** Erreurs de connexion Google/Apple à afficher à l'écran (navigateur fermé, connexion expirée…). */
type OAuthErrorListener = (message: string) => void;
const errorListeners = new Set<OAuthErrorListener>();

export function onOAuthError(listener: OAuthErrorListener): () => void {
  errorListeners.add(listener);
  return () => { errorListeners.delete(listener); };
}

function failPending(message: string) {
  pendingProvider = null;
  errorListeners.forEach((l) => l(message));
}

function oauthErrorFr(provider: OAuthProvider | null, code: string | null, description: string | null): string {
  const name = provider ? PROVIDER_NAME[provider] : 'Google ou Apple';
  const text = `${code || ''} ${description || ''}`.toLowerCase();
  if (text.includes('expired') || text.includes('bad_oauth_state')) return `La connexion avec ${name} a expiré. Réessayez.`;
  if (text.includes('access_denied') || text.includes('cancel')) return `Connexion avec ${name} annulée.`;
  return `La connexion avec ${name} n'a pas abouti. Réessayez.`;
}

export async function signInWithProvider(provider: OAuthProvider, role?: 'client' | 'coach'): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Connexion indisponible en mode démo.' };
  try {
    if (role) localStorage.setItem(PENDING_ROLE_KEY, JSON.stringify({ role, at: Date.now() }));
  } catch { /* ignore */ }

  const native = Capacitor.isNativePlatform();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: native ? NATIVE_REDIRECT : `${window.location.origin}${window.location.pathname}`,
      skipBrowserRedirect: native,
      ...(provider === 'google' ? { queryParams: { prompt: 'select_account' } } : {}),
    },
  });
  if (error) return { error: authErrorFr(error.message) };
  // Plein écran : en « popover » sans taille, l'iPad affiche une fenêtre vide (refus App Store, build 28)
  if (native && data?.url) {
    pendingProvider = provider;
    // Sans attendre : si iOS ne confirme jamais l'affichage, le bouton resterait sur « Ouverture… »
    // (repli sur Safari dans openInApp ; le retour dans l'app se fait par le même lien)
    void openSignIn(provider, data.url);
  }
  return {};
}

/**
 * iOS : le navigateur intégré peut ignorer sans prévenir la redirection finale vers l'app (refus App
 * Store du 29 oct., iPad sous iPadOS 27 : compte Apple créé mais l'app restait sur la connexion).
 * La fenêtre de connexion du système reçoit ce lien directement.
 */
async function openSignIn(provider: OAuthProvider, url: string) {
  if (Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('WebAuth')) {
    try {
      const res = await WebAuth.start({ url, callbackScheme: NATIVE_SCHEME });
      if (res.url) await handleAuthCallback(res.url);
      else failPending(`Connexion avec ${PROVIDER_NAME[provider]} annulée.`);
      return;
    } catch (err) {
      console.error('[oauth] fenêtre de connexion du système indisponible', err);
    }
  }
  await openInApp(url);
}

/** Lien de retour io.findmycoach.app://auth-callback : crée la session ou affiche l'erreur. */
async function handleAuthCallback(url: string) {
  const provider = pendingProvider;
  pendingProvider = null;
  Browser.close().catch(() => {});
  const parsed = new URL(url.replace('#', '?'));
  const p = parsed.searchParams;
  const code = p.get('code');
  const access_token = p.get('access_token');
  const refresh_token = p.get('refresh_token');
  const errorCode = p.get('error_code') || p.get('error');
  if (errorCode) {
    failPending(oauthErrorFr(provider, errorCode, p.get('error_description')));
    return;
  }
  if (p.get('type') === 'recovery') markPasswordRecovery();
  let error: { message: string } | null = null;
  if (access_token && refresh_token) {
    ({ error } = await supabase!.auth.setSession({ access_token, refresh_token }));
  } else if (code) {
    ({ error } = await supabase!.auth.exchangeCodeForSession(code));
  }
  if (error && provider) failPending(oauthErrorFr(provider, null, error.message));
}

/** Rôle choisi avant la connexion Google/Apple (« Je suis coach »), valable 30 minutes. */
export function takePendingRole(): 'client' | 'coach' | null {
  try {
    const raw = localStorage.getItem(PENDING_ROLE_KEY);
    localStorage.removeItem(PENDING_ROLE_KEY);
    if (!raw) return null;
    const { role, at } = JSON.parse(raw);
    return Date.now() - at < 30 * 60 * 1000 ? role : null;
  } catch {
    return null;
  }
}

/** Sur mobile : récupère la session quand le navigateur revient dans l'app. */
export function initOAuthListener() {
  if (!Capacitor.isNativePlatform() || !supabase) return;
  App.addListener('appUrlOpen', ({ url }) => {
    if (url.startsWith(NATIVE_REDIRECT)) void handleAuthCallback(url);
  });

  // Navigateur fermé sans retour dans l'app (« OK », retour arrière, ou connexion expirée renvoyée
  // vers le site) : on prévient au lieu de laisser l'écran sans réponse.
  // Petit délai : sur Android, la fermeture peut arriver juste avant le lien de retour.
  Browser.addListener('browserFinished', () => {
    const provider = pendingProvider;
    if (!provider) return;
    setTimeout(() => {
      if (pendingProvider === provider) failPending(oauthErrorFr(provider, null, null));
    }, 1000);
  });
}
