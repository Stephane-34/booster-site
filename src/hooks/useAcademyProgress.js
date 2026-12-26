import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/auth';
import { fetchAcademyResults, upsertAcademyResult } from '../services/supabase';

/* Progression Académie de l'utilisateur connecté.
   Retourne :
   - `userStart`   : date d'inscription (auth.users.created_at) → base du calcul du jour X
   - `completed`   : dict indexé par module_id, forme identique à celle utilisée
                     par les composants UI (score, total, details, title, theme,
                     completedAt, timestamp)
   - `loading`     : true tant qu'on hydrate depuis Supabase
   - `saveResult`  : (day, answersByIndex) → upsert le résultat + met à jour le state
                     local en optimistic pour que l'UI répondre immédiatement.

   Choix : on garde `timestamp` (ms) dans le state, dérivé de `completed_at`,
   pour ne rien changer aux consommateurs (moyenne mobile, tri, etc.) qui
   comparaient déjà des ms. */

const toStateEntry = (row) => ({
  score:       row.score,
  total:       row.total,
  details:     row.details,
  title:       row.title,
  theme:       row.theme,
  completedAt: new Date(row.completed_at).toLocaleDateString('fr-FR'),
  timestamp:   new Date(row.completed_at).getTime(),
});

export function useAcademyProgress() {
  const { user, profile } = useAuth();

  /* Un seul état, qui retient AUSSI à quel compte les résultats appartiennent.
     C'est ce qui permet de déduire l'état de chargement au lieu de le poser :
     tant que les résultats en mémoire ne sont pas ceux de l'utilisateur
     courant, c'est que le chargement est en cours. Sans cela il fallait un
     `setLoading(true)` en tête d'effet, qui déclenche un rendu de plus à
     chaque montage. */
  const [resultats, setResultats] = useState({ pourUser: null, modules: {} });

  /* userStart = profile.academy_start_date (distinct de auth.users.created_at).
     Cette colonne existe pour pouvoir décaler artificiellement le début d'un
     user (backfill des anciens comptes à -14 mois → tout débloqué, ou boost
     promo -1 semaine, ou reset ponctuel) sans toucher à la table auth.

     Repli figé au montage tant que le profil n'est pas chargé : le parcours
     doit afficher un jour 1 stable, pas une date qui avance sous les pieds du
     calcul. */
  const [maintenant] = useState(() => Date.now());
  const userStart = profile?.academy_start_date
    ? new Date(profile.academy_start_date).getTime()
    : maintenant;

  useEffect(() => {
    let alive = true;

    /* Sans utilisateur il n'y a rien à charger : les dérivations plus bas
       renvoient déjà l'état vide. */
    if (!user) return undefined;

    fetchAcademyResults(user.id)
      .then((rows) => {
        if (!alive) return;
        const modules = {};
        for (const row of rows) modules[row.module_id] = toStateEntry(row);
        setResultats({ pourUser: user.id, modules });
      })
      .catch((err) => {
        /* En cas d'erreur (RLS, réseau) on part sur un état vide plutôt que de
           bloquer l'UI. Le user pourra retenter en refaisant un quiz. */
        console.error('[Academy] fetchAcademyResults', err);
        if (alive) setResultats({ pourUser: user.id, modules: {} });
      });

    return () => { alive = false; };
  }, [user]);

  const aJour = Boolean(user) && resultats.pourUser === user.id;
  const completed = aJour ? resultats.modules : {};
  const loading = Boolean(user) && !aJour;

  /* Enregistre le résultat d'un module.
     `day` = objet issu de WEEKS[weekN] ; `answersByIndex` = { [qIdx]: optionIdx }. */
  const saveResult = useCallback(async (day, answersByIndex) => {
    if (!user) return;

    let score = 0;
    const details = day.questions.map((q, i) => {
      const ok = answersByIndex[i] === q.correct;
      if (ok) score++;
      return {
        question:      q.q,
        userAnswer:    q.options[answersByIndex[i]],
        correctAnswer: q.options[q.correct],
        isCorrect:     ok,
        rationale:     q.rationale,
      };
    });

    const payload = {
      moduleId: day.id,
      score,
      total: day.questions.length,
      details,
      title: day.title,
      theme: day.theme,
    };

    /* Optimistic update : on met le state à jour avant l'aller-retour réseau
       pour que le récap s'affiche instantanément. */
    const now = Date.now();
    setResultats((etat) => ({
      pourUser: user.id,
      modules: {
        ...etat.modules,
        [day.id]: {
          ...payload,
          completedAt: new Date(now).toLocaleDateString('fr-FR'),
          timestamp:   now,
        },
      },
    }));

    try {
      const row = await upsertAcademyResult(user.id, payload);
      if (row) {
        /* On resynchronise avec la valeur serveur (le completed_at officiel
           est celui retourné par Supabase, pas le now() local). */
        setResultats((etat) => ({
          pourUser: user.id,
          modules: { ...etat.modules, [day.id]: toStateEntry(row) },
        }));
      }
    } catch (err) {
      console.error('[Academy] upsertAcademyResult', err);
      /* On garde l'optimistic pour ne pas déstabiliser l'UI, mais l'erreur
         reste tracée en console. Un retry manuel (refaire le quiz) réessaiera. */
    }
  }, [user]);

  return { userStart, completed, loading, saveResult };
}
