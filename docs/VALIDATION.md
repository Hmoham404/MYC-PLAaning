# Validation de la livraison du 19 décembre 2026

## Contrôles réussis

La version précédente comptait 35 tests applicatifs. La vue du classeur ajoute six tests du moteur de formules et un test de saisie directe, soit **42 tests**, cinq fichiers.

Les 6 032 résultats numériques de formules sont comparés à ceux du véritable fichier ODS (tolérance numérique 10⁻⁷). La formule Q18 cassée reste identifiée. Le test d’interface change directement Q6, contrôle instantanément Q7, Q23 et Q17, puis restaure les valeurs exactes d’origine.

La planification hebdomadaire ajoute huit tests : semaine ISO complète, modification d’équipes/capacité, MOD limitée aux jours concernés et indépendante des coefficients globaux, redistribution d’un objectif sous plafond de trois équipes, activation anticipée d’AROMA, coexistence des MOD de plusieurs produits, validation des entrées et clic réel sur S52 avec annulation de la simulation. Le total est de **50 tests applicatifs**, sept fichiers.

- 18 cas métier du cahier des charges, plus cycles de gamme, transfert de trois jours, plafonds de compétences et absence de mutation des données sources.
- Réceptions qui évitent une fabrication inutile, réservation physique des produits finis jusqu’à leur ETD, distinction marge/retard, consommation des rebuts déclarés.
- Import du véritable classeur ODS fourni, détection de Q18, conservation des données sources et absence de formule exécutée.
- Export Excel numérique avec filtrage des commandes et statut explicite.
- Tests React dans jsdom : affichage de la page, création d’une commande, fermeture, annulation/rétablissement, retour à la référence, modification de gamme et sauvegarde/rechargement de plusieurs scénarios.

`node scripts/test-database.mjs` : **13 contrôles PostgreSQL réussis**.

La migration est réellement exécutée dans PGlite. Vérifications d’isolation multi-organisation, sauvegarde autorisée, rejet d’une révision périmée, impossibilité d’auto-promotion du rôle, droits limités Production et RH, validation réservée à la Direction, import QOS réservé au service, idempotence des relevés et archivage d’une version.

`npm run build` : vérification TypeScript et compilation Vite de production. Le résultat se trouve dans `app/dist`.

Le serveur de développement a renvoyé HTTP 200 sur la page principale.

## Contrôles restant à effectuer

Le service de navigation automatisée et le canal d’applications natives sont indisponibles dans la session : aucune capture finale du navigateur n’a pu être obtenue. Les tests React vérifient les interactions, sans prouver les dimensions ou la lisibilité à 1366/1600/1920 pixels. Une recette visuelle sur ces résolutions et tablette reste nécessaire.

Les exports PDF/PNG sont implémentés, mais leur rendu final n’a pas été validé visuellement dans un navigateur. L’Excel est contrôlé en mémoire ; les téléchargements réels dépendent des permissions du navigateur.

Aucun projet Supabase ou compte Cloudflare n’a été fourni. Les migrations/RLS sont testées localement ; l’authentification contre un service Supabase réel, l’Edge Function déployée, le cron et le déploiement Pages restent à configurer et tester dans ces environnements.

L’intégration QOS ne peut pas être réceptionnée sans son contrat API autorisé et les conventions de références/postes. Le connecteur normalisé et l’import de secours sont livrés, sans prétendre qu’une synchronisation réelle a eu lieu.

Les hypothèses, limites algorithmiques et fonctionnalités avancées non encore implémentées sont décrites explicitement dans le README et les documents métier. La réussite des tests n’est pas une certification d’aptitude au pilotage physique de l’usine.
