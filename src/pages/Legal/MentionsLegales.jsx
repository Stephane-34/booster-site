import styles from './Legal.module.css';

/* Mentions légales alignées sur l'extrait Kbis du 08/12/2026 (R.C.S. Paris).
 *
 * La version précédente décrivait une société anonyme luxembourgeoise au
 * capital de 100 000 €, immatriculée sous un numéro B 123456, et se présentait
 * comme intermédiaire en assurance agréé supervisé par la CSSF. Rien de tout
 * cela n'existe : la société est une SAS française au capital de 1 000 €, dont
 * l'objet déclaré est la formation et l'apport d'affaires. Revendiquer un
 * agrément qu'on n'a pas est le genre d'affirmation qui se retourne contre
 * l'éditeur, d'où sa suppression complète plutôt que sa reformulation.
 *
 * Ce qui n'est pas repris ici ne figure pas au Kbis et n'a donc pas été
 * inventé : numéro de TVA intracommunautaire, téléphone, médiateur de la
 * consommation. Ces mentions restent à compléter.
 */
export default function MentionsLegales() {
  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <span className={styles.tag}>Légal</span>
          <h1 className={styles.title}>Mentions légales</h1>
          <p className={styles.date}>Dernière mise à jour : 14 décembre 2026</p>
        </header>

        <article className={styles.body}>
          <h2>Éditeur du site</h2>
          <p>
            <strong>Boosterfintech</strong><br />
            Société par actions simplifiée (SAS)<br />
            Capital social : 1 000 €<br />
            Siège social : 47 rue Vivienne, 75002 Paris<br />
            R.C.S. Paris : 133 817 270<br />
            Numéro de gestion : 2026B61446<br />
            Identifiant européen (EUID) : FR7501.133817270
          </p>
          <p>
            <strong>Directeur de la publication :</strong> Ibrahim Soumahoro, président<br />
            <strong>Contact :</strong> par courrier au siège social,
            47 rue Vivienne, 75002 Paris
          </p>

          <h2>Hébergement</h2>
          <p>
            <strong>Vercel Inc.</strong><br />
            340 Pine Street, Suite 401<br />
            San Francisco, California 94104 - États-Unis<br />
            <a href="https://vercel.com" target="_blank" rel="noopener noreferrer">
              vercel.com
            </a>
          </p>

          <h2>Nature de l'activité</h2>
          <p>
            Boosterfintech a pour activité la formation non continue et non qualifiante,
            en ligne et en présentiel, dans le domaine de la comptabilité, de la finance
            et de la fiscalité. Elle exerce également une activité d'apporteur d'affaires,
            consistant à mettre en relation des personnes avec des prestataires de biens
            ou de services.
          </p>
          <p>
            Boosterfintech <strong>n'est ni conseiller en investissements financiers, ni
            courtier en assurance, ni prestataire de services d'investissement</strong>, et
            ne dispose à ce titre d'aucun agrément. Les contenus publiés sur ce site,
            Académie comprise, ont une vocation pédagogique : ils ne constituent pas une
            recommandation personnalisée, ni un conseil en investissement, ni une
            sollicitation d'achat ou de vente.
          </p>
          <p>
            Les professionnels auxquels les utilisateurs peuvent être mis en relation
            exercent sous leurs propres statuts et sous leur propre responsabilité. Il
            appartient à chacun de vérifier leurs habilitations avant de souscrire un
            quelconque produit.
          </p>

          <div className={styles.infoBox}>
            <p>
              <strong>Avertissement sur les risques :</strong> Investir comporte des risques,
              notamment de perte en capital. La valeur d'un investissement peut fluctuer
              à la hausse comme à la baisse. Les performances passées ne préjugent pas des
              performances futures. Vous pouvez ne pas récupérer l'intégralité du capital investi.
            </p>
          </div>

          <h2>Propriété intellectuelle</h2>
          <p>
            L'ensemble des contenus du présent site (textes, images, graphiques, interface
            utilisateur, code source) est la propriété exclusive de Boosterfintech ou de ses
            partenaires et est protégé par les lois en vigueur relatives à la propriété
            intellectuelle.
          </p>
          <p>
            Toute reproduction, représentation, modification, publication ou adaptation,
            totale ou partielle, des éléments du site, quel que soit le moyen ou le procédé
            utilisé, est interdite sans l'autorisation écrite préalable de Boosterfintech.
          </p>

          <h2>Liens hypertextes</h2>
          <p>
            Boosterfintech ne saurait être tenue responsable du contenu des sites tiers vers
            lesquels des liens sont proposés. Ces liens sont fournis à titre informatif uniquement.
          </p>

          <h2>Droit applicable</h2>
          <p>
            Le présent site est soumis au droit français. En cas de différend, une solution
            amiable sera recherchée avant toute action judiciaire. À défaut, le litige pourra
            être porté devant les juridictions françaises compétentes.
          </p>
        </article>
      </div>
    </div>
  );
}
