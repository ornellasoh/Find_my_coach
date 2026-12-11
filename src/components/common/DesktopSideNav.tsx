import React from 'react';
import { Capacitor } from '@capacitor/core';
import { Shield, ArrowLeftRight, Smartphone } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useNavTabs, SCREENS_WITHOUT_NAV, type Tab } from './BottomNav';
import { LogoIcon } from './Logo';

/**
 * Version web sur ordinateur (écran ≥ 1024 px) : l'app reste au centre, dans sa colonne habituelle,
 * avec la navigation à gauche et l'invitation à télécharger l'app à droite.
 * Les deux colonnes sont fixes et calées sur la colonne centrale (28rem) : les fenêtres
 * (messages, notifications…) restent alignées comme sur téléphone. Jamais affiché dans l'app native.
 */

const APP_STORE_URL = 'https://apps.apple.com/app/find-my-coach-fmc/id6821141725';
const isWeb = !Capacitor.isNativePlatform();

// Colonne centrale : 28rem de large → chaque côté commence à 14rem du milieu (+ 1.5rem d'écart)
const LEFT_COL = 'fixed top-0 bottom-0 right-[calc(50%+15.5rem)] w-60 z-30 hidden lg:flex flex-col';
const RIGHT_COL = 'fixed top-0 bottom-0 left-[calc(50%+15.5rem)] w-60 z-30 hidden lg:flex flex-col';

export const DesktopSideNav: React.FC = () => {
  const { currentUser, isAdmin, activeSpace, switchSpace } = useApp();
  const { tabs, isActive, currentScreen, navigateTo } = useNavTabs();
  if (!isWeb || !currentUser || currentScreen === 'onboarding' || currentScreen === 'auth') return null;

  const item = (t: Pick<Tab, 'id' | 'label' | 'icon' | 'badge' | 'alert'>, active: boolean, onClick: () => void) => {
    const Icon = t.icon;
    return (
      <li key={t.id}>
        <button
          id={`desk-${t.id}`}
          type="button"
          onClick={onClick}
          aria-current={active ? 'page' : undefined}
          className={`w-full min-h-11 px-4 rounded-2xl flex items-center gap-3 text-[15px] cursor-pointer transition-colors ${
            active
              ? 'bg-fmc-green/15 dark:bg-fmc-green/20 text-[#007A3D] dark:text-fmc-green font-bold'
              : 'text-slate-600 dark:text-slate-300 font-semibold hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
          }`}
        >
          <Icon className="w-5 h-5 shrink-0" strokeWidth={active ? 2.5 : 2} />
          <span className="flex-1 text-left truncate">{t.label}</span>
          {t.badge && t.badge > 0 ? (
            <span className={`min-w-5 h-5 px-1.5 rounded-full text-[11px] font-bold tabular-nums flex items-center justify-center ${t.alert ? 'bg-rose-500 text-white' : 'bg-fmc-green text-fmc-navy'}`}>
              {t.badge > 99 ? '99+' : t.badge}
            </span>
          ) : null}
        </button>
      </li>
    );
  };

  const otherSpace = activeSpace === 'coach' ? 'client' : 'coach';

  return (
    <aside aria-label="Navigation (ordinateur)" className={`${LEFT_COL} py-8`}>
      <button
        type="button"
        onClick={() => navigateTo(tabs[0].screen)}
        className="flex items-center gap-2.5 px-4 mb-8 cursor-pointer"
      >
        <LogoIcon size={34} />
        <span className="text-lg font-extrabold tracking-tight text-fmc-navy dark:text-white">Find My Coach</span>
      </button>

      <nav aria-label="Navigation principale">
        <ul className="flex flex-col gap-1">
          {tabs.map((t) => item(t, isActive(t) && !SCREENS_WITHOUT_NAV.includes(currentScreen), () => navigateTo(t.screen)))}
          {isAdmin &&
            item({ id: 'nav-admin', label: 'Administration', icon: Shield }, currentScreen === 'admin_dashboard', () => navigateTo('admin_dashboard'))}
        </ul>
      </nav>

      {currentUser.role === 'coach' && (
        <button
          type="button"
          onClick={() => switchSpace(otherSpace)}
          className="mt-6 mx-1 min-h-11 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 cursor-pointer"
        >
          <ArrowLeftRight className="w-4 h-4" />
          {otherSpace === 'coach' ? 'Passer à l’espace coach' : 'Passer à l’espace client'}
        </button>
      )}
    </aside>
  );
};

/** Colonne de droite : l'app mobile (notifications, rappels) reste la meilleure expérience. */
export const DesktopAppPromo: React.FC = () => {
  if (!isWeb) return null;
  return (
    <aside aria-label="Télécharger l’app" className={`${RIGHT_COL} justify-end py-8`}>
      <div className="rounded-3xl bg-fmc-dark text-white p-5">
        <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center mb-3">
          <Smartphone className="w-5 h-5 text-fmc-green" />
        </div>
        <p className="font-extrabold text-[15px] leading-snug">Find My Coach sur votre téléphone</p>
        <p className="mt-1.5 text-[13px] text-white/70 leading-relaxed">
          Rappels de séance, notifications de messages et réservation en deux gestes.
        </p>
        <a
          href={APP_STORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 min-h-10 px-4 rounded-full bg-fmc-green text-fmc-navy text-sm font-bold inline-flex items-center justify-center"
        >
          Télécharger sur l’App Store
        </a>
        <p className="mt-2.5 text-[12px] text-white/50">Android : bientôt disponible.</p>
      </div>
    </aside>
  );
};
