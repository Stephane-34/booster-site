/* Écoles partenaires proposées à l'inscription.
 *
 * La liste est tenue ici et non en base : tant qu'elle compte une poignée
 * d'entrées, une migration à chaque nouveau partenaire coûte moins cher qu'un
 * back-office. Elle y passera quand le nombre d'écoles le justifiera (décision
 * de la réunion du 29/11/2026).
 *
 * Ce qui est stocké en base (profiles.school) est le `code`, pas le libellé :
 * un nom d'école qui change de forme (« MBS » → « Montpellier Business
 * School ») ne doit pas scinder les comptes existants en deux populations.
 */

export const ECOLE_AUCUNE = 'aucune';

export const ECOLES = [
  { code: 'montpellier-business-school', nom: 'Montpellier Business School' },
];

/* Libellé affichable d'un code stocké en base. Un code inconnu (école retirée
 * de la liste depuis l'inscription) ressort tel quel plutôt que vide, pour que
 * l'information reste lisible dans le profil et dans un futur export. */
export function nomEcole(code) {
  if (!code || code === ECOLE_AUCUNE) return 'Aucune école partenaire';
  return ECOLES.find((e) => e.code === code)?.nom ?? code;
}
