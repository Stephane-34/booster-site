/* Dossier complet d'un inscrit, vu par un conseiller.
 *
 * Le parti pris : montrer exactement ce que le candidat voit de son côté,
 * c'est-à-dire la synthèse en six blocs, plutôt qu'un tableau de champs bruts.
 * Un conseiller qui ouvre un dossier avant un rendez-vous a besoin de l'impôt
 * estimé, du taux d'endettement et de la capacité d'épargne, pas de la liste
 * des colonnes de la base. Les champs bruts restent dessous, repliés, pour les
 * cas où la question porte sur une saisie précise.
 *
 * La consultation est tracée au chargement : c'est le moment où les données
 * s'affichent réellement à l'écran.
 */

import { useEffect, useState } from 'react';
import { ArrowLeft, Mail, Phone, GraduationCap, CalendarDays, FileText, Check } from 'lucide-react';
import Button from '../../components/ui/Button/Button';
import Synthese from '../MaSituation/Synthese';
import { chargerDossier, tracer, enregistrerSuivi, STATUTS_SUIVI } from '../../services/backoffice';
import { controlesCompletion } from '../../data/situation';
import styles from './Admin.module.css';

const dateLongue = (iso) => (iso
  ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
  : '—');

/* Suivi commercial : où en est le dossier, et ce que le dernier appel a
   appris. Volontairement placé en haut, avant la synthèse : c'est la première
   chose à savoir avant de décrocher son téléphone. */
function Suivi({ userId, initial }) {
  const [statut, setStatut] = useState(initial?.statut ?? 'nouveau');
  const [note, setNote] = useState(initial?.note ?? '');
  const [etat, setEtat] = useState('repos');   // 'repos' | 'envoi' | 'enregistre'

  const propre = statut === (initial?.statut ?? 'nouveau') && note === (initial?.note ?? '');

  const enregistrer = async () => {
    setEtat('envoi');
    try {
      await enregistrerSuivi(userId, { statut, note });
      setEtat('enregistre');
    } catch (err) {
      setEtat('repos');
      /* Le refus vient presque toujours d'une session dont le second facteur a
         expiré : le dire plutôt que d'afficher un message technique. */
      window.alert(err.message?.includes('policy')
        ? 'Enregistrement refusé : ta vérification a peut-être expiré. Recharge la page.'
        : (err.message || "L'enregistrement a échoué."));
    }
  };

  return (
    <section className={styles.blocSuivi}>
      <div className={styles.blocSuiviHead}>
        <h2 className={styles.blocTitre}>Suivi</h2>
        {initial?.updated_at && (
          <span className={styles.cellSecondaire}>
            Dernière mise à jour par {initial.maj_par_nom ?? 'un conseiller'} le
            {' '}{new Date(initial.updated_at).toLocaleDateString('fr-FR')}
          </span>
        )}
      </div>

      <div className={styles.suiviPilules}>
        {STATUTS_SUIVI.map((s) => (
          <button key={s.code} type="button"
            className={[styles.suiviPilule, statut === s.code ? styles.suiviPiluleActive : ''].join(' ')}
            onClick={() => { setStatut(s.code); setEtat('repos'); }}>
            {s.label}
          </button>
        ))}
      </div>

      <label htmlFor="note-suivi" className={styles.facteurLabel}>Note interne</label>
      <textarea id="note-suivi" className={styles.suiviNote} rows={3}
        value={note} onChange={(e) => { setNote(e.target.value); setEtat('repos'); }}
        placeholder="Ce qu'il faut retenir du dernier échange." />
      {/* Rappel utile : une note sur une personne reste une donnée
          personnelle, communicable à l'intéressé s'il la demande. */}
      <p className={styles.cellSecondaire}>
        Visible des seuls conseillers, mais communicable au candidat s&apos;il en fait la demande.
      </p>

      <div className={styles.suiviActions}>
        <Button variant="primary" size="sm" onClick={enregistrer}
          loading={etat === 'envoi'} disabled={propre || etat === 'envoi'}>
          {etat === 'enregistre' ? <><Check size={15} /> Enregistré</> : 'Enregistrer le suivi'}
        </Button>
      </div>
    </section>
  );
}

export default function Dossier({ userId, onFermer }) {
  const [dossier, setDossier] = useState(null);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    let vivant = true;
    chargerDossier(userId)
      .then((d) => {
        if (!vivant) return;
        setDossier(d);
        tracer('fiche', { cibleId: userId });
      })
      .catch((err) => { if (vivant) setErreur(err.message || 'Dossier illisible.'); });
    return () => { vivant = false; };
  }, [userId]);

  if (erreur) {
    return (
      <>
        <Button variant="ghost" size="sm" onClick={onFermer}><ArrowLeft size={15} /> Retour</Button>
        <p className={styles.erreur} role="alert">{erreur}</p>
      </>
    );
  }

  if (!dossier) return <p className={styles.chargement}>Ouverture du dossier…</p>;

  const { profil, situation, resultats } = dossier;
  const nom = [profil?.first_name, profil?.last_name].filter(Boolean).join(' ') || 'Sans nom';

  /* La synthèse attend les champs du recueil et l'identité réunis, comme la
     page « Ma situation » les lui passe côté candidat. */
  const valeurs = {
    ...(situation ?? {}),
    firstName: profil?.first_name ?? '',
    lastName: profil?.last_name ?? '',
    birthDate: profil?.birth_date ?? '',
  };
  const completion = controlesCompletion(valeurs);

  return (
    <>
      <div className={styles.dossierEntete}>
        <Button variant="ghost" size="sm" onClick={onFermer}>
          <ArrowLeft size={15} /> Retour à la liste
        </Button>
        <span className={styles.badgeCompletion}>Recueil : {completion.pct} %</span>
      </div>

      <header className={styles.ficheIdentite}>
        <div>
          <h1 className={styles.titre}>{nom}</h1>
          <ul className={styles.coordonnees}>
            <li><Mail size={14} /> {profil?.email ?? '—'}</li>
            <li><Phone size={14} /> {profil?.phone || 'Pas de téléphone'}</li>
            <li><GraduationCap size={14} /> {profil?.school || 'Aucune école renseignée'}</li>
            <li><CalendarDays size={14} /> Inscrit le {dateLongue(profil?.created_at)}</li>
          </ul>
        </div>
        <div className={styles.ficheChiffres}>
          <div>
            <span className={styles.ficheChiffreLabel}>Modules validés</span>
            <strong className={styles.ficheChiffre}>{resultats.length}</strong>
          </div>
          <div>
            <span className={styles.ficheChiffreLabel}>Dernière connexion</span>
            <strong className={styles.ficheChiffre}>{dateLongue(profil?.derniere_connexion)}</strong>
          </div>
        </div>
      </header>

      <Suivi key={userId} userId={userId} initial={dossier.suivi} />

      {!situation ? (
        <p className={styles.vide}>
          <FileText size={18} /> Ce candidat n&apos;a pas encore rempli « Ma situation ».
        </p>
      ) : (
        /* Les trois actions de la synthèse (modifier, effacer, imprimer) n'ont
           pas de sens ici : le back-office est en lecture seule. On ne passe
           donc aucun gestionnaire, et les boutons restent inertes. */
        <div className={styles.syntheseLecture}>
          <Synthese v={valeurs} onModifier={undefined} onEffacer={undefined} enregistrement />
        </div>
      )}

      {!!resultats.length && (
        <section className={styles.blocResultats}>
          <h2 className={styles.blocTitre}>Parcours Académie</h2>
          <ul className={styles.listeResultats}>
            {resultats.slice(0, 12).map((r) => (
              <li key={r.module_id}>
                <span>{r.title || r.module_id}</span>
                <strong>{r.score}/{r.total}</strong>
                <span className={styles.cellSecondaire}>{dateLongue(r.completed_at)}</span>
              </li>
            ))}
          </ul>
          {resultats.length > 12 && (
            <p className={styles.cellSecondaire}>et {resultats.length - 12} autres modules.</p>
          )}
        </section>
      )}
    </>
  );
}
