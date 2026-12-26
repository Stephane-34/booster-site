import { useState } from 'react';
import { Cookie, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../../ui/Button/Button';
import { getCookieConsent, setCookieConsent } from '../../../utils/cookieConsent';
import styles from './CookieBanner.module.css';

export default function CookieBanner() {
  /* Le choix déjà fait est lu une fois, à la création de l'état : le bandeau
     n'a pas à réapparaître ni à se rejouer au fil des rendus. */
  const [visible, setVisible] = useState(() => !getCookieConsent());

  const persist = (valeur) => {
    setCookieConsent(valeur);
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div role="dialog" aria-live="polite" aria-label="Consentement cookies" className={styles.banner}>
      <div className={styles.icon}>
        <Cookie size={22} />
      </div>
      <div className={styles.content}>
        <p className={styles.title}>Cookies & vie privée</p>
        <p className={styles.text}>
          Booster utilise des cookies essentiels au fonctionnement du site (session,
          préférences). Certaines fonctions optionnelles (calendrier de RDV HubSpot)
          peuvent déposer des cookies tiers. Tu peux les refuser sans impacter
          ton expérience.
          {' '}
          <Link to="/confidentialite" className={styles.link}>En savoir plus</Link>.
        </p>
      </div>
      <div className={styles.actions}>
        <Button variant="ghost" size="sm" onClick={() => persist('essential')}>
          Refuser les cookies tiers
        </Button>
        <Button variant="primary" size="sm" onClick={() => persist('accepted')}>
          Tout accepter
        </Button>
        <button
          type="button"
          onClick={() => persist('essential')}
          className={styles.closeBtn}
          aria-label="Fermer la bannière (équivaut à refuser les cookies tiers)"
        >
          <X size={18} />
        </button>
      </div>
    </div>
  );
}
