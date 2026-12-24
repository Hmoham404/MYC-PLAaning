# MYC PRODUCTION PLANNING

Application React/TypeScript de planification industrielle en français, utilisable localement sans Supabase. Le projet est dans `app/`. Le classeur et les documents d’origine restent inchangés.

## Trois espaces de travail

L’application s’ouvre directement sur le **planning mensuel avec simulation**, avec les vues Mois / Trimestre / Année et la sélection de plusieurs produits. Le planning de travail et ses simulations sont conservés dans ce navigateur ; les règles hebdomadaires restent celles du scénario courant au rechargement.

Le bouton **Commandes / Règles** ouvre une fenêtre au-dessus du planning : commandes, inventaire initial, gammes, ressources, réceptions et calendrier. **Générer le planning** applique ces changements et ferme la fenêtre. Fermer ou Échap conserve le planning affiché. Les écrans d’accueil, l’ancien tableau de pilotage APS et la navigation vers les anciens outils ont été retirés du parcours.

**Enregistrer le planning** conserve une version complète, distincte de la simulation courante. **Planning enregistré** ouvre le troisième espace, un tableau de type Excel avec les équipes affectées, productions conformes et stocks restants par produit / processus / jour, ainsi que l’effectif global de l’usine. Les anciennes versions restent consultables via le sélecteur. L’export Excel reprend la période et le produit affichés. Une simulation postérieure ne modifie pas les versions déjà enregistrées. En mode connecté, l’enregistrement appelle le stockage partagé ; en local, il utilise le navigateur.

Le classeur et les anciens scénarios locaux sont conservés. Son extraction, ses 9 011 cellules, 6 033 formules et leur moteur de calcul restent disponibles dans le code comme référence métier et pour la reprise de l’inventaire initial. La vue enregistrée utilise les résultats du moteur de planification ; elle ne présente pas les formules historiques du classeur comme des affectations APS identiques. Les anciens scénarios APS peuvent être consultés comme versions héritées lorsqu’aucune nouvelle version n’a encore été enregistrée.

## Plan IA — commandes vers proposition de planning

Le planning est accessible à `http://127.0.0.1:5173/` ; l’ancienne adresse `#plan-ia` ouvre également cet accueil. Utiliser **Commandes / Règles** pour ouvrir la saisie. Ajouter référence, produit, quantité, ETD, priorité et marge, ou coller des lignes `référence;produit;quantité;AAAA-MM-JJ;priorité;marge`. Les commandes APS existantes sont incluses ; retirer une ligne l’exclut uniquement du brouillon. Le brouillon est conservé localement et invalidé quand le modèle APS de départ change.

Le panneau **Règles métier** expose les gammes, capacités, MOD, ressources, stocks initiaux, consommations et délais de transfert. Il permet de régler absence/support, samedis/dimanches, fermetures et réceptions. Le calcul conserve les autres contraintes et le réalisé déjà présents dans le modèle APS. Les stocks sont ceux de l’inventaire à la date de départ : déplacer cette date suppose de rapprocher cet inventaire. Les modifications de capacité, équipes et calendrier du classeur, ainsi que son cache QOS, restent distinctes du modèle APS ; la reprise des stocks initiaux est décrite ci-dessous.

**Stocks initiaux et nouvelles commandes** : Plan IA reprend désormais les stocks de la colonne O du classeur, y compris leurs modifications locales. Les correspondances explicites KIKO sont O7 assemblés (60 000), O12 couvercles injectés (132 000), O13 bases soudées (138 000), O17 sérigraphiés (vide = 0), O23/O24 métal (30 000 chacun). Les lignes MOD/coefficient et les stocks projetés journaliers ne sont pas des stocks initiaux. O30/O40/O53 sont aussi repris lorsqu’une opération APS correspondante existe ; les autres branches AROMA ne sont pas fusionnées artificiellement. Un changement de ces stocks dans le classeur met à jour le brouillon à sa prochaine ouverture ; tant que la source ne change pas, les ajustements manuels du brouillon sont conservés.

Le bouton **Générer le planning** inclut aussi la commande actuellement saisie, même sans cliquer auparavant sur Ajouter. Une référence en double ou une date invalide produit une erreur explicite. La commande ajoutée est sélectionnée dans le résultat, avec son produit et le mois de sa première affectation. Le sélecteur **Commande affichée** permet de consulter les autres commandes. Un encadré distingue quantité demandée, stock fini initial réservé selon priorité/ETD et besoin restant après ce stock. Un besoin couvert par le stock ne déclenche pas de fabrication inutile. Les affectations de fabrication de la commande sélectionnée sont encadrées en bleu, et leurs quantités apparaissent dans l’infobulle. Le moteur conserve la trace commande/processus/date/quantité ; les stocks initiaux restent partagés une seule fois entre toutes les commandes.

**Générer le planning** compare jusqu’à 16 scénarios déterministes : équipes paramétrées ou 1 à 3 équipes dans la limite choisie, dispatch au plus tard ou anticipé, et ouverture des samedis seulement si autorisée. Il utilise le moteur à capacité finie existant : stocks réservés, nomenclatures, réceptions, ressources partagées par poste, fermetures et effectifs disponibles. Un magasin à zéro équipe reste une source approvisionnée, pas une fabrication inventée. Les besoins non couverts et les retards sont affichés. Le classement minimise les pièces non couvertes pondérées par priorité, puis les retards pondérés, la charge MOD et les stocks cumulés. Cette recherche heuristique ne garantit pas un optimum.

Après génération, le résultat reprend la présentation mensuelle demandée : en-tête MYC, navigation par mois et produit, résumé de la commande correspondant à l’ETD affichée, matrice des équipes (menthe / turquoise / vert foncé), colonne ETD, effectif usine et bilan J−1. Les commandes et alertes restent accessibles dans le détail repliable ; les variantes générées restent sélectionnables dans le panneau Simulation.

La liste **Commandes clients** est directement visible dans le résultat et affiche les six premières lignes (toutes les lignes si le total est inférieur, notamment trois commandes). Le bouton Afficher toutes déplie le reste. **Nouvelle commande** ajoute une demande et régénère le planning sans quitter cet écran, en conservant les autres commandes et les réglages de simulation. **Ajouter un client** enregistre un nom ; chaque commande peut porter son propre client et choisir une gamme existante. Il ne crée pas de produit, ressource ni capacité fictive. Clients et commandes sont conservés dans le brouillon et dans le scénario adopté.

Les boutons **Équipes / Quantités prévues / Stocks** changent la mesure du calendrier. Les valeurs abrégées en k sont indiquées en toutes lettres dans l’infobulle. Cliquer sur une case sélectionne le processus et le jour ; le détail **Quantités par équipe** montre les affectations par ressource/poste, le réalisé renseigné et l’écart, sans diviser arbitrairement le volume entre équipes. Un réalisé absent reste « — ». **Stocks après le planning** montre le stock initial, la production intégrée et le stock physique restant à une date choisie, par étape et pour le produit affiché. L’export Excel ajoute les feuilles Quantites_equipes et Stocks_finaux.

La simulation à droite règle le processus, les dates, équipes, opérateurs, effectif disponible, samedi, fermetures et marge. Les résultats se recalculent immédiatement ; les cases différentes du scénario généré sont orange. Le besoin au pic compare les équipes demandées pour le processus sélectionné aux autres affectations, avec support et absence. Il est distinct de la MOD réellement affectée, qui reste limitée par la disponibilité. Réinitialiser restaure le scénario généré. La couverture du bilan est estimée sur les consommations des sept jours suivants ; un réalisé absent reste « — ».

L’export Excel contient les affectations, ressources, commandes, alertes et règles **de la simulation affichée**. **Valider le scénario** ou **Utiliser ce scénario** le charge dans l’espace APS et conserve une copie dans la bibliothèque de scénarios ; le planning de référence n’est pas remplacé. Le mode de dispatch est enregistré dans les réglages, afin que le planning soit identique après application. En mode Supabase, l’enregistrement distant reste l’action Enregistrer de l’espace APS.

Le nom « Plan IA » désigne ici un assistant de calcul métier local : aucun modèle génératif n’a été entraîné, aucune API IA n’est appelée et les commandes ne sont pas envoyées à un fournisseur de modèles. KIKO possède une gamme détaillée ; AROMA reste un modèle simplifié avec peinture, différent du classeur, et BELOTTI nécessite ses réceptions magasin. Les ressources logiques et les règles d’atelier doivent être confirmées avant usage opérationnel. La proposition reste à examiner, même lorsqu’aucun blocage n’est détecté.

Validation supplémentaire : `cd app`, `node scripts/check-auto-plan.mjs` teste la génération sur les 18 commandes et 14 opérations du modèle fourni, la non-modification des données sources, les stocks/effectifs et la reproductibilité après application.

## Démarrage local

Prérequis : Node.js 22.12+ ou 24, npm.

```powershell
cd "C:\Users\DELL\Desktop\MYC PRODUCTION PLANNING\app"
npm ci
npm run dev
```

Ouvrir l’adresse affichée, normalement `http://127.0.0.1:5173`. Sans variables Supabase, la bannière **DÉMONSTRATION** est affichée. Les changements restent dans le stockage de ce navigateur. Exporter régulièrement une sauvegarde JSON.

```powershell
npm test
node scripts/test-database.mjs
npm run build
npm run preview
```

Les tests de base utilisent PostgreSQL embarqué PGlite, avec des identités Supabase simulées. Ils n’accèdent à aucune usine réelle.

## Utilisation

- La grille reste sur une page. Naviguer par mois, journée, semaine ou trimestre. Les calculs couvrent 365 jours à partir de l’inventaire ; changer de mois ne réinitialise aucun stock.
- Filtrer les produits, choisir équipes/quantités/stocks/effectifs/réalisé/écart/couverture, déplier un produit et passer en mode détaillé.
- Cliquer ou glisser sur une ligne pour sélectionner une période. Double-cliquer une cellule pour changer les équipes. Ctrl+C/Ctrl+V copie le nombre d’équipes entre sélections. Annuler/rétablir conserve 30 états de travail.
- Le panneau Simulation modifie équipes, capacité, durée, rendement, rebut, samedi travaillé, fermeture ou panne d’une machine. Les changements apparaissent en orange. Les cellules contenant un relevé réel sont protégées de ces simulations.
- **Produit → Gamme** ouvre les branches, les consommations et les paramètres de chaque opération. Les machines ayant le même identifiant sont partagées. Les cycles de dépendances sont refusés.
- **Commande** ajoute une demande avec quantité, priorité, ETD et marge. La référence doit être unique.
- **Paramètres** gère les effectifs, l’absentéisme, les calendriers, les fermetures et les réceptions. Les plafonds de compétences départementaux sont disponibles dans `settings.skillCapacity` de la sauvegarde JSON.
- **Bilan J-1** distingue un relevé absent d’un zéro déclaré. Les corrections utilisent une clé date/opération/machine/équipe ; les objectifs de référence ne sont pas écrasés.
- **Alertes** compare réellement l’ouverture des samedis et le passage à trois équipes. Seules les améliorations calculées sont proposées. « Optimiser » applique la meilleure action évaluée ; ce n’est pas une preuve d’optimalité globale.
- **Enregistrer** conserve le brouillon. **Valider** crée une version et une nouvelle référence. Une version avec des besoins non couverts ou des stocks négatifs ne peut pas être validée depuis l’interface. Une livraison tardive mais entièrement couverte reste visible comme telle.
- **Versions** permet de restaurer une référence sous forme de scénario de travail. **Réinitialiser** restitue exactement la dernière référence validée.

## Données sources et hypothèses

Lire `docs/ANALYSE_METIER.md` et `docs/FORMULES.md` avant toute utilisation opérationnelle.

Le jeu initial contient les 18 commandes futures identifiées dans le classeur, KIKO/AROMA/BELOTTI, 14 opérations et les cinq stocks de référence KIKO. Il est volontairement identifié comme démonstration : les capacités et stocks sont extraits du fichier, mais les identifiants machines, certaines branches de nomenclature et la date d’inventaire sont des hypothèses à confirmer.

Le stock magasin BELOTTI et ses réceptions ne sont pas fournis : aucune réception fictive n’est créée. Les alertes de non-couverture sont attendues. Les commandes antérieures à l’inventaire proposé sont conservées dans `docs/orders-before-anchor.json`, sans les supposer livrées.

## Imports et exports

**ODS/XLSX** : recherche prioritaire de `PLANNING_PRODUCTION`, prévisualisation, commandes et capacités/équipes reconnues par correspondances explicites. Les erreurs de formule sont signalées et jamais exécutées. Les équipes fractionnaires sont exclues. Les stocks d’ouverture ne sont pas écrasés sans rapprochement de leur date.

**CSV/XLSX QOS normalisé** : colonnes `id,operation,date,machine,shift,good,rejects`. Date ISO `AAAA-MM-JJ`, poste 1/2/3, nombres positifs ou nuls. Les identifiants des opérations apparaissent dans la fenêtre QOS. Une clé QOS stable corrige le relevé existant au lieu de le dupliquer. Un composant reste un composant : les quantités Cover et Insert ne sont jamais converties en produits assemblés.

**JSON** : sauvegarde et restauration du scénario de données après validation du modèle.

**Excel** : feuille de planning selon la période, produit et mesure affichés, plus commandes et alertes.

**PDF** : tableau de quantités paginé par groupes de 14 jours, A4/A3 paysage. **PNG** : capture de la grille complète sélectionnée. La vérification visuelle de ces exports reste à effectuer sur un navigateur disponible ; la compilation et les imports sont testés automatiquement.

## Supabase : passage au mode réel

1. Créer un projet Supabase dédié. Appliquer `app/supabase/migrations/202612190001_planning.sql` avec la CLI ou l’éditeur SQL administrateur.
2. Créer les utilisateurs dans Supabase Auth. Aucun compte de démonstration n’est automatiquement transféré.
3. Initialiser l’organisation avec `app/scripts/bootstrap.mjs`. Fournir en variables de session `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `MYC_AUTH_USER_ID` (utilisateur Direction). `MYC_ORGANIZATION_ID` permet de choisir une organisation déjà créée. Ne pas relancer sur un planning existant : l’insertion refusera d’écraser son état.
4. Par défaut, l’espace réel est **vide**. Pour charger un jeu validé par le métier, fournir `MYC_INITIAL_DATA_FILE` pointant vers une sauvegarde JSON revue. Ce transfert doit être volontaire.
5. Ajouter les autres profils dans `plany_profiles` avec leur organisation et rôle : `direction`, `planification`, `production`, `rh`, `it`. Cette gestion est réservée à l’administration Supabase ; aucun utilisateur ne peut s’attribuer un rôle depuis le navigateur.
6. Copier `app/.env.example` vers `app/.env.local`. Renseigner uniquement `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`. Une clé publique anon/publishable n’est pas un secret ; les clés service_role/QOS restent côté serveur.
7. Relancer Vite, puis se connecter. Le mode réel utilise Supabase Auth et la sauvegarde atomique `plany_planning_state`, avec comparaison de révision et droits vérifiés en SQL.

La Direction valide les versions. Planification/IT modifient les brouillons. Production ne peut enregistrer que les déclarations. RH ne peut enregistrer que l’effectif disponible. Les autres données restent consultables dans leur organisation.

Le modèle SQL normalisé prépare les produits, gammes, ressources, commandes, stocks, règles, réservations et intégrations. L’application courante utilise **le document transactionnel `plany_planning_state`** pour son espace opérationnel ; elle ne projette pas automatiquement chaque modification dans toutes les tables normalisées. Les versions validées sont également archivées dans `plany_planning_versions`. Les relevés reçus par l’Edge Function alimentent `plany_production_actuals`. Le journal physique normalisé `plany_inventory_movements` et sa vue de solde sont distincts des projections de simulation et attendent le raccordement ERP/magasin. Ne pas présenter les stocks projetés comme un inventaire physique certifié.

## QOS

La vue du classeur dispose du bouton **Réalisé QOS** : lecture directe des tables `articles` et `production_records` du QOS existant, dont le schéma a été vérifié dans son projet local. La configuration publique du site déployé a permis de valider une lecture réelle de 545 relevés et 20 articles le 19/12/2026. Seules des requêtes GET sont émises vers QOS.

Renseigner `VITE_QOS_URL` et `VITE_QOS_PUBLIC_KEY` dans `app/.env.local` (configuration locale déjà effectuée). Utiliser exclusivement une clé publique anon/publishable. Le bouton Actualiser lit toutes les pages avant de remplacer la dernière lecture ; les corrections et suppressions sont donc reprises sans addition de doublons. L’option d’actualisation lit QOS toutes les 60 secondes lorsque l’application est ouverte et visible. Ce suivi et ses correspondances sont enregistrés dans le navigateur, séparément du classeur et des scénarios APS.

Six associations KIKO sont explicites par atelier et code : injection Cover `2.1.30171`, soudure Base `2.4.30049`, sérigraphie `2.4.30051`, métal Cover `2.3.30156`, métal Base `2.4.30050`, assemblage Compact `3.3.30273`. Bases/insert injectés et autres références restent hors périmètre tant qu’aucune association n’est validée. Un total atelier de 12 481 pièces ne doit pas être attribué à un seul composant.

La comparaison utilise `good_qty` et les objectifs du scénario du classeur, à date/processus identiques. Les rebuts et bloquées sont affichés séparément. Aucun relevé signifie « Non renseigné », pas zéro. Les jours avant le 21/12/2026 sont hors période du planning. Le tableau distingue « Atteint », « Sous objectif » (jour clôturé), « En cours » et « Hors objectif ». Les totaux additionnent plusieurs étapes ; ce ne sont pas des produits finis.

L’option **Actualiser les stocks prévisionnels avec le réalisé** remplace, dans les flux de stock, les entrées/consommations prévues par les conformes constatées sur les jours clôturés renseignés. Les objectifs, équipes et MOD restent au plan ; les jours sans relevé gardent leur prévision. La clôture automatique suit J−1 dans le fuseau du navigateur, avec choix manuel possible. Les consommations liées aux rebuts ne sont pas modélisées. Injection AROMA (deux composants dans une seule ligne) et métal BELOTTI (unité agrégée à clarifier) restent en comparaison seule. Désactiver l’option restaure immédiatement la projection du plan. Le panneau hebdomadaire continue d’éditer les objectifs. Le réalisé QOS n’est pas injecté dans les tables APS par cette vue.

Validation : `cd app`, `npm test`, `npm run build` et `node scripts/check-qos-live.mjs` (ce dernier lit réellement QOS avec la configuration locale).

Le connecteur Supabase Edge ci-dessous reste une autre voie, pour une API renvoyant le format APS normalisé ; il n’est pas utilisé par le bouton Réalisé QOS du classeur.

Configurer les secrets Supabase Edge Functions : `QOS_READONLY_URL` (HTTPS), `QOS_READONLY_TOKEN`. Déployer `qos-sync` avec sa configuration `verify_jwt=false` : la fonction vérifie explicitement l’utilisateur Supabase et son rôle ; elle ne permet pas d’appel anonyme.

```powershell
cd app
supabase functions deploy qos-sync
```

L’API externe n’est appelée qu’en GET ; les redirections sont refusées. L’enregistrement QOS est atomique, idempotent et augmente la révision partagée pour prévenir les écrasements concurrents. Un retour vide reste « en attente ».

Pour la tâche quotidienne, définir aussi `QOS_CRON_SECRET` et `QOS_CRON_ORGANIZATION_ID`. Configurer dans Supabase Vault `myc_qos_function_url` et `myc_qos_cron_secret`, puis adapter/exécuter `app/supabase/schedule-qos.sql`. Le modèle 05h UTC correspond à 06h Africa/Tunis. Ce cron n’est pas installé automatiquement dans un compte absent.

À confirmer avec QOS : les identifiants réels, l’unité, l’agrégation par poste, le traitement des corrections/suppressions et la date métier du poste de nuit. Le connecteur ne transforme pas une heure de nuit sans convention validée.

## Cloudflare Pages

Le frontend est statique et compatible Pages. Aucun compte Cloudflare n’a été configuré ou déployé par cette livraison.

Dans Cloudflare Pages, connecter le dépôt et sélectionner :

- Répertoire racine : `app`.
- Commande de build : `npm ci && npm run build`.
- Répertoire de sortie : `dist`.
- Node.js : 24.
- Variables de build : les deux variables publiques Supabase ci-dessus, si le mode réel est souhaité.

Les en-têtes de sécurité et le repli SPA sont dans `app/public/`. Déclarer l’URL Pages dans les URLs autorisées Supabase Auth. Ne jamais placer la service_role ou un jeton QOS dans une variable `VITE_*`.

## Architecture

- `model.ts` : contrats de données typés.
- `engine.ts` : moteur déterministe indépendant de React et du stockage.
- `App.tsx`, `RoutingEditor.tsx`, `style.css` : page unique et fenêtres métier.
- `io.ts` : prévisualisation des imports et exports.
- `persistence.ts` : mode local explicite et client Supabase public.
- `supabase/` : schéma RLS, contrôle de concurrence, connecteur et modèle de cron.
- `scripts/analyze_sources.py` : extraction intégrale XML du classeur et rendu du PDF ; Python + PyMuPDF requis uniquement pour reproduire cette analyse.

## Limites à lever avant pilotage réel

Le moteur est une heuristique à maille **journée/poste**, avec ressources réservées sur un poste entier et transfert minimal d’un jour. Il ne fournit pas d’ordonnancement à la minute. Les effectifs sont des pools journaliers, avec plafonds de compétences par département ; la polyvalence nominative et les échanges entre postes ne sont pas modélisés.

Les alternatives de fabrication simultanées d’un même article sont refusées plutôt que choisies arbitrairement. Les coûts, les pondérations d’un solveur multicritère, les changements de série dépendant de la séquence, les stocks de sécurité en jours/semaines, les calendriers d’expédition spécifiques, la virtualisation et le calcul dans un Web Worker ne sont pas encore implémentés. Le stock de sécurité fixe est configurable et génère des alertes ; il n’est pas une garantie de couverture continue.

Les exports spécialisés du bilan/comparaison et la mise en page PDF avec logo/légende complète restent à enrichir. Le collage fonctionne pour une valeur d’équipes à la fois, pas encore pour un bloc Excel hétérogène. L’import de gammes arbitraires requiert un mapping explicite ; le mapping du classeur fourni est pris en charge.

Ces limites sont explicites : cette livraison est une base fonctionnelle testée, et ne doit pas être annoncée comme la totalité des 37 sections du cahier des charges déjà réceptionnée.


### Affichage multi-produits et périodes du Plan IA

Les boutons KIKO, AROMA et BELOTTI permettent de sélectionner plusieurs produits simultanément. Un clic supplémentaire retire un produit, avec au moins un produit toujours affiché. Les lignes sont regroupées par produit ; le total d’effectif reste le pic global de l’usine, sans additionner deux fois les ressources partagées. Le choix d’une commande ajoute son produit à la sélection.

Les vues Mois, Trimestre et Année affichent respectivement les jours, semaines et mois civils. En vue agrégée, les équipes et effectifs représentent un maximum journalier, les quantités prévues une somme et les stocks la dernière valeur calculée de la période. Les survols indiquent les dates effectivement couvertes ; une bordure pointillée signale une période partielle. Les dates hors horizon calculé affichent « — ». Ces vues ne prolongent pas l’horizon et ne génèrent pas de production supplémentaire. Les flèches avancent d’un mois, d’un trimestre ou d’une année selon la vue. Les filtres n’altèrent pas le scénario exporté ou validé.


### Simulation hebdomadaire du Plan IA

Cliquer sur un en-tête de semaine du calendrier mensuel ou trimestriel, ou choisir la semaine dans Simulation. Les règles de capacité s’appliquent du lundi au dimanche, bornées à l’horizon calculé. Les produits affichés peuvent être mis au repos ensemble (0 équipe), puis chaque département et chaque processus peuvent recevoir de 0 à 3 équipes et une MOD par équipe. Les réglages sont cumulés entre processus et semaines, recalculés immédiatement et conservés à l’export / validation du scénario. Les valeurs variables sur une semaine sont signalées.

Ces nombres représentent les équipes disponibles, pas une obligation de produire sans besoin : les affectations restent limitées par les commandes, composants, machines, jours ouverts et MOD. Les fermetures et réalisés existants sont conservés. Les autres semaines gardent leurs paramètres ; les conséquences des changements peuvent néanmoins déplacer des fabrications entre semaines. Les ajustements se font dans les paramètres du département et le calendrier.


### Approvisionnement BELOTTI et jours non travaillés

La commande sélectionnée place son produit en tête du calendrier, même lorsque plusieurs produits sont affichés. BELOTTI utilise une étape Magasin / Réception puis une métallisation. Le magasin est une entrée d’approvisionnement : modifier ses équipes ne peut pas fabriquer des composants. Le moteur signale les quantités à réceptionner avant leur besoin ; un bandeau donne accès à **Renseigner une réception**, qui ouvre directement les règles avec le bon composant sélectionné. Le stock et les réceptions sont saisis par l’utilisateur, sans quantité ni date inventée. Les équipes du magasin ne sont plus proposées dans l’organisation hebdomadaire.

Cliquer sur un numéro de jour du calendrier mensuel ouvre **Jours fériés / Congés** dans Simulation. Choisir le motif, les dates (identiques pour un seul jour) et le périmètre : toute l’usine ou un processus. Ajouter la fermeture recalcule la production, les stocks et les délais ; les cellules fermées sont hachurées et portent × en vue Équipes. La fermeture peut être retirée dans la liste, y compris après un rechargement. Elle est conservée dans les enregistrements et exports du scénario. Les actuals déjà renseignés restent conservés.


### Reprise des commandes d’origine du 19/12/2026

À la demande de l’utilisateur, le prochain démarrage local remplace une seule fois les commandes de test du modèle MYC (KIKO / AROMA / BELOTTI) par les 18 commandes du classeur d’origine : 13 KIKO, 2 AROMA, 3 BELOTTI, pour 1 865 000 pièces. Les cellules ETD des lignes 4, 26 et 49 fournissent les quantités ; les dates proviennent de la ligne 3 de la même colonne. Les colonnes avant P, notamment F4, sont exclues. Les priorités et marges restent les valeurs par défaut du modèle et ne sont pas présentées comme des informations du classeur. La référence de cellule est affichée sur chaque commande importée. La lecture directe des dates corrige le décalage d’un jour du jeu initial seed.json (AN4 est au 14/01/2027).

Le marqueur `orderImportRevision` conserve cette reprise unique : les commandes ajoutées ou retirées ensuite ne sont pas réinitialisées aux prochains démarrages. Le modèle de départ, les ressources, calendriers et réalisés restent conservés. Une copie de précaution du planning avant remplacement est stockée sous `myc-before-workbook-orders-reset-2026-12-19` dans ce navigateur. Les versions déjà enregistrées restent inchangées ; enregistrer le planning courant crée une nouvelle version. Cette reprise automatique ne modifie pas les espaces Supabase connectés.

Le bouton corbeille de chaque ligne permet aussi de retirer une commande du planning courant et de recalculer les réservations de stocks. Les anciennes versions ne sont pas effacées.


### Cible quotidienne de 87 à 92 personnes

À la demande du 19/12/2026, le prochain chargement du modèle local MYC active une cible de 87 à 92 personnes par jour ouvert. Le total inclut le support et le calcul d’absentéisme configurés. Le maximum est un plafond effectif : il se combine avec la disponibilité RH quotidienne (le plus petit des deux plafonds s’applique) et les compétences. La disponibilité RH n’est pas augmentée automatiquement.

Lorsqu’une journée est sous le minimum, le moteur peut avancer des tâches de commandes futures, dans leur ordre de priorité, tant que composants, transferts, machines, équipes et effectifs le permettent. Il n’invente pas de demande, ne modifie pas les quantités réelles et ne crée pas du personnel. Les jours ouverts sous le minimum, y compris ceux sans travail restant à produire, gardent leur total réel et apparaissent en gris. Les jours dans la cible sont verts ; jours fermés et repos sont exclus du déficit. La recherche reste une heuristique et ne garantit pas de trouver toutes les combinaisons possibles.

Le panneau **Effectif à mobiliser** permet de modifier ou désactiver cette cible, puis de l’appliquer au planning. Les comparaisons des propositions favorisent le respect de la cible après la couverture des quantités et les délais clients. Les règles de cible sont conservées dans la sauvegarde du scénario et appliquées lors de la consultation des versions qui les contiennent. Les anciennes versions gardent leurs réglages. Le marqueur `workforceTargetRevision` empêche de réactiver la cible après une désactivation volontaire.


### Paramètres communs par département

Dans Simulation → Organisation des départements, choisir la semaine puis régler **postes / jour**, **effectif / poste** et **quantité / poste** pour Injection, Métallisation, Sérigraphie, Assemblage, etc. Chaque modification s’applique immédiatement à tous les processus de production du département et tous ses produits actifs, même masqués dans le tableau. Par exemple Injection = 3 concerne les injections KIKO et AROMA ; Métallisation = 2 concerne KIKO et BELOTTI. Le magasin / réception reste un approvisionnement et n’est pas traité comme une fabrication.

Le sélecteur **Appliquer sur** choisit la semaine ou tout l’horizon. Les autres paramètres, départements et périodes sont conservés. Une valeur Variable indique que les processus ont des réglages distincts ; elle ne les écrase pas tant que l’utilisateur ne la remplace pas. Les réglages détaillés par processus restent disponibles dans la section repliable.

Effectif et quantité par poste sont des paramètres par processus et ressource. `quantityPerShift` exprime directement une quantité brute par poste, indépendamment de l’unité de capacité originale (horaire, journalière, cycle, etc.). Rendements et rebuts restent appliqués. Ce paramètre est conservé dans les règles du scénario, son enregistrement et son rechargement. Les machines partagées, composants, transferts, fermetures, disponibilité RH et cible 87–92 restent des contraintes effectives : les affectations ne sont pas multipliées artificiellement.


Le bloc inférieur « Réglage ciblé · atelier / dates », son impact estimé, sa note et la réinitialisation ont été retirés à la demande de l’utilisateur. La simulation conserve la cible d’effectif, les jours fériés / congés et les paramètres par département. Les réglages RH, calendaires et marges restent accessibles dans Commandes / Règles. L’enregistrement se fait avec le bouton de la barre principale.

### Référence PLANIFICATION DEC 26_V2_SL

La référence intégrée est désormais `PLANIFICATION DEC 26_V2_SL.ods`. Pour la réextraire : `python scripts/import_workbook_reference.py`. Le script conserve les valeurs et formules du classeur, dont les 19 commandes à venir (1 940 000 pièces) et les stocks de la colonne O. La commande historique F4, antérieure à l’inventaire, est exclue.

Le planning local reprend une seule fois les postes, cadences par poste, effectifs et périodes au repos des processus correspondants, du 21/12/2026 au 16/05/2027. Le marqueur `workbookImportRevision` préserve les modifications suivantes ; les commandes manuelles, réalisés et versions enregistrées sont conservés. Une copie avant migration est stockée sous `myc-before-workbook-import-<identifiant du classeur>`. La migration ne remplace pas un espace Supabase connecté.

Les demi-postes du classeur deviennent une équipe à mi-durée et à capacité réduite. Le moteur conserve le besoin de personnes pour une équipe physique et applique les ressources partagées, stocks, transferts et plafonds RH. Les volumes journaliers saisis dans le classeur (par exemple 17 000 alors que 3 × 4 800 = 14 400) ne remplacent pas la cadence par poste. Les résultats APS peuvent donc différer des valeurs du classeur. La gamme AROMA existante reste conservée : sa peinture n’est pas automatiquement assimilée à la métallisation du fichier. Les références de stock et de commandes sont néanmoins reprises pour les trois produits.

### Créer un client avec sa gamme

Depuis **Commandes clients → Ajouter un client**, renseigner le client et le produit, puis choisir une gamme existante ou une gamme vierge. Le schéma présente les branches et leur convergence. Chaque processus possède ses postes, opérateurs, capacité ou cycle, machines, stocks et composants consommés. Les étapes peuvent être ajoutées ou retirées ; le processus qui fournit le produit fini se choisit explicitement.

Une copie de gamme reçoit de nouveaux identifiants de produit, processus et stocks. Les stocks de départ sont remis à zéro et aucun ordre, réalisé, réception ou réglage daté du produit modèle n’est dupliqué. Les identifiants des machines restent partagés pour respecter leur capacité physique. Les cycles, étapes isolées, consommations invalides et ressources manquantes empêchent la création. Après création, le formulaire de commande s’ouvre sur le nouveau client et son produit. L’ajout de la commande recalcule le planning avec toutes les autres demandes. Le client et sa gamme suivent les mêmes règles de sauvegarde que le planning.

### Matières et nomenclatures MRP

Le bouton **Matières / MRP** ouvre un espace distinct : stocks et couverture, nomenclature, associations aux processus et modèles de commandes. Les modifications sont conservées avec le planning courant ; **Enregistrer** les inclut dans une nouvelle version. L’import d’un fichier de même structure propose un aperçu, puis remplace stocks, transits et usages après application. Annuler laisse les données intactes. Les associations existantes sont conservées par projet, département, composant et matière, même si les lignes du fichier ont été déplacées.

La référence initiale est `MRP11122026_with_BOM CHECK.xlsx`. Réextraction : `python scripts/import_mrp_reference.py`. `RM Stock & Transit` fournit 30 matières ; la nomenclature en référence une supplémentaire, `1.1.111003`, ajoutée avec stock inconnu. Les 84 lignes de `Production Demand` fournissent les usages unitaires, jamais les quantités statiques de besoin. La date d’inventaire du 11/12/2026 est déduite du nom du fichier et reste modifiable. Deux transits divergent de `MRP Summary` (PCR ABS : 4 000 contre 1 000 ; noir : 75 contre 0) : la feuille détaillée des stocks prévaut. Les 575 erreurs de valeurs en cache, principalement dans les feuilles liées à des fichiers externes, ne sont pas utilisées. Les références de ligne et alternatives restent consultables ; aucune substitution matière n’est automatique.

Les consommations de chaque processus suivent la production brute planifiée ou les pièces réellement déclarées, rebuts compris. Les emballages associés aux expéditions suivent les sorties du produit fini, y compris les pièces déjà en stock. Le stock matière est partagé entre tous les clients et références. Les arrivages datés sont disponibles au jour prévu ; les réceptions sans date ou antérieures à l’inventaire demandent une correction ou une confirmation. Une réception confirmée est comptée une seule fois : après l’inventaire, elle garde sa date effective et ne couvre pas rétroactivement un manque. Le stock d’inventaire reste distinct de ces mouvements. Les besoins PC sont arrondis au cumul, sans additionner KG et PC.

La couverture indique les manques maximaux et leur première date, les retards d’approvisionnement et les données inconnues. Les besoins non planifiés faute de capacité sont aussi inclus dans le total : leur calendrier reste à confirmer. Les traits sous les cellules du planning indiquent matière couverte, manque ou données à compléter ; les repères orange de simulation sont retirés. Cette première intégration contrôle la couverture sans bloquer ni déplacer automatiquement la fabrication sur manque de matière. Les gammes ou modèles non confirmés restent signalés et ne génèrent pas de fabrication fictive.

BELOTTI possède quatre références séparées : **11600 CO, 11600 FD, 10000 CO, 10000 FD**. Les commandes historiques génériques restent à classer dans Associations ; aucune répartition de quantités entre CO et FD n’est inventée. Les quatre références partagent les ressources physiques et reprennent les paramètres du processus BELOTTI existant, modifiables dans les règles ; leurs stocks de départ sont nuls tant qu’ils ne sont pas renseignés. AROMA possède trois injections distinctes, **Cover, Base, Insert**, partageant la presse existante. Ses liaisons aval doivent être définies dans Commandes / Règles, puis **Valider la gamme** vérifie que tous les composants sont raccordés au produit fini. Beauty Pack et les lignes d’emballage AROMA A03/A04 restent sans association automatique. Les usages manquants des solvants et les processus sans nomenclature restent « À compléter », sauf déclaration explicite « Sans consommation matière ».

La reprise initiale ne s’applique qu’au modèle MYC local, conserve les versions précédentes et crée une sauvegarde de précaution `myc-before-mrp-import-<révision>`. Les modifications ultérieures du MRP ne sont pas réinitialisées au démarrage. Aucun espace Supabase connecté n’est remplacé automatiquement.

La vue matières affiche le total en transit, chaque quantité et sa date prévue, ainsi que les arrivages retenus au calcul. Les arrivages après la période choisie ou antérieurs à l’inventaire sont identifiés. La recherche accepte codes, désignations, clients et composants, sans distinction d’accents. Le filtre par département s’applique aux stocks et à la nomenclature. Les départements des processus priment sur les libellés du fichier ; les matières partagées restent visibles dans chaque atelier concerné, sans réduire le besoin total usine ou dupliquer le stock.

Le bouton **Mettre à jour le MRP** affiche les stocks actuels face aux stocks du fichier et chaque arrivage daté avant application. La date de dernière modification est visible dans la barre matières. La lecture des transits suit leurs en-têtes (quantité et date de livraison) : les deux ou trois arrivages sont identifiés même si leurs colonnes sont déplacées ; Total Transit n’est jamais importé comme une réception supplémentaire.

L’assemblage KIKO utilise trois matières de fabrication par pièce brute : **1 miroir (1.5.090074), 2 pins (1.2.230024), 0,0006 kg de colle (1.5.020013)**. Les sept lignes Packaging restent consommées à l’expédition du stock fini, y compris les pièces déjà assemblées en stock ou reçues dans la journée. Elles apparaissent dans le département **Conditionnement**, séparément des matières d’assemblage. Leur manque reste visible dans le MRP et le solde quotidien, mais ne colore pas une équipe d’assemblage en rouge. Le rouge du planning contrôle uniquement les matières de fabrication ; son infobulle cite les matières réellement manquantes, sans y ajouter celles couvertes ou les emballages. Cette correction s’applique immédiatement aux données existantes et ne réinitialise pas les stocks saisis.

### Simulation reconstruite : effectifs et postes fixes

Le panneau Simulation remplace les anciens blocs par **Effectif quotidien** et **Organisation hebdomadaire**. Renseigner le minimum, le maximum et la disponibilité RH, puis **Recalculer le planning** active la nouvelle répartition. La cible proposée est 90–92 ; la disponibilité n’est jamais augmentée sans saisie. Support et mode d’absentéisme restent appliqués aux effectifs de l’usine. Les commandes, stocks, réalisés et versions enregistrées sont conservés.

Chaque département peut être en répartition automatique, au repos ou à **1, 2 ou 3 postes fixes par jour ouvré**, pour la semaine choisie ou tout l’horizon. Il dispose d’un effectif et d’une quantité brute par poste et machine. Les machines partagées entre produits sont réservées et comptées une seule fois. La répartition automatique choisit également un nombre de postes constant sur les jours ouvrés d’une même semaine ; elle peut changer de répartition à la semaine suivante. Les jours fériés et fermetures usine sont prioritaires sur les règles de processus, même ajoutées après.

Les postes sont des affectations de personnel : deux postes restent affichés jusqu’au dernier jour de la semaine, même si une commande se termine avant. Le temps restant est disponible, sans fabrication de surplus ni consommation matière fictive. `Cell.assignedShifts` restitue cette affectation ; `Cell.shifts` et les détails par poste gardent l’utilisation productive. Le calendrier, les versions enregistrées et le tableau Excel affichent les postes affectés ; les quantités restent celles réellement planifiées ou déclarées. Les stocks, transferts, calendriers et limites machine restent contraignants.

La recherche de personnel conserve les combinaisons d’effectifs par jour, ressources physiques et compétences. Une semaine habituelle utilise une programmation dynamique exacte pour les effectifs ; les calendriers hétérogènes sont bornés à 20 000 états par étape. Une solution trouvée doit respecter la cible chaque jour ouvert, les postes imposés et la disponibilité RH. Si aucune solution n’est trouvée, la semaine reste non réalisable, les postes demandés sont visibles, et les journées concernées ne reçoivent pas de production planifiée. Les réalisés existants restent conservés. Les diagnostics précisent notamment les besoins des postes fixes et les effectifs disponibles. L’enregistrement d’un planning non conforme est désactivé ; les réglages de travail restent conservés pour correction. Aucun effectif de remplissage ni poste réduit silencieusement ne remplace une répartition incompatible.
