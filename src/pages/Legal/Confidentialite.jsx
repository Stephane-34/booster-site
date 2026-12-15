import styles from './Legal.module.css';

export default function Confidentialite() {
  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <span className={styles.tag}>Légal</span>
          <h1 className={styles.title}>Politique de confidentialité</h1>
          <p className={styles.date}>Dernière mise à jour : 14 décembre 2026</p>
        </header>

        <article className={styles.body}>
          <div className={styles.infoBox}>
            <p>
              Boosterfintech s'engage à protéger vos données personnelles conformément au
              Règlement Général sur la Protection des Données (RGPD - Règlement UE 2016/679)
              et à la loi Informatique et Libertés.
            </p>
          </div>

          <h2>1. Responsable du traitement</h2>
          <p>
            <strong>Boosterfintech</strong><br />
            Société par actions simplifiée - 47 rue Vivienne, 75002 Paris<br />
            R.C.S. Paris : 133 817 270<br />
            Contact du délégué à la protection des données : par courrier à
            l'adresse ci-dessus, mention « DPO »
          </p>

          <h2>2. Données collectées</h2>
          <h3>2.1 Données que vous nous fournissez</h3>
          <ul>
            <li>
              <strong>Compte & identité :</strong> civilité (M./Mme), prénom, nom,
              date de naissance, adresse e-mail, numéro de téléphone, école d'origine,
              mot de passe (haché).
            </li>
            <li>
              <strong>Préférence marketing :</strong> opt-in newsletter (facultatif,
              non nécessaire pour utiliser le service).
            </li>
            <li>
              <strong>Profil investisseur :</strong> statut, situation familiale, nombre
              d'enfants à charge, ville de résidence, type de logement, puis vos revenus,
              charges, épargne, versements sur un plan d'épargne retraite, dépenses ouvrant
              droit à un crédit d'impôt, patrimoine et crédits en cours. Ces informations
              sont renseignées volontairement dans la page « Ma situation » ou lors de la
              prise de rendez-vous avec un conseiller. Aucun champ n'est obligatoire,
              et l'ensemble peut être effacé sans supprimer votre compte.
            </li>
            <li>
              <strong>Données relatives à votre conjoint ou partenaire :</strong> si vous
              déclarez vivre en couple, la page « Ma situation » vous permet de renseigner
              ses nom, prénom, date de naissance, statut, revenus et versements sur un plan
              d'épargne retraite. Ces données concernent une personne qui n'a pas de compte
              chez nous : informez-la de cette collecte. Elle dispose des mêmes droits que
              vous et peut en demander l'effacement en nous écrivant.
            </li>
            <li>
              <strong>Communications :</strong> messages échangés avec nos conseillers.
            </li>
          </ul>
          <h3>2.2 Données collectées automatiquement</h3>
          <ul>
            <li>
              <strong>Données de navigation :</strong> adresse IP, type de navigateur,
              pages visitées, durée des sessions (via l'hébergeur Vercel).
            </li>
            <li>
              <strong>Progression Académie :</strong> résultats de vos quiz quotidiens
              (score, questions, date de complétion), utilisés pour afficher votre
              progression et le classement.
            </li>
            <li>
              <strong>Cookies :</strong> voir section 7 ci-dessous.
            </li>
          </ul>
          <h3>2.3 Âge minimum</h3>
          <p>
            La création d'un compte est ouverte aux utilisateurs âgés d'au moins
            <strong> 15 ans</strong> (art. 8 du RGPD, en application en France).
            En dessous de cet âge, le consentement d'un titulaire de l'autorité
            parentale est requis - merci de nous contacter avant toute inscription.
          </p>

          <h2>3. Finalités et bases légales</h2>
          <table>
            <thead>
              <tr>
                <th>Finalité</th>
                <th>Base légale</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Fourniture et gestion du service</td>
                <td>Exécution du contrat</td>
              </tr>
              <tr>
                <td>Personnalisation de l'expérience</td>
                <td>Intérêt légitime</td>
              </tr>
              <tr>
                <td>Mise en relation avec un conseiller</td>
                <td>Exécution du contrat / Consentement</td>
              </tr>
              <tr>
                <td>Recueil « Ma situation », pour préparer un rendez-vous</td>
                <td>Consentement</td>
              </tr>
              <tr>
                <td>Réponse aux demandes envoyées via le formulaire de contact</td>
                <td>Intérêt légitime</td>
              </tr>
              <tr>
                <td>Envoi de communications marketing</td>
                <td>Consentement</td>
              </tr>
              <tr>
                <td>Obligations légales et réglementaires</td>
                <td>Obligation légale</td>
              </tr>
              <tr>
                <td>Amélioration du produit</td>
                <td>Intérêt légitime</td>
              </tr>
            </tbody>
          </table>

          <h2>4. Durée de conservation</h2>
          <ul>
            <li>
              <strong>Données de compte :</strong> durée de la relation contractuelle +
              3 ans après fermeture du compte.
            </li>
            <li>
              <strong>Données comptables et de facturation :</strong> 10 ans (obligation légale).
            </li>
            <li>
              <strong>Logs de connexion :</strong> 12 mois.
            </li>
            <li>
              <strong>Données marketing :</strong> jusqu'au retrait du consentement.
            </li>
            <li>
              <strong>Recueil « Ma situation » :</strong> jusqu'à son effacement par
              l'utilisateur, ou la fermeture de son compte. Il peut être effacé seul,
              sans supprimer le compte ni la progression dans l'Académie.
            </li>
          </ul>

          <h2>5. Destinataires des données</h2>
          <p>
            Vos données peuvent être partagées avec les catégories de destinataires suivantes :
          </p>
          <ul>
            <li>
              <strong>Prestataires techniques :</strong> Supabase (base de données, authentification),
              Vercel (hébergement), Resend (envoi des emails, serveurs situés dans
              l'Union européenne), HubSpot (CRM et prise de RDV).
            </li>
            <li>
              <strong>Professionnels partenaires :</strong> conseillers et prestataires
              auxquels vous demandez à être mis en relation. Ils ne reçoivent vos données
              que si vous sollicitez un rendez-vous, et exercent sous leur propre
              responsabilité de responsable de traitement.
            </li>
            <li>
              <strong>Autorités compétentes :</strong> en cas d'obligation légale (administration fiscale, autorité judiciaire).
            </li>
          </ul>
          <p>
            Certains de ces prestataires sont situés en dehors de l'Union européenne.
            Les transferts sont encadrés par des garanties appropriées (clauses contractuelles
            types de la Commission européenne ou décision d'adéquation).
          </p>

          <h2>6. Vos droits</h2>
          <p>Conformément au RGPD, vous disposez des droits suivants :</p>
          <ul>
            <li><strong>Droit d'accès</strong> - obtenir une copie de vos données personnelles.</li>
            <li><strong>Droit de rectification</strong> - corriger des données inexactes.</li>
            <li><strong>Droit à l'effacement</strong> - obtenir la suppression dans les cas prévus par le RGPD.</li>
            <li><strong>Droit à la limitation</strong> - restreindre le traitement dans certains cas.</li>
            <li><strong>Droit à la portabilité</strong> - recevoir vos données dans un format structuré.</li>
            <li><strong>Droit d'opposition</strong> - vous opposer au traitement fondé sur l'intérêt légitime.</li>
            <li><strong>Retrait du consentement</strong> - à tout moment pour les traitements fondés sur le consentement.</li>
          </ul>
          <p>
            <strong>En pratique :</strong> depuis votre page{' '}
            <a href="/profil">Mon profil</a>, vous pouvez à tout moment :
          </p>
          <ul>
            <li>modifier vos informations personnelles (rectification) ;</li>
            <li>
              exporter l'intégralité de vos données au format JSON, en un clic
              (portabilité) ;
            </li>
            <li>
              supprimer définitivement votre compte et toutes les données associées
              (droit à l'effacement).
            </li>
          </ul>
          <p>
            Pour tout autre exercice de vos droits, adressez votre demande par
            courrier au siège social (47 rue Vivienne, 75002 Paris), mention « DPO ». Nous répondrons
            dans un délai d'un mois. En cas de réponse insatisfaisante, vous pouvez
            introduire une réclamation auprès de la{' '}
            <strong>Commission Nationale de l'Informatique et des Libertés (CNIL)</strong>,
            3 place de Fontenoy, 75007 Paris.
          </p>

          <h2>7. Cookies</h2>
          <h3>Cookies essentiels</h3>
          <p>
            Ces cookies sont nécessaires au fonctionnement du service (maintien de session
            Supabase, sécurité, mémorisation de vos choix de consentement). Ils ne peuvent
            pas être désactivés sans dégrader le service.
          </p>
          <h3>Cookies tiers</h3>
          <p>
            Le calendrier de prise de rendez-vous, propulsé par <strong>HubSpot</strong>,
            peut déposer des cookies tiers lorsque vous consultez la page{' '}
            <a href="/investir">Investir</a>. Ces cookies ne sont chargés{' '}
            <strong>qu'après votre consentement explicite</strong> via la bannière qui
            apparaît lors de votre première visite.
          </p>
          <h3>Gestion des cookies</h3>
          <p>
            Vous pouvez changer d'avis à tout moment en vidant les cookies de votre
            navigateur pour ce site : la bannière de consentement réapparaîtra à la
            visite suivante. Vous pouvez aussi nous écrire par courrier au siège
            social, mention « DPO ».
          </p>

          <h2>8. Sécurité</h2>
          <p>
            Boosterfintech met en œuvre des mesures techniques et organisationnelles adaptées
            pour protéger vos données : chiffrement en transit (TLS 1.3), chiffrement
            au repos, accès restreint aux données personnelles, surveillance des accès.
          </p>

          <h2>9. Modifications</h2>
          <p>
            La présente politique peut être modifiée pour refléter des évolutions légales
            ou de service. En cas de modification substantielle, vous serez informé par
            e-mail au moins 30 jours avant l'entrée en vigueur.
          </p>
        </article>
      </div>
    </div>
  );
}
