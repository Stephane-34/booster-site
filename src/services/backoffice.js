/* Requêtes du back-office.
 *
 * Tenues à l'écart de services/supabase.js pour deux raisons. La première est
 * de lecture : ce fichier est le seul endroit du projet qui interroge les
 * données d'autres personnes, et il doit se relire d'un bloc. La seconde est
 * de poids : il n'est chargé que par la page d'administration, donc jamais
 * téléchargé par les visiteurs ordinaires.
 *
 * Aucune de ces fonctions ne porte la sécurité. Ce qui protège réellement les
 * données, ce sont les politiques SQL de la migration 20261226000001 : sans
 * habilitation ET sans second facteur présenté, Postgres renvoie zéro ligne,
 * quelle que soit la requête envoyée depuis le navigateur.
 */

import { supabase } from './supabase';

/* ─── Habilitation ───────────────────────────────────────────────────────── */

/* Renvoie le rôle de l'utilisateur courant, ou null s'il n'est pas habilité.
   La politique de lecture sur app_admins ne laisse voir que sa propre ligne :
   un curieux qui appellerait cette fonction depuis sa console n'apprendrait
   rien d'autre que ce qu'il sait déjà de lui-même. */
export async function monRole() {
  const { data, error } = await supabase
    .from('app_admins')
    .select('role')
    .maybeSingle();

  if (error) return null;
  return data?.role ?? null;
}

/* Niveau d'authentification de la session en cours. `aal2` signifie qu'un
   second facteur a été présenté. Utilisé par l'interface pour afficher
   l'écran de vérification au bon moment ; la base, elle, vérifie de son
   côté. */
export async function niveauAuthentification() {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) return { actuel: 'aal1', requis: 'aal1' };
  return { actuel: data?.currentLevel ?? 'aal1', requis: data?.nextLevel ?? 'aal1' };
}

/* ─── Second facteur ─────────────────────────────────────────────────────── */

export async function facteursInscrits() {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw error;
  return data?.totp ?? [];
}

/* Première étape de l'enrôlement : Supabase renvoie un QR code à scanner avec
   une application d'authentification, et un secret de repli à saisir à la
   main si l'appareil photo n'est pas disponible. */
export async function inscrireFacteur(nom = 'Back-office Booster') {
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: nom,
  });
  if (error) throw error;
  return {
    factorId: data.id,
    qr: data.totp?.qr_code,
    secret: data.totp?.secret,
  };
}

/* Seconde étape : le code à six chiffres affiché par l'application confirme
   que l'appareil est bien celui qui a scanné le QR code. */
export async function confirmerFacteur(factorId, code) {
  const { data: defi, error: erreurDefi } = await supabase.auth.mfa.challenge({ factorId });
  if (erreurDefi) throw erreurDefi;

  const { error } = await supabase.auth.mfa.verify({
    factorId,
    challengeId: defi.id,
    code: String(code).replace(/\s/g, ''),
  });
  if (error) throw error;
}

/* Vérification à l'ouverture d'une session : même mécanique, sur un facteur
   déjà inscrit. C'est elle qui fait passer la session en `aal2`, et donc qui
   ouvre réellement l'accès aux données. */
export async function verifierFacteur(factorId, code) {
  return confirmerFacteur(factorId, code);
}

export async function retirerFacteur(factorId) {
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) throw error;
}

/* ─── Journal ────────────────────────────────────────────────────────────── */

/* Trace une consultation ou un export. Volontairement silencieuse en cas
   d'échec : un journal qui tombe ne doit pas empêcher un conseiller de
   travailler, et l'anomalie se verra à la relecture du journal, qui présentera
   un trou. */
export async function tracer(action, { cibleId = null, volume = null } = {}) {
  const { data } = await supabase.auth.getUser();
  const adminId = data?.user?.id;
  if (!adminId) return;

  await supabase
    .from('admin_access_log')
    .insert({ admin_id: adminId, action, cible_id: cibleId, volume })
    .then(({ error }) => {
      if (error) console.error('[back-office] journal', error);
    });
}

export async function lireJournal(limite = 200) {
  const { data, error } = await supabase
    .from('admin_access_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limite);

  if (error) throw error;
  return data ?? [];
}

/* ─── Candidats ──────────────────────────────────────────────────────────── */

/* Les deux lectures passent par des fonctions SQL plutôt que par des requêtes
   sur les tables, pour une raison concrète : l'adresse email vit dans
   `auth.users`, que l'API n'expose pas. Ces fonctions portent leur propre
   contrôle d'accès (habilitation et second facteur) et lèvent une erreur
   plutôt que de renvoyer une liste vide, ce qui évite de confondre « aucun
   inscrit » et « accès refusé ». */

export async function listerCandidats() {
  const { data, error } = await supabase.rpc('backoffice_candidats');
  if (error) throw error;
  return data ?? [];
}

export async function chargerDossier(userId) {
  const { data, error } = await supabase.rpc('backoffice_dossier', { cible: userId });
  if (error) throw error;
  return data ?? null;
}
