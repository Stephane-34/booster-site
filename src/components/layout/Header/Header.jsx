import { useState, useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X, Lock, LogOut, ShieldCheck } from 'lucide-react';
import clsx from 'clsx';
import Button from '../../ui/Button/Button';
import Modal from '../../ui/Modal/Modal';
import AuthForm from '../../sections/AuthForm/AuthForm';
import { useAuth } from '../../../contexts/auth';
import styles from './Header.module.css';

/* cta: true → texte vert (Investir, Académie)
   protected: true → onglet verrouillé tant que l'utilisateur n'est pas connecté */
const NAV_LINKS = [
  { label: 'Accueil',  to: '/',         cta: false, protected: false },
  { label: 'Investir', to: '/investir', cta: true,  protected: true  },
  { label: 'Académie', to: '/academie', cta: true,  protected: true  },
  { label: 'Ma situation', to: '/ma-situation', cta: false, protected: true },
];

export default function Header() {
  const { isAuthenticated, firstName, signOut, user } = useAuth();

  /* Le lien vers le back-office n'apparaît que pour les habilités. Ce n'est
     pas une protection : quiconque tape l'adresse arrive sur la page, qui se
     défend elle-même, et les données restent verrouillées par la base. C'est
     un confort, pour éviter de retaper l'adresse à chaque fois. */
  const [habilite, setHabilite] = useState({ pourUser: null, oui: false });

  const [scrolled, setScrolled]   = useState(false);
  const [menuOpen, setMenuOpen]   = useState(false);
  const [authModal, setAuthModal] = useState(false);
  const [authTab, setAuthTab]     = useState('login');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  /* Event global : permet à RequireAuth (ou n'importe quel composant) d'ouvrir le modal de connexion. */
  useEffect(() => {
    const handler = (e) => {
      setAuthTab(e?.detail?.tab === 'signup' ? 'signup' : 'login');
      setAuthModal(true);
    };
    window.addEventListener('open-auth-modal', handler);
    return () => window.removeEventListener('open-auth-modal', handler);
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    let vivant = true;
    /* Chargé à la demande : le service du back-office ne doit pas peser sur
       le premier affichage d'un visiteur ordinaire. */
    import('../../../services/backoffice')
      .then(({ monRole }) => monRole())
      .then((role) => { if (vivant) setHabilite({ pourUser: user.id, oui: Boolean(role) }); })
      .catch(() => { if (vivant) setHabilite({ pourUser: user.id, oui: false }); });
    return () => { vivant = false; };
  }, [user]);

  const montrerAdmin = Boolean(user) && habilite.pourUser === user.id && habilite.oui;

  const closeMenu = () => setMenuOpen(false);

  const openLogin = () => {
    setAuthTab('login');
    setAuthModal(true);
    setMenuOpen(false);
  };

  const handleLockedClick = (e) => {
    e.preventDefault();
    openLogin();
  };

  return (
    <>
      <header className={clsx(styles.header, scrolled && styles.scrolled)}>
        <div className={`container ${styles.inner}`}>
          {/* Logo */}
          <Link to="/" className={styles.logo} onClick={closeMenu}>
            {/* Décorative : le nom « Booster » est déjà porté par le texte adjacent. */}
            <img src="/logo-rocket.png" className={styles.logoImg} alt="" width="120" height="120" />
            <span className={styles.logoText}>Booster</span>
          </Link>

          {/* Navigation desktop */}
          <nav className={styles.nav} aria-label="Navigation principale">
            {NAV_LINKS.map(({ label, to, cta, protected: isProtected }) => {
              const locked = isProtected && !isAuthenticated;

              if (locked) {
                /* Rendu comme un bouton qui ouvre le modal - pas une NavLink, pour éviter la navigation */
                return (
                  <button
                    key={to}
                    type="button"
                    className={clsx(styles.navLinkInvest, styles.navLinkLocked)}
                    onClick={handleLockedClick}
                    aria-label={`${label} - connexion requise`}
                  >
                    {label}
                    <Lock size={12} className={styles.lockIcon} />
                  </button>
                );
              }

              return (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) =>
                    cta
                      ? clsx(styles.navLinkInvest, isActive && styles.navLinkInvestActive)
                      : clsx(styles.navLink, isActive && styles.navLinkActive)
                  }
                >
                  {label}
                </NavLink>
              );
            })}
          </nav>

          {/* Actions - état connecté ou non */}
          <div className={styles.actions}>
            {isAuthenticated ? (
              <>
                {montrerAdmin && (
                  <Link to="/admin" className={styles.adminLink} onClick={closeMenu}>
                    <ShieldCheck size={14} /> Back-office
                  </Link>
                )}
                <Link to="/profil" className={styles.greeting} onClick={closeMenu}>
                  Bonjour{' '}<span className={styles.greetingName}>{firstName || 'toi'}</span>
                </Link>
                <Button variant="ghost" size="sm" onClick={signOut}>
                  <LogOut size={14} />
                  Déconnexion
                </Button>
              </>
            ) : (
              <Button variant="ghost" size="sm" onClick={openLogin}>
                Connexion
              </Button>
            )}
          </div>

          {/* Burger mobile */}
          <button
            className={styles.burger}
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {/* Menu mobile */}
        {menuOpen && (
          <div className={styles.mobileMenu}>
            <nav>
              {NAV_LINKS.map(({ label, to, cta, protected: isProtected }) => {
                const locked = isProtected && !isAuthenticated;

                if (locked) {
                  return (
                    <button
                      key={to}
                      type="button"
                      className={clsx(styles.mobileNavLink, styles.mobileNavLinkInvest, styles.navLinkLocked)}
                      onClick={handleLockedClick}
                    >
                      {label}
                      <Lock size={14} className={styles.lockIcon} />
                    </button>
                  );
                }

                return (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === '/'}
                    className={clsx(
                      styles.mobileNavLink,
                      cta && styles.mobileNavLinkInvest,
                    )}
                    onClick={closeMenu}
                  >
                    {label}
                  </NavLink>
                );
              })}
            </nav>
            <div className={styles.mobileActions}>
              {isAuthenticated ? (
                <>
                  {montrerAdmin && (
                    <Link to="/admin" className={styles.adminLink} onClick={closeMenu}>
                      <ShieldCheck size={14} /> Back-office
                    </Link>
                  )}
                  <Link to="/profil" className={styles.greeting} onClick={closeMenu}>
                    Bonjour{' '}<span className={styles.greetingName}>{firstName || 'toi'}</span>
                  </Link>
                  <Button variant="outline" size="md" onClick={signOut} className={styles.mobileBtn}>
                    <LogOut size={16} />
                    Déconnexion
                  </Button>
                </>
              ) : (
                <Button variant="outline" size="md" onClick={openLogin} className={styles.mobileBtn}>
                  Connexion
                </Button>
              )}
            </div>
          </div>
        )}
      </header>

      <Modal
        isOpen={authModal}
        onClose={() => setAuthModal(false)}
        title={authTab === 'signup' ? 'Créer mon compte gratuit' : 'Connexion'}
      >
        <AuthForm
          defaultTab={authTab}
          onTabChange={setAuthTab}
          onSuccess={() => setAuthModal(false)}
        />
      </Modal>
    </>
  );
}
