import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect, lazy, Suspense } from 'react';
import { AuthProvider } from './contexts/AuthContext';
import RequireAuth from './components/RequireAuth';
import Header from './components/layout/Header/Header';
import Footer from './components/layout/Footer/Footer';
import CookieBanner from './components/layout/CookieBanner/CookieBanner';
import Home from './pages/Home';

/* Home reste en import statique : c'est la page d'atterrissage, elle doit
   s'afficher sans aller-retour réseau supplémentaire.

   Tout le reste est chargé à la demande. L'Académie à elle seule pèse ~150 Ko
   de source (corpus de quiz inclus) et se trouve derrière RequireAuth : sans
   découpage, chaque visiteur non connecté la téléchargeait quand même. */
const Investir         = lazy(() => import('./pages/Investir'));
const Academy          = lazy(() => import('./pages/Academy'));
const Profile          = lazy(() => import('./pages/Profile'));
const MaSituation      = lazy(() => import('./pages/MaSituation'));
const TonProjet        = lazy(() => import('./pages/TonProjet'));
const MentionsLegales  = lazy(() => import('./pages/Legal/MentionsLegales'));
const CGU              = lazy(() => import('./pages/Legal/CGU'));
const Confidentialite  = lazy(() => import('./pages/Legal/Confidentialite'));
const EmailConfirmed   = lazy(() => import('./pages/EmailConfirmed'));
const ResetPassword    = lazy(() => import('./pages/ResetPassword'));
const NotFound         = lazy(() => import('./pages/NotFound'));
const Contact          = lazy(() => import('./pages/Contact'));
/* Le back-office est chargé à la demande comme le reste, ce qui a ici un
   intérêt de plus : son code ne part jamais chez un visiteur ordinaire. */
const Admin            = lazy(() => import('./pages/Admin'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

/* Réserve la hauteur d'un écran pendant le chargement d'une route pour que le
   footer ne remonte pas brutalement (évite un décalage de mise en page). */
function RouteFallback() {
  return <div style={{ minHeight: '60vh' }} aria-busy="true" aria-live="polite" />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ScrollToTop />
        {/* Premier élément focusable de la page - voir .skip-link dans global.css */}
        <a href="#contenu" className="skip-link">Aller au contenu principal</a>
        <Header />
        <main id="contenu" tabIndex={-1}>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              {/* /investir reste ouverte aux visiteurs : c'est la page qui explique
                  l'offre, la fermer revenait à demander un compte avant d'avoir dit
                  à quoi il sert. Seule la prise de rendez-vous exige un compte, et
                  elle se verrouille d'elle-même dans le bloc d'agenda.
                  /academie, /dashboard, /profil : login par défaut (l'utilisateur
                  est censé déjà avoir un compte, il revient s'identifier). */}
              <Route path="/investir" element={<Investir />} />
              <Route path="/academie" element={<RequireAuth defaultTab="login"><Academy /></RequireAuth>} />
              {/* Dashboard retiré avant le lancement : la page affichait un
                  portefeuille entièrement codé en dur (12 840 €, 8,2 % de
                  performance, un historique de versements fictif) sans aucune
                  mention de son caractère fictif — inacceptable sur un site
                  financier. Redirigée plutôt que supprimée, pour ne pas casser
                  un signet ou un lien existant. */}
              <Route path="/dashboard" element={<Navigate to="/academie" replace />} />
              <Route path="/profil" element={<RequireAuth defaultTab="login"><Profile /></RequireAuth>} />
              {/* Recueil « Ma situation » : derrière authentification, comme
                  toute page qui manipule des données personnelles. */}
              <Route path="/ma-situation" element={<RequireAuth defaultTab="login"><MaSituation /></RequireAuth>} />
              {/* Redirige les anciens liens /ton-projet vers /investir - à conserver tant que des partages externes peuvent pointer cette URL */}
              <Route path="/ton-projet" element={<TonProjet />} />
              <Route path="/mentions-legales" element={<MentionsLegales />} />
              <Route path="/cgu" element={<CGU />} />
              <Route path="/confidentialite" element={<Confidentialite />} />
              <Route path="/email-confirmed" element={<EmailConfirmed />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/contact" element={<Contact />} />
              {/* Back-office. Pas de RequireAuth : la page décide elle-même,
                  et affiche « introuvable » à qui n'est pas habilité plutôt
                  qu'un refus, qui confirmerait son existence. Ce qui protège
                  réellement les données reste les politiques SQL, qui exigent
                  l'habilitation ET le second facteur. */}
              <Route path="/admin" element={<Admin />} />
              {/* Attrape-tout : le rewrite Vercel sert index.html pour toute
                  URL inconnue, sans quoi une adresse erronée afficherait la
                  page d'accueil sans le dire. */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </main>
        <Footer />
        <CookieBanner />
      </AuthProvider>
    </BrowserRouter>
  );
}
