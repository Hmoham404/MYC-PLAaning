# Analyse des sources et décisions métier

## Sources effectivement inspectées

Le dossier initial contient un classeur ODS, un logo JPG et un PDF manuscrit de quatre pages. Aucun code du planning ou de QOS n’était présent. Le PDF contient des schémas de branches de fabrication et de rétroplanning ; il ne constitue pas une maquette d’interface. L’interface suit donc l’organisation et les couleurs décrites dans le cahier des charges.

L’extraction XML complète est conservée dans `source-workbook.json` : valeurs, formules, coordonnées, répétitions de cellules, trois feuilles. `PLANNING_PRODUCTION` comporte 75 lignes non vides réparties jusqu’à la ligne 113. `EVOLUTION_MAIN_D_OEUVRE` contient cinq lignes non vides ; `PLANNING_FERMETURE` est vide. L’extracteur respecte les répétitions ODS de lignes pour conserver les bonnes adresses de cellules.

## Organisation du classeur

Les trois premières lignes contiennent les semaines, les jours et les dates. La première date est le 09/12/2026 en C3. Les colonnes K à O des lignes d’en-tête sont utilisées pour des libellés et interrompent la suite de dates affichées. L’alignement des dates suivantes permet de retrouver le calendrier par position de colonne, mais l’import opérationnel n’utilise que les cellules ayant une date typée reconnue.

Les blocs KIKO sont aux lignes 4–24 : ETD, assemblage, injection/soudure regroupées, sérigraphie, métallisation Cover et Base. Les blocs AROMA occupent les lignes 26–47. BELOTTI occupe 49–53. Le personnel et ses sous-totaux occupent le bas de la feuille, jusqu’au total usine en ligne 113.

Les stocks sont des reports journaliers : stock précédent + production de l’atelier − consommation de l’atelier suivant − livraisons. Les formules confirment des consommations distinctes pour la base métallisée, la base sérigraphiée et le couvercle métallisé. Le fichier regroupe certaines productions injection/soudure, alors que les besoins industriels imposent de séparer leurs composants.

## Valeurs de référence retenues

- KIKO assemblé : 60 000 ; Cover injecté : 132 000 ; Base soudée : 138 000 ; Cover métallisé : 30 000 ; Base métallisée : 30 000.
- Injection KIKO : 4 800 par équipe ; assemblage : 9 000 ; sérigraphie : 13 000 avec variations ultérieures ; métallisation : 30 000 avec variations ultérieures.
- Injection AROMA : 4 500 ; assemblage AROMA : 13 000 ; métallisation BELOTTI : 25 000.
- Personnel de référence : injection 3 dans le fichier pour un atelier regroupé ; soudure 2 ; sérigraphie KIKO 5, AROMA 7 ; métallisation KIKO/BELOTTI 26, AROMA 20 ; assemblage 13 ; support annoncé 5.

Ces nombres sont des paramètres des opérations. Ils ne sont pas des constantes de l’algorithme. En particulier, une capacité pour trois lignes agrégées ne doit pas être multipliée une seconde fois par trois machines sans confirmation de son périmètre.

Le jeu initial reprend 18 commandes postérieures au 20/12/2026. Une ETD KIKO de 25 000 pièces antérieure à cet inventaire proposé nécessite un rapprochement des expéditions et n’est pas présumée livrée. Son enregistrement source est conservé séparément.

## Incohérences et ambiguïtés

- **Q18** : formule cassée contenant `#REF!`. Exclue de tout calcul ; visible en avertissement d’import.
- **B6** : « KOKO » dans le bloc KIKO. Le modèle utilise KIKO sans créer artificiellement un quatrième produit.
- Les libellés parlent parfois de trois équipes alors que les lignes de paramètres en indiquent deux. Le modèle utilise les paramètres explicites et laisse le nombre d’équipes modifiable.
- Certaines valeurs d’équipes sont fractionnaires. La réservation actuelle est par poste entier : ces valeurs ne sont pas importées silencieusement, et sont signalées.
- Le support annonce 5 personnes, mais la ligne de total donne notamment 6,6, soit une base de 6 majorée de 10 %. La démonstration retient l’hypothèse annoncée de 5 et documente ce choix.
- Les sous-totaux d’effectif contiennent des décimales. Les affectations réelles du moteur sont arrondies à l’entier supérieur ; la méthode peut être majoration Excel, couverture d’absence ou effectif déjà présent.
- Le fichier ne fournit pas les identifiants/compatibilités machines, les compétences détaillées ou l’état des stocks BELOTTI. Les ressources du jeu de démonstration sont des identifiants de simulation à remplacer.
- Le stock de Base soudée est connu, mais pas la nomenclature exacte de soudure, les consommables, miroirs et axes. Le modèle propose Base injectée + Insert, une unité chacun, à confirmer. Aucun miroir ou axe illimité n’est présenté comme stock vérifié.
- Le PDF suggère des branches AROMA différentes selon la référence. Le modèle initial sérigraphie puis peinture est modifiable ; il doit être décliné selon les références réelles.
- L’inventaire de référence proposé est l’ouverture du 21/12/2026, cohérente avec les stocks placés avant la colonne du 21 décembre. Ce n’est pas un inventaire physique confirmé.

## Contrat opérationnel

Un stock de composant ne couvre jamais directement une commande de produits finis. Les opérations consomment des articles identifiés ; l’assemblage s’arrête au composant limitant. Les produits finis sont réservés une seule fois aux commandes, puis sortent du stock projeté à leur ETD. Les réceptions restent séparées des productions.

Les scénarios modifient des paramètres futurs et des projections, pas les relevés physiques sources. Le réalisé absent reste nul au sens « non renseigné » (`null`), jamais zéro par défaut. Un zéro explicitement déclaré est conservé. Les relevés antérieurs à l’inventaire ne sont pas réappliqués au stock d’ouverture.

La validation métier reste nécessaire pour les machines réelles, les branches de nomenclature, les temps et rendements par article, le personnel par périmètre, les stocks/inventaires, les réceptions magasin, les jours fériés et la convention QOS des postes de nuit.
