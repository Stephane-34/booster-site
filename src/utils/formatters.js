/* Instances Intl mises en cache au niveau module - évite de les recréer à chaque appel.
   Intl.NumberFormat est coûteux à instancier, pas à utiliser. */
const currencyFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/* Les formateurs de pourcentage varient selon `digits`, on les cache par clé. */
const percentFormatterCache = new Map();

function getPercentFormatter(digits) {
  if (!percentFormatterCache.has(digits)) {
    percentFormatterCache.set(
      digits,
      new Intl.NumberFormat('fr-FR', {
        style: 'percent',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      })
    );
  }
  return percentFormatterCache.get(digits);
}

/**
 * Formate un nombre en devise EUR avec le séparateur français.
 * @param {number} amount
 * @returns {string} ex: "12 840 €"
 */
export function formatCurrency(amount) {
  return currencyFormatter.format(amount);
}

/**
 * Formate un pourcentage.
 * @param {number} value  - Valeur entre 0 et 100
 * @param {number} digits - Décimales (défaut 1)
 * @returns {string}
 */
export function formatPercent(value, digits = 1) {
  return getPercentFormatter(digits).format(value / 100);
}

/**
 * Tronque un texte à une longueur donnée.
 * @param {string} text
 * @param {number} maxLength
 * @returns {string}
 */
export function truncate(text, maxLength) {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trim()}…`;
}

/* Âge révolu à partir d'une date de naissance ISO (YYYY-MM-DD).
 * Renvoie null si la date est absente ou invalide.
 *
 * Le calcul se fait en années écoulées et non en années civiles : au 30
 * novembre, quelqu'un né le 14 décembre 2000 a 25 ans et non 26. La même
 * logique est écrite en PL/pgSQL côté trigger d'inscription (`age(current_date,
 * birth_date)`) et dupliquée dans AuthForm et Profile ; cette fonction est là
 * pour que les prochains appelants n'en fassent pas une quatrième copie. */
export function ageDepuisNaissance(dateISO) {
  if (!dateISO) return null;
  const naissance = new Date(dateISO);
  if (Number.isNaN(naissance.getTime())) return null;

  const maintenant = new Date();
  let age = maintenant.getFullYear() - naissance.getFullYear();
  const moisEcoules = maintenant.getMonth() - naissance.getMonth();
  if (moisEcoules < 0 || (moisEcoules === 0 && maintenant.getDate() < naissance.getDate())) age--;
  return age;
}
