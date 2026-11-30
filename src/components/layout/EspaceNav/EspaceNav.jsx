/* Menu de l'espace personnel : bascule entre le recueil « Ma situation » et
 * les informations de compte.
 *
 * Les deux pages existaient séparément, sans lien de l'une à l'autre : on
 * atteignait le profil en cliquant « Bonjour X » dans l'en-tête, et « Ma
 * situation » par le menu principal, sans jamais savoir que les deux formaient
 * un même espace. Ce menu les réunit : quel que soit le point d'entrée, l'autre
 * onglet est à un clic.
 *
 * Deux routes distinctes plutôt qu'un onglet interne à une seule page : les
 * liens /profil existants continuent de fonctionner, et chaque vue garde une
 * URL qu'on peut partager ou mettre en favori.
 */

import { NavLink } from 'react-router-dom';
import { ClipboardList, UserCog } from 'lucide-react';
import styles from './EspaceNav.module.css';

const ONGLETS = [
  { to: '/ma-situation', label: 'Ma situation',      icon: ClipboardList },
  { to: '/profil',       label: 'Mes informations',  icon: UserCog },
];

export default function EspaceNav() {
  return (
    <nav className={styles.nav} aria-label="Mon espace">
      {ONGLETS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) => [styles.onglet, isActive ? styles.actif : ''].join(' ')}
        >
          <Icon size={16} />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
