/* Second facteur du back-office : inscription d'un appareil, puis
 * vérification à chaque ouverture de session.
 *
 * Ce n'est pas un contrôle d'affichage. Tant que le code à six chiffres n'a
 * pas été présenté, la session reste au niveau `aal1` et les politiques SQL
 * refusent toute donnée : passer outre cet écran, par exemple en appelant
 * l'API depuis la console du navigateur, ne donnerait rien.
 */

import { useEffect, useState } from 'react';
import { ShieldCheck, KeyRound, Smartphone } from 'lucide-react';
import Button from '../../components/ui/Button/Button';
import { facteursInscrits, inscrireFacteur, confirmerFacteur } from '../../services/backoffice';
import styles from './Admin.module.css';

/* `dejaVerifie` : la session est au bon niveau mais la vérification a vieilli.
   Le message change, car redemander « protège ton accès » à quelqu'un qui a
   déjà tout configuré serait incompréhensible. */
export default function SecondFacteur({ onValide, dejaVerifie = false }) {
  /* 'chargement' → 'inscription' (aucun appareil connu) → 'verification' */
  const [etape, setEtape] = useState('chargement');
  const [facteur, setFacteur] = useState(null);
  const [enrolement, setEnrolement] = useState(null);
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState('');
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    let vivant = true;
    facteursInscrits()
      .then((liste) => {
        if (!vivant) return;
        /* Un facteur resté « non vérifié » vient d'une inscription abandonnée
           en cours de route : on repart d'une inscription propre. */
        const actif = liste.find((f) => f.status === 'verified');
        if (actif) {
          setFacteur(actif);
          setEtape('verification');
        } else {
          setEtape('inscription');
        }
      })
      .catch((err) => {
        if (vivant) { setErreur(err.message || 'Impossible de lire tes appareils.'); setEtape('inscription'); }
      });
    return () => { vivant = false; };
  }, []);

  const demarrerInscription = async () => {
    setOccupe(true);
    setErreur('');
    try {
      setEnrolement(await inscrireFacteur());
    } catch (err) {
      setErreur(err.message || "L'inscription a échoué.");
    } finally {
      setOccupe(false);
    }
  };

  const valider = async (e) => {
    e.preventDefault();
    setOccupe(true);
    setErreur('');
    try {
      await confirmerFacteur(enrolement?.factorId ?? facteur.id, code);
      onValide();
    } catch (err) {
      setErreur(err.message || 'Code refusé. Vérifie l’heure de ton téléphone et réessaie.');
      setCode('');
    } finally {
      setOccupe(false);
    }
  };

  if (etape === 'chargement') {
    return <p className={styles.chargement}>Vérification de tes appareils…</p>;
  }

  return (
    <div className={styles.facteurCarte}>
      <div className={styles.facteurIcone}>
        {etape === 'verification' ? <KeyRound size={24} /> : <Smartphone size={24} />}
      </div>

      {etape === 'verification' ? (
        <>
          <h1 className={styles.facteurTitre}>
            {dejaVerifie ? 'Reprends la main' : 'Code de vérification'}
          </h1>
          <p className={styles.facteurTexte}>
            {dejaVerifie
              ? "Le back-office redemande ton code après une demi-heure sans activité, pour qu'un écran resté ouvert ne donne pas accès aux dossiers."
              : "Ouvre ton application d'authentification et saisis le code à six chiffres affiché pour Booster."}
          </p>
        </>
      ) : !enrolement ? (
        <>
          <h1 className={styles.facteurTitre}>Protège ton accès</h1>
          <p className={styles.facteurTexte}>
            Le back-office donne accès aux données personnelles des inscrits. Il demande
            donc un second facteur, en plus de ton mot de passe : une application
            d&apos;authentification sur ton téléphone, qui affiche un code renouvelé toutes
            les trente secondes. Google Authenticator, Authy ou le trousseau de ton
            téléphone font l&apos;affaire.
          </p>
          <Button variant="primary" size="md" onClick={demarrerInscription} loading={occupe}>
            <ShieldCheck size={16} /> Inscrire mon appareil
          </Button>
        </>
      ) : (
        <>
          <h1 className={styles.facteurTitre}>Scanne ce code</h1>
          <p className={styles.facteurTexte}>
            Avec ton application d&apos;authentification, puis saisis le code à six chiffres
            qu&apos;elle affiche pour confirmer.
          </p>
          {enrolement.qr && (
            <img src={enrolement.qr} alt="QR code à scanner avec ton application d'authentification"
              className={styles.facteurQr} />
          )}
          {enrolement.secret && (
            <p className={styles.facteurSecret}>
              Pas d&apos;appareil photo ? Saisis cette clé à la main :
              <code>{enrolement.secret}</code>
            </p>
          )}
        </>
      )}

      {(etape === 'verification' || enrolement) && (
        <form onSubmit={valider} className={styles.facteurForm}>
          <label htmlFor="code-mfa" className={styles.facteurLabel}>Code à six chiffres</label>
          <input
            id="code-mfa" className={styles.facteurInput}
            value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric" autoComplete="one-time-code" placeholder="000000"
            maxLength={6} autoFocus
          />
          <Button variant="primary" size="md" type="submit" loading={occupe} disabled={code.length < 6}>
            Valider
          </Button>
        </form>
      )}

      {erreur && <p className={styles.erreur} role="alert">{erreur}</p>}
    </div>
  );
}
