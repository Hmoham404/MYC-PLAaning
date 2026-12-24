# Formules et algorithme de planification

## Capacités

Cycle : `floor((heures poste − pauses − changement de série) × 3600 / secondes cycle) × pièces par cycle`.

Par poste : capacité de référence ajustée proportionnellement à la durée productive, puis multipliée par les postes et machines réellement réservés. Par heure : cadence × heures productives. Par jour : capacité divisée entre les postes configurés, afin qu’ajouter une équipe ne multiplie pas une capacité déjà journalière.

Capacité conforme : `floor(capacité théorique × rendement hors qualité × (1 − rebut))`. En mode historique conforme, les pertes ne sont pas déduites de nouveau. La valeur historique est un paramètre à établir sur des relevés comparables ; le moteur n’invente pas une moyenne en l’absence de données.

Une machine est réservée exclusivement sur la clé `machine/date/poste`. Un poste partiellement utilisé reste réservé, ce qui rend le modèle conservateur. Une augmentation de personnes sans machine/poste disponible ne crée aucune capacité.

## Stocks

`Stock final = stock début + production conforme + réceptions − consommations − expéditions`.

Les produits finis réservés restent dans le stock projeté jusqu’à leur ETD. Les réservations empêchent de couvrir deux commandes avec les mêmes pièces. Une production en retard peut être expédiée au fil de sa disponibilité après l’ETD.

Production prévisionnelle : les entrées nécessaires pour Q produits conformes sont `ceil(Q × consommation unitaire / (1 − rebut))`. Production réelle : les entrées consomment `(conformes + rebuts déclarés) × consommation unitaire`. L’écart d’inventaire éventuel reste une alerte à rapprocher.

La capacité d’une opération est bornée par le minimum des composants disponibles après prise en compte du rebut. Les productions du jour ne peuvent alimenter l’étape suivante qu’après le délai configuré (au moins un jour dans cette version). Les stocks restent continus entre les mois ; la navigation ne relance pas un inventaire.

Un stock négatif lié à un réalisé incohérent reste visible en erreur : il n’est pas masqué par un zéro. Les simulations prévisionnelles seules ne consomment pas au-delà du disponible.

## Personnel

Le besoin brut est le nombre de postes-machine affectés × opérateurs par poste-machine, plus le support journalier lorsqu’une production est active.

- Majoration Excel : `ceil(besoin brut × (1 + taux))`.
- Couverture d’absence : `ceil(besoin brut / (1 − taux))`.
- Déjà présents : `ceil(besoin brut)`.

Les méthodes ne se cumulent pas. Une affectation qui dépasse l’effectif journalier ou le plafond de compétences du département est refusée. Le besoin sans ces contraintes reste affiché dans l’infobulle de total usine pour distinguer demande et affectation réalisable.

## Ordonnancement

1. Valider les paramètres et ordonner le graphe sans cycle.
2. Trier les commandes par priorité décroissante, puis ETD, puis identifiant.
3. Réserver les stocks initiaux une seule fois pour calculer les besoins nets.
4. Exploser les besoins dans les composants, avec leurs consommations unitaires et pertes.
5. Remonter depuis ETD moins marge, en tenant compte des jours travaillés et fermetures, pour calculer les lancements théoriques.
6. Simuler chronologiquement à partir de l’inventaire, en réservant machines/postes et personnel, en vérifiant les composants et les transferts.
7. Remplacer la prévision par le réalisé renseigné pour chaque date/opération ; reporter le besoin restant sur les jours futurs.
8. Réserver les produits finis aux commandes selon la même priorité, calculer leur fin de disponibilité puis leurs sorties à l’ETD.
9. Signaler les quantités non couvertes, marges réduites, retards et stocks sous sécurité.

`Retard livraison = date fin − ETD`, en jours calendaires. La réduction de marge est calculée séparément depuis `ETD − marge`. Une marge consommée n’est pas automatiquement présentée comme un retard client.

Une opération ne traite qu’un lot de commande par jour dans cette version. L’ordre est déterministe et conservateur, sans preuve d’optimalité. Les deux actions de récupération sont évaluées en réexécutant le même moteur, avec toutes ses contraintes. Leur score interne pénalise fortement les pièces non couvertes puis les jours de retard ; ce score ne représente pas un coût financier.

L’horizon par défaut est de 365 jours et n’avance pas implicitement avec la navigation. Pour faire évoluer la date d’inventaire, rapprocher d’abord les stocks et les commandes ; ne pas changer seulement la date d’ouverture sans report des mouvements.
