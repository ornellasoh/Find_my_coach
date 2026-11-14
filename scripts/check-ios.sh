#!/bin/sh
# Garde-fou avant chaque build iOS (Xcode Cloud et sur le Mac : npm run check:ios).
# Arrête le build si une page Google / Apple / Stripe / visio risque de ne pas s'afficher sur iPhone,
# comme du 20 au 28 octobre 2026 (fenêtre invisible depuis le passage aux scènes d'iOS 27).
set -e
cd "$(dirname "$0")/.."
fail=0

# 1. Correctif Capacitor appliqué (patches/@capacitor+ios+*.patch, via « postinstall »)
if grep -q "UIWindow.init(frame: UIScreen.main.bounds)" node_modules/@capacitor/ios/Capacitor/Capacitor/CapacitorBridge.swift; then
  echo "❌ Correctif Capacitor absent : les pages en plein écran seraient invisibles sur iPhone (npx patch-package)."
  fail=1
fi

# 2. Toutes les pages externes passent par openInApp (repli sur Safari si la page ne s'affiche pas)
direct=$(grep -rn "Browser.open(" src --include=*.ts --include=*.tsx | grep -v "src/lib/inAppBrowser.ts" || true)
if [ -n "$direct" ]; then
  echo "❌ Browser.open utilisé directement (utiliser openInApp de src/lib/inAppBrowser.ts) :"
  echo "$direct"
  fail=1
fi

# 3. Cycle de vie par scènes toujours déclaré (sinon iOS 27 ferme l'app au lancement)
if ! grep -q "UIApplicationSceneManifest" ios/App/App/Info.plist; then
  echo "❌ UIApplicationSceneManifest manquant dans Info.plist."
  fail=1
fi

# 4. Connexion Google / Apple par la fenêtre du système (le navigateur intégré peut ignorer le retour
#    vers l'app : refus App Store du 29 octobre 2026, iPad sous iPadOS 27)
if ! grep -q "registerPluginInstance(WebAuthPlugin())" ios/App/App/AppDelegate.swift || ! grep -q "WebAuth.start" src/lib/oauth.ts; then
  echo "❌ Connexion Google / Apple : WebAuth n'est plus branché (AppDelegate.swift, src/lib/oauth.ts)."
  fail=1
fi

# 5. Photo de profil : sans ces textes, iOS ferme l'app dès « Prendre une photo »
#    (refus App Store du 12 novembre 2026, iPhone et iPad sous iOS 27)
if grep -rq 'accept="image' src --include=*.tsx; then
  for key in NSCameraUsageDescription NSPhotoLibraryUsageDescription; do
    if ! grep -q "$key" ios/App/App/Info.plist; then
      echo "❌ $key manquant dans Info.plist : l'app se ferme quand on prend une photo."
      fail=1
    fi
  done
fi

[ "$fail" -eq 0 ] && echo "✅ Vérifications iOS OK"
exit "$fail"
