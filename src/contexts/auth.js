/* Contexte d'authentification et son accesseur.
 *
 * Séparés du composant AuthProvider pour une raison de confort de
 * développement : un fichier qui exporte à la fois un composant et des
 * fonctions casse le rafraîchissement à chaud de Vite, qui ne sait plus quoi
 * remonter. Le provider vit donc dans AuthContext.jsx, le contexte et le hook
 * ici, et les pages importent ce fichier.
 */

import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth doit être utilisé dans un AuthProvider');
  }
  return ctx;
}
