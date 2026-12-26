/* Consentement aux cookies : lecture, écriture et diffusion du choix.
 *
 * Sorti du composant CookieBanner pour une raison précise : un fichier qui
 * exporte à la fois un composant React et des fonctions casse le
 * rafraîchissement à chaud de Vite, qui ne sait plus quoi remonter. Les deux
 * consommateurs (le bandeau lui-même et le bloc de prise de rendez-vous, qui
 * n'affiche l'iframe HubSpot qu'avec l'accord de l'utilisateur) lisent donc
 * ici.
 *
 * Valeurs possibles : 'accepted' (tout), 'essential' (refus du suivi), ou null
 * tant que l'utilisateur n'a rien choisi.
 */

const STORAGE_KEY = 'booster.cookie-consent';

/* L'accès au stockage peut lever : navigation privée, cookies tiers bloqués,
   politique d'entreprise. Un refus de lecture équivaut à « pas de choix fait ». */
export function getCookieConsent() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/* Enregistre le choix et préviens immédiatement les composants qui en
   dépendent, pour ne pas obliger l'utilisateur à recharger la page. */
export function setCookieConsent(valeur) {
  try {
    window.localStorage.setItem(STORAGE_KEY, valeur);
    window.dispatchEvent(new CustomEvent('cookie-consent-changed', { detail: valeur }));
  } catch {
    /* Stockage indisponible : le choix ne survivra pas au rechargement, mais
       la page doit continuer de fonctionner. */
  }
}
