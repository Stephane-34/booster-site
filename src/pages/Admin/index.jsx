/* Back-office : liste des inscrits, dossier au clic, export pour l'admin.
 *
 * L'écran ne protège rien par lui-même. Trois gardes se succèdent, et seule la
 * dernière compte vraiment :
 *   1. la route n'est pas listée dans la navigation ;
 *   2. cette page affiche « introuvable » à qui n'est pas habilité, plutôt
 *      qu'un refus, qui confirmerait l'existence du back-office ;
 *   3. les politiques SQL refusent les données tant que le second facteur
 *      n'a pas été présenté, quelle que soit la requête envoyée.
 *
 * Autrement dit, quelqu'un qui contournerait l'interface n'obtiendrait rien
 * de plus. C'est la raison pour laquelle on peut se permettre d'être sobre
 * ici, et strict dans la migration.
 */

import { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck, Search, Download, Users, ArrowLeft, RefreshCw,
} from 'lucide-react';
import Button from '../../components/ui/Button/Button';
import NotFound from '../NotFound';
import { useAuth } from '../../contexts/auth';
import {
  monRole, niveauAuthentification, listerCandidats, tracer,
  verificationFraiche, marquerVerification, STATUTS_SUIVI,
} from '../../services/backoffice';
import { versCsv, telechargerCsv } from '../../utils/csv';
import { formatCurrency } from '../../utils/formatters';
import SecondFacteur from './SecondFacteur';
import Dossier from './Dossier';
import styles from './Admin.module.css';

/* Colonnes de l'export, dans l'ordre où elles sont utiles au téléphone :
   qui c'est, comment le joindre, d'où il vient, ce qu'il a déclaré. */
const COLONNES_EXPORT = [
  { cle: 'last_name', titre: 'Nom' },
  { cle: 'first_name', titre: 'Prénom' },
  { cle: 'email', titre: 'Email' },
  { cle: 'phone', titre: 'Téléphone' },
  { cle: 'school', titre: 'École' },
  { cle: 'ville', titre: 'Ville' },
  { cle: 'statut', titre: 'Statut' },
  { cle: 'situation', titre: 'Situation familiale' },
  { cle: 'enfants', titre: 'Enfants' },
  { cle: 'revenu', titre: 'Revenus mensuels' },
  { cle: 'charges', titre: 'Charges mensuelles' },
  { cle: 'epargne', titre: 'Épargne mensuelle' },
  { cle: 'modules_valides', titre: 'Modules validés' },
  { titre: 'Suivi', valeur: (c) => libelleSuivi(c.suivi_statut) },
  { titre: 'Note interne', valeur: (c) => c.suivi_note ?? '' },
  { titre: 'Recueil rempli', valeur: (c) => (c.situation_maj ? 'oui' : 'non') },
  { titre: 'Inscrit le', valeur: (c) => dateCourte(c.created_at) },
  { titre: 'Dernière connexion', valeur: (c) => dateCourte(c.derniere_connexion) },
];

const dateCourte = (iso) => (iso ? new Date(iso).toLocaleDateString('fr-FR') : '');
const libelleSuivi = (code) => STATUTS_SUIVI.find((s) => s.code === code)?.label ?? 'Nouveau';

export default function Admin() {
  const { user, loading: authEnCours } = useAuth();
  /* L'habilitation est retenue avec le compte auquel elle se rapporte : c'est
     ce qui permet de savoir si la réponse en mémoire concerne bien la session
     en cours, sans avoir à remettre un état à zéro depuis un effet. */
  const [acces, setAcces] = useState({ pourUser: null, role: null, niveau: null });

  useEffect(() => {
    if (authEnCours || !user) return undefined;

    let vivant = true;
    Promise.all([monRole(), niveauAuthentification()])
      .then(([role, niveau]) => { if (vivant) setAcces({ pourUser: user.id, role, niveau }); })
      .catch(() => { if (vivant) setAcces({ pourUser: user.id, role: null, niveau: null }); });
    return () => { vivant = false; };
  }, [user, authEnCours]);

  const connu = Boolean(user) && acces.pourUser === user.id;

  if (authEnCours || (user && !connu)) {
    return <div className={styles.page}><div className="container"><p className={styles.chargement}>Chargement…</p></div></div>;
  }

  /* Ni message d'erreur ni redirection : pour qui n'est pas habilité, cette
     adresse n'existe pas. */
  if (!connu || !acces.role) return <NotFound />;

  /* Deux conditions, et non une : la session doit être au niveau `aal2`, et
     la vérification doit dater de moins d'une demi-heure. Supabase garderait
     sinon le niveau pendant des jours, ce qui laisserait un écran ouvert sur
     un poste partagé donner accès aux revenus de tout le monde. */
  const ouvert = acces.niveau?.actuel === 'aal2' && verificationFraiche();

  return (
    <div className={styles.page}>
      <div className="container">
        {ouvert
          ? <Console role={acces.role} />
          : (
            <SecondFacteur
              dejaVerifie={acces.niveau?.actuel === 'aal2'}
              onValide={() => {
                marquerVerification();
                setAcces((a) => ({ ...a, niveau: { actuel: 'aal2', requis: 'aal2' } }));
              }}
            />
          )}
      </div>
    </div>
  );
}

/* ─── La console ─────────────────────────────────────────────────────────── */

function Console({ role }) {
  const [liste, setListe] = useState({ chargement: true, candidats: [], erreur: '' });
  const [recherche, setRecherche] = useState('');
  const [filtre, setFiltre] = useState('tous');
  const [tri, setTri] = useState('recent');
  const [ouvert, setOuvert] = useState(null);
  const { chargement, candidats, erreur } = liste;

  /* Le rafraîchissement manuel passe par un compteur plutôt que par un appel
     direct : l'effet reste le seul endroit qui déclenche la requête, et il n'y
     pose aucun état, seuls ses callbacks le font. Le bouton, lui, remet
     l'écran en attente avant d'incrémenter, ce qu'il a le droit de faire
     puisqu'il réagit à un clic. */
  const [demande, setDemande] = useState(0);

  useEffect(() => {
    let vivant = true;
    listerCandidats()
      .then((candidats) => {
        if (!vivant) return;
        setListe({ chargement: false, candidats, erreur: '' });
        tracer('liste');
      })
      .catch((err) => {
        if (vivant) setListe({ chargement: false, candidats: [], erreur: err.message || 'Lecture impossible.' });
      });
    return () => { vivant = false; };
  }, [demande]);

  const rafraichir = () => {
    setListe((l) => ({ ...l, chargement: true, erreur: '' }));
    setDemande((d) => d + 1);
  };

  const visibles = useMemo(() => {
    const motif = recherche.trim().toLowerCase();
    let liste = candidats.filter((c) => {
      if (filtre === 'recueil' && !c.situation_maj) return false;
      if (filtre === 'sans-recueil' && c.situation_maj) return false;
      if (filtre === 'academie' && !c.modules_valides) return false;
      if (filtre.startsWith('suivi:')) {
        const attendu = filtre.slice(6);
        const courant = c.suivi_statut ?? 'nouveau';
        if (attendu === 'a-rappeler') {
          if (!['nouveau', 'contacte'].includes(courant)) return false;
        } else if (courant !== attendu) return false;
      }
      if (!motif) return true;
      return [c.first_name, c.last_name, c.email, c.ville, c.school]
        .some((champ) => String(champ ?? '').toLowerCase().includes(motif));
    });

    const nombre = (x) => Number(x) || 0;
    liste = [...liste].sort((a, b) => {
      if (tri === 'nom') return String(a.last_name ?? '').localeCompare(String(b.last_name ?? ''));
      if (tri === 'revenus') return nombre(b.revenu) - nombre(a.revenu);
      /* Priorité : un dossier rempli et une capacité d'épargne élevée font un
         rendez-vous mieux préparé qu'un dossier vide. */
      if (tri === 'priorite') {
        const score = (c) => {
          const traite = ['client', 'sans_suite'].includes(c.suivi_statut) ? -5000 : 0;
          return traite + (c.situation_maj ? 1000 : 0) + Math.max(0, nombre(c.revenu) - nombre(c.charges));
        };
        return score(b) - score(a);
      }
      return new Date(b.created_at) - new Date(a.created_at);
    });
    return liste;
  }, [candidats, recherche, filtre, tri]);

  const exporter = () => {
    telechargerCsv(
      versCsv(visibles, COLONNES_EXPORT),
      `booster-inscrits-${new Date().toISOString().slice(0, 10)}.csv`,
    );
    tracer('export', { volume: visibles.length });
  };

  if (ouvert) {
    return <Dossier userId={ouvert} onFermer={() => setOuvert(null)} />;
  }

  return (
    <>
      <header className={styles.entete}>
        <div>
          <span className={styles.eyebrow}><ShieldCheck size={14} /> Espace réservé</span>
          <h1 className={styles.titre}>Candidats inscrits</h1>
          <p className={styles.sousTitre}>
            {chargement ? 'Chargement…' : `${visibles.length} sur ${candidats.length} inscrits`}
            {role === 'conseiller' && ' · consultation seule'}
          </p>
        </div>
        <div className={styles.enteteActions}>
          <Button variant="ghost" size="sm" onClick={rafraichir} disabled={chargement}>
            <RefreshCw size={15} /> Rafraîchir
          </Button>
          {/* L'export sort des données personnelles du système : réservé à
              l'administrateur, et tracé dans le journal. */}
          {role === 'admin' && (
            <Button variant="outline" size="sm" onClick={exporter} disabled={!visibles.length}>
              <Download size={15} /> Exporter ({visibles.length})
            </Button>
          )}
        </div>
      </header>

      <div className={styles.barreOutils}>
        <div className={styles.rechercheWrap}>
          <Search size={16} className={styles.rechercheIcone} />
          <input
            className={styles.recherche} value={recherche} placeholder="Nom, email, ville, école…"
            onChange={(e) => setRecherche(e.target.value)} aria-label="Rechercher un candidat"
          />
        </div>
        <select className={styles.select} value={filtre} onChange={(e) => setFiltre(e.target.value)}
          aria-label="Filtrer">
          <option value="tous">Tous les inscrits</option>
          <option value="recueil">Recueil rempli</option>
          <option value="sans-recueil">Recueil vide</option>
          <option value="academie">Académie commencée</option>
          <optgroup label="Suivi">
            {STATUTS_SUIVI.map((s) => (
              <option key={s.code} value={`suivi:${s.code}`}>{s.label}</option>
            ))}
            <option value="suivi:a-rappeler">À traiter (nouveau ou contacté)</option>
          </optgroup>
        </select>
        <select className={styles.select} value={tri} onChange={(e) => setTri(e.target.value)}
          aria-label="Trier">
          <option value="recent">Inscription la plus récente</option>
          <option value="priorite">Priorité d&apos;appel</option>
          <option value="revenus">Revenus décroissants</option>
          <option value="nom">Nom</option>
        </select>
      </div>

      {erreur && <p className={styles.erreur} role="alert">{erreur}</p>}

      {!chargement && !visibles.length && !erreur && (
        <p className={styles.vide}>
          <Users size={18} /> Aucun inscrit ne correspond à cette recherche.
        </p>
      )}

      {!!visibles.length && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Nom</th><th>Suivi</th><th>Contact</th><th>École</th><th>Ville</th>
                <th>Revenus</th><th>Recueil</th><th>Académie</th><th>Inscrit le</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((c) => (
                <tr key={c.id} onClick={() => setOuvert(c.id)} tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter') setOuvert(c.id); }}
                  className={styles.ligne}>
                  <td>
                    <strong>{[c.first_name, c.last_name].filter(Boolean).join(' ') || '—'}</strong>
                  </td>
                  <td>
                    <span className={styles[`suivi_${c.suivi_statut ?? 'nouveau'}`]}>
                      {libelleSuivi(c.suivi_statut)}
                    </span>
                    {c.suivi_note && <span className={styles.cellSecondaire} title={c.suivi_note}>note</span>}
                  </td>
                  <td className={styles.cellContact}>
                    {c.email}
                    {c.phone && <span className={styles.cellSecondaire}>{c.phone}</span>}
                  </td>
                  <td>{c.school || '—'}</td>
                  <td>{c.ville || '—'}</td>
                  <td>{c.revenu ? formatCurrency(c.revenu) : '—'}</td>
                  <td>
                    <span className={c.situation_maj ? styles.pastilleOk : styles.pastilleVide}>
                      {c.situation_maj ? 'rempli' : 'vide'}
                    </span>
                  </td>
                  <td>{c.modules_valides || 0}</td>
                  <td>{dateCourte(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className={styles.mentionJournal}>
        <ArrowLeft size={13} style={{ transform: 'rotate(90deg)' }} />
        Chaque consultation de dossier et chaque export est enregistré dans le journal
        d&apos;accès, avec son auteur et sa date.
      </p>
    </>
  );
}
