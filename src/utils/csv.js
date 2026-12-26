/* Export CSV lisible par Excel en français.
 *
 * Deux détails font toute la différence entre un fichier exploitable et un
 * fichier illisible, et ils ne se voient qu'à l'ouverture :
 *   - le séparateur point-virgule, parce qu'Excel configuré en français lit la
 *     virgule comme un séparateur décimal et met toute la ligne dans une seule
 *     colonne ;
 *   - la marque d'ordre des octets en tête de fichier, sans laquelle les
 *     accents ressortent en charabia.
 */

const SEPARATEUR = ';';
const BOM = '﻿';

/* Une valeur n'est entourée de guillemets que si elle en a besoin. Les
   guillemets qu'elle contient sont doublés, convention du format. */
function echapper(valeur) {
  if (valeur === null || valeur === undefined) return '';
  const texte = String(valeur);
  return /[";\n\r]/.test(texte) ? `"${texte.replace(/"/g, '""')}"` : texte;
}

/* `colonnes` : [{ cle, titre, valeur? }]. `valeur` permet de calculer une
   colonne qui n'existe pas telle quelle dans la ligne. */
export function versCsv(lignes, colonnes) {
  const entete = colonnes.map((c) => echapper(c.titre)).join(SEPARATEUR);
  const corps = lignes.map((ligne) => colonnes
    .map((c) => echapper(c.valeur ? c.valeur(ligne) : ligne[c.cle]))
    .join(SEPARATEUR));
  return BOM + [entete, ...corps].join('\r\n');
}

/* Déclenche le téléchargement depuis le navigateur. L'objet URL est révoqué
   juste après : sans cela le fichier resterait en mémoire tant que l'onglet
   est ouvert. */
export function telechargerCsv(contenu, nomFichier) {
  const blob = new Blob([contenu], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nomFichier;
  document.body.appendChild(lien);
  lien.click();
  document.body.removeChild(lien);
  URL.revokeObjectURL(url);
}
