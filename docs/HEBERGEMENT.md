# Hébergement en ligne : base de données + site

Tout est prêt côté code. Il manque seulement vos comptes et deux clés publiques.

## Fichiers préparés
- `app/supabase/migrations/202612190001_planning.sql` : toutes les tables, les rôles et la sécurité (RLS). À coller une seule fois dans Supabase.
- `app/supabase/initial-data.json` : le planning actuel (19 commandes, 24 opérations, équipes du fichier V2). Il sert de point de départ en ligne. Il ne contient aucun secret.
- `app/scripts/bootstrap.mjs` : crée l'organisation, votre profil Direction et charge le JSON.
- `app/.env.example` : modèle du fichier `.env.local`.

## Étapes
1. **Supabase** : créer un projet sur supabase.com (région proche, par exemple Paris).
2. **SQL** : Supabase → SQL Editor → coller le contenu de `202612190001_planning.sql` → Run.
3. **Utilisateur** : Authentication → Users → Add user (votre e-mail + mot de passe). Copier son **UUID**.
4. **Initialiser** (PowerShell, dossier `app`) :
   ```powershell
   $env:SUPABASE_URL="https://xxxx.supabase.co"
   $env:SUPABASE_SERVICE_ROLE_KEY="<clé service_role>"
   $env:MYC_AUTH_USER_ID="<UUID de l'étape 3>"
   $env:MYC_INITIAL_DATA_FILE="supabase/initial-data.json"
   node scripts/bootstrap.mjs
   ```
   La clé `service_role` reste dans cette fenêtre PowerShell. Ne l'écrivez dans aucun fichier.
5. **`app/.env.local`** : renseigner uniquement
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=<clé anon / publishable>
   ```
   (les lignes `VITE_QOS_*` existantes restent.)
6. `npm run dev` : la bannière DÉMONSTRATION disparaît et une connexion est demandée.
7. **Site en ligne** (Cloudflare Pages) : racine `app`, build `npm ci && npm run build`, sortie `dist`, Node 24, mêmes variables `VITE_*`. Ajouter l'URL du site dans Supabase → Authentication → URL Configuration.

## Rôles
`direction` valide les versions ; `planification` et `it` modifient les brouillons ; `production` saisit le réalisé ; `rh` saisit l'effectif. Les autres profils s'ajoutent dans la table `plany_profiles`.

## Régénérer le JSON de départ
Si le modèle local change : dans `app`, lancer le test d'export utilisé pour créer `initial-data.json` (le fichier est la sortie de `restore(fresh(),true).data`).

## Limites
- Le bootstrap refuse d'écraser un planning déjà présent.
- Le réalisé QOS du bilan est lu directement depuis le navigateur ; le cron `qos-sync` est optionnel.
