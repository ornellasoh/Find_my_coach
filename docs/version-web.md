# Version web de Find My Coach (navigateur)

**Adresse prévue : https://app.findmycoach.io**, reliée au site Lovable (findmycoach.io) par ses boutons.

Le code est le même que l'app iPhone / Android : `npm run build` produit la version web (`dist/`),
`npm run build:mobile` la version des téléphones. Tout ce que fait l'app se fait aussi sur le web :
connexion (email, Google, Apple), recherche, réservation, paiement Stripe, messages, espace coach, admin.
Seules différences : pas de notifications push (les emails restent), pas de changement d'icône.

## Ce qui a été ajouté (11 déc. 2026)

- Sur ordinateur (écran ≥ 1024 px) : navigation à gauche (avec « Administration » pour les admins et le
  passage espace coach / espace client), l'app au centre, invitation à télécharger l'app à droite.
  Sur téléphone et dans l'app native : rien ne change. Fichier : `src/components/common/DesktopSideNav.tsx`.
- Lien d'un coach sur le web : `app.findmycoach.io/coach/<identifiant>` ou `app.findmycoach.io/?coach=<identifiant>`
  ouvre sa fiche après connexion (`src/web.ts`).
- `vercel.json` (hébergement) et `.env.production` (réglages publics de la version web).
- Paiements : Stripe peut revenir sur `app.findmycoach.io` (`safeReturnBase`, `supabase/functions/_shared/common.ts`).

## Mise en ligne (une seule fois)

1. **Vérifier sur le Mac** : `npm run build` puis `npm run preview`, ouvrir l'adresse affichée, élargir la fenêtre.
2. **Pousser sur GitHub** (attention : un push sur `main` relance aussi les builds Android et iPhone).
3. **Vercel** (gratuit) : vercel.com → « Sign up with GitHub » → *Add New → Project* → importer
   `ornellasoh/Find_my_coach` → Vercel lit `vercel.json`, rien à changer → *Deploy*.
   Ensuite chaque push sur `main` met le site à jour tout seul.
4. **Adresse app.findmycoach.io** : Vercel → projet → *Settings → Domains* → ajouter `app.findmycoach.io`.
   Puis Squarespace → Domaines → findmycoach.io → DNS → ajouter un enregistrement
   **CNAME**, hôte `app`, valeur `cname.vercel-dns.com`. Attendre quelques minutes (jusqu'à 1 h).
5. **Supabase → Authentication → URL Configuration → Redirect URLs** : ajouter
   `https://app.findmycoach.io/**` (sinon la connexion Google / Apple et « mot de passe oublié » reviennent sur le site).
6. **Redéployer 3 fonctions Supabase** (pour le retour après paiement) :
   `supabase functions deploy create-checkout create-pack-checkout connect-onboarding`
   (ou demander à Claude de le faire avec les outils Supabase).
7. **Site Lovable** : coller le prompt ci-dessous dans le projet Lovable de findmycoach.io.
8. **Tester sur ordinateur** : connexion Google, recherche, réservation + paiement (mode test), message, espace coach, admin.

## Prompt Lovable (site findmycoach.io)

```
Find My Coach a maintenant une version web de l'app : https://app.findmycoach.io
Ajoute-la au site, sans rien changer d'autre au design :

1. En-tête (toutes les pages) : un bouton « Se connecter » à droite, style secondaire (contour),
   lien vers https://app.findmycoach.io (même onglet). Sur mobile, il va dans le menu.
2. Section principale de l'accueil : sous les boutons de téléchargement (App Store), ajoute un lien
   texte « ou utiliser Find My Coach depuis votre ordinateur → » vers https://app.findmycoach.io
3. Page coach (/coach/:slug) : ajoute un bouton « Réserver depuis le navigateur » à côté du bouton
   de téléchargement de l'app, lien vers https://app.findmycoach.io/coach/{slug}
   (remplacer {slug} par le slug de la page).
4. Pied de page : ajoute « Version web » dans les liens, vers https://app.findmycoach.io
```
