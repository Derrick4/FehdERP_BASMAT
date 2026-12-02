# Chapitre 1 — Contexte général du projet

> **Note de cohérence des sources :** le plan fourni mentionne **KothonTech GmbH**, tandis que le profil PDF transmis décrit **Digital Choice**. Aucune source consultée ne permet de confirmer que ces deux noms désignent la même entreprise. En conséquence, les informations d’entreprise ci-dessous concernent uniquement Digital Choice. Le nom de l’organisme d’accueil devra être confirmé et corrigé avant le dépôt du rapport. Les numéros de page du plan initial ne sont pas reproduits : ils dépendent de la mise en page finale.

## 1.1 Présentation de l’entreprise KothonTech GmbH

### 1.1.1 Présentation générale

Le profil institutionnel fourni présente **Digital Choice** comme une entreprise de solutions numériques et de services informatiques. Son positionnement repose sur la transformation digitale, le développement de solutions adaptées aux besoins des organisations et l’accompagnement de leurs projets technologiques [1].

La brochure met notamment en avant son activité de partenaire Odoo : mise en œuvre et personnalisation de l’ERP, développement de fonctionnalités, intégration, migration des données et assistance. Elle évoque également le développement d’applications Web et mobiles ainsi que la modernisation de systèmes existants.

Le profil ne fournit pas d’informations vérifiables sur la date de création, la forme juridique, l’effectif, les clients ou la structure hiérarchique de l’entreprise. Ces éléments ne sont donc pas présumés dans cette présentation. En particulier, la brochure ne permet pas d’établir de lien entre Digital Choice et KothonTech GmbH.

### 1.1.2 Domaines d’activité

Les domaines d’activité suivants sont présentés dans le profil de Digital Choice [1] :

- **Solutions ERP et Odoo :** conseil, implémentation, personnalisation, intégration, migration et support autour d’Odoo.
- **Développement logiciel :** conception de solutions sur mesure et d’applications Web ou mobiles.
- **Transformation digitale et conseil :** planification technologique, optimisation des processus et accompagnement du changement.
- **Infrastructure informatique :** services liés aux réseaux et à la sécurité de l’information.
- **Produits logiciels cités :** Paradigm pour la gestion scolaire, People Craft pour les ressources humaines, une solution de gestion hôtelière et une solution de point de vente basée sur Odoo.
- **Équipements technologiques :** la brochure mentionne également la vente de matériel informatique et des solutions de vidéosurveillance.

Ces renseignements décrivent les services annoncés dans le profil institutionnel. Ils ne constituent pas une preuve que chacun de ces services a été mobilisé dans le cadre du projet ERP BASMAT. De même, ERP BASMAT est une application Angular, Spring Boot et PostgreSQL ; son code ne montre pas qu’il s’agit d’un module Odoo.

### 1.1.3 Organisation de l’entreprise

Le profil transmis ne contient ni organigramme, ni description des équipes, ni répartition officielle des responsabilités. Il n’est donc pas possible de décrire la structure hiérarchique ou les effectifs de Digital Choice à partir de cette seule source.

À titre descriptif uniquement, les services annoncés dans la brochure peuvent être regroupés en domaines fonctionnels : solutions ERP, développement d’applications, conseil en transformation digitale, infrastructure et fourniture de produits technologiques. Ce regroupement reflète le contenu de la brochure ; il ne prétend pas représenter l’organisation interne de l’entreprise.

## 1.2 Présentation du projet

ERP BASMAT est une application Web de gestion destinée à couvrir plusieurs processus associés aux appels d’offres et aux activités de construction. L’application comprend un tableau de bord, la gestion des utilisateurs et des rôles, le suivi des appels d’offres, la gestion de projets et de chantiers, la facturation, un espace de ressources humaines ainsi que des fonctions d’assistance par intelligence artificielle [2].

Sur le plan technique, le projet comporte un client Angular et un backend Spring Boot exposant des API REST. Les données sont persistées dans PostgreSQL. Le backend regroupe les différents domaines fonctionnels dans une application organisée par couches ; les éléments examinés ne montrent pas un ensemble de microservices autonomes [2, 3].

Le présent chapitre situe le projet dans son contexte, formule la problématique à partir des fonctionnalités et de l’architecture observées, puis présente les objectifs et la démarche de travail. Les constats portent sur le code et les documents disponibles ; ils ne remplacent pas une validation auprès des utilisateurs métier.

### 1.2.1 Contexte du projet

La gestion des appels d’offres, des projets de construction, des factures et des ressources humaines mobilise des informations et des règles propres à chaque domaine. ERP BASMAT vise à rassembler ces parcours dans une même application, à conserver les informations saisies et à donner aux utilisateurs une interface cohérente. Les routes du client et les contrôleurs du backend confirment la présence de ces principaux domaines [2].

Le projet comprend aussi des fonctions utilisant l’API Google Gemini depuis le backend. Elles incluent un assistant conversationnel et des analyses liées aux appels d’offres, notamment l’analyse des risques et l’estimation de coûts à partir des données disponibles. La configuration de l’intégration est effectuée côté serveur [3].

Le profil de Digital Choice présente des activités de développement logiciel et d’intégration de solutions numériques. Cela offre un contexte général cohérent avec la réalisation d’une application de gestion. En revanche, les sources ne démontrent ni que Digital Choice est l’organisme d’accueil juridiquement impliqué dans ce projet, ni que l’application décrit les processus internes de cette entreprise. Le domaine de la construction est celui couvert par BASMAT ; il ne doit pas être attribué à Digital Choice sans élément complémentaire.

## 1.3 Problématique

La problématique peut être formulée comme suit :

> **Comment concevoir et faire évoluer une application de gestion unique qui relie plusieurs processus métier, assure la cohérence et la persistance des données, contrôle les accès et intègre une IA générative sans confondre les faits enregistrés, les calculs déterministes et les recommandations produites par un modèle ?**

Cette question se décline en plusieurs enjeux techniques :

1. **Diversité des processus :** les appels d’offres, les chantiers, la facturation et les ressources humaines ont des règles et des statuts différents, qu’il faut représenter de manière cohérente.
2. **Cohérence des données :** les informations sont réparties entre des entités relationnelles et certaines données plus souples, notamment le workspace RH enregistré en JSONB. Les validations doivent préserver la cohérence lors des opérations métier.
3. **Contrôle des accès :** les pages et les API doivent être accessibles selon l’authentification et les rôles prévus.
4. **Usage responsable de l’IA :** les résultats générés doivent rester distincts des valeurs calculées par l’application. Pour les analyses d’appels d’offres, les montants issus des lignes BOQ sont préparés côté serveur ; une réponse générée ne constitue pas une source de prix de marché.
5. **Préparation à l’exploitation :** la configuration, les tests, la sécurité et le déploiement doivent être validés dans l’environnement cible avant toute mise en production.

Ces enjeux découlent de l’analyse de l’application et de son code. Ils ne prouvent pas l’existence de pertes ou de dysfonctionnements opérationnels chez l’organisme d’accueil ; une enquête ou une validation avec les utilisateurs serait nécessaire pour établir ces éléments.

## 1.4 Objectifs du projet

### 1.4.1 Objectif général

L’objectif général est de concevoir, réaliser et documenter une application Web modulaire permettant de centraliser plusieurs fonctions de gestion liées aux appels d’offres et aux activités de construction, tout en proposant une gestion des utilisateurs, des ressources humaines et une assistance par intelligence artificielle.

### 1.4.2 Objectifs spécifiques

#### 1.4.2.1 Objectifs fonctionnels

- Regrouper dans une interface Web les principales fonctions de gestion identifiées dans le projet.
- Gérer les utilisateurs, les rôles et l’accès aux espaces fonctionnels.
- Enregistrer et suivre les appels d’offres, leurs informations de workflow et leurs lignes de quantités et de prix.
- Suivre les projets et chantiers, leurs budgets, jalons, risques et informations associées.
- Gérer les factures et leur évolution selon les statuts prévus par l’application.
- Proposer un espace de gestion des ressources humaines comportant les fonctions visibles dans le produit.
- Présenter des indicateurs de synthèse calculés à partir des données disponibles.

Ces objectifs décrivent le périmètre constaté dans l’application ; ils ne signifient pas que tous les processus possibles d’un ERP sont couverts. En particulier, les sources examinées ne démontrent pas l’existence d’un module centralisé complet de stock, d’achats ou de gestion des fournisseurs.

#### 1.4.2.2 Objectifs techniques

- Mettre à disposition un client Web Angular et un backend organisé autour d’API REST Spring Boot.
- Persister les informations dans PostgreSQL et appliquer les règles de validation aux opérations métier.
- Structurer les domaines de gestion de manière à faciliter leur maintenance et leur évolution.
- Mettre en place l’authentification et les contrôles d’accès utilisés par le client et le serveur.
- Vérifier le comportement par des tests automatisés et des validations fonctionnelles.
- Préparer les paramètres d’exploitation et le déploiement en tenant compte des exigences de sécurité et de configuration de l’environnement.

#### 1.4.2.3 Objectifs liés à l’intelligence artificielle

- Proposer un assistant conversationnel qui peut répondre à partir d’un contexte ERP préparé par le backend.
- Générer des analyses de risque et de faisabilité ainsi que des estimations liées aux appels d’offres à partir des données disponibles.
- Distinguer les données persistées, les calculs effectués par le backend et les commentaires générés par Gemini.
- Conserver et rendre consultables les rapports d’analyse générés.
- Traiter explicitement les erreurs de configuration ou d’indisponibilité du service d’IA.
- Présenter clairement les limites des réponses génératives : les fonctions examinées ne démontrent pas une collecte automatique de prix de marché ni un moteur de prévision fondé sur des données externes.

## 1.5 Méthodologie de travail

Les sources disponibles comprennent le code du projet et un planning Gantt prévisionnel. Elles permettent de décrire une démarche par lots fonctionnels et des dates cibles, mais ne fournissent pas de backlog historique, de comptes rendus de réunions, ni de preuves de revues ou de rétrospectives Scrum. La méthode présentée ci-dessous distingue donc le planning documenté des pratiques agiles qui restent à confirmer [2, 4].

### 1.5.1 Déroulement général du projet

Le déroulement général représenté par les documents disponibles peut être résumé ainsi :

1. **Analyse et conception :** analyse des besoins, choix de l’architecture et conception de la base de données.
2. **Mise en place du socle :** authentification, utilisateurs, rôles et tableau de bord.
3. **Développement des domaines métier :** appels d’offres, intelligence des appels d’offres, chantiers, projets, facturation et ressources humaines.
4. **Intégration de l’assistant :** réalisation du parcours d’assistance fondé sur l’IA.
5. **Corrections et documentation :** traitement des anomalies et préparation de la documentation.
6. **Tests et validation :** vérifications fonctionnelles et tests finaux.

Cet enchaînement correspond aux lots inscrits au planning prévisionnel. Il ne constitue pas un historique vérifié de la réalisation : les dates doivent être comparées à l’avancement réel avant d’être présentées comme des dates d’exécution.

### 1.5.2 Organisation en sprints

Le document disponible est un **planning Gantt prévisionnel**, organisé en tâches qui se chevauchent, et non un calendrier de sprints Scrum attesté. À défaut de comptes rendus ou d’un backlog daté, il est plus exact de parler de lots de travail planifiés que de sprints effectivement réalisés [4].

| Lot planifié | Période prévisionnelle |
|---|---|
| Analyse des besoins | 20/05/2026 – 05/06/2026 |
| Architecture et base de données | 28/05/2026 – 20/06/2026 |
| Authentification, utilisateurs et rôles | 15/06/2026 – 05/07/2026 |
| Tableau de bord | 01/07/2026 – 20/07/2026 |
| Appels d’offres et workflow | 15/07/2026 – 20/08/2026 |
| Tender Intelligence | 10/08/2026 – 05/09/2026 |
| Chantiers et projets | 20/08/2026 – 15/09/2026 |
| Facturation et encaissements | 01/09/2026 – 01/10/2026 |
| Ressources humaines et paie | 15/09/2026 – 20/10/2026 |
| Assistant intelligent et intégration | 01/10/2026 – 25/10/2026 |
| Corrections et documentation | 26/10/2026 – 10/11/2026 |
| Tests finaux et validation | 11/11/2026 – 20/11/2026 |

Le Gantt prévoit également des tests fonctionnels continus du 01/07/2026 au 31/10/2026. Ces dates sont des cibles prévisionnelles et doivent être actualisées en fonction de l’avancement réel.

### 1.5.3 Suivi de l’avancement

Le planning permet de suivre les tâches, les périodes prévues et les chevauchements entre lots. Pour un suivi fiable, il convient de le compléter avec l’état réel de chaque tâche, les écarts de calendrier, les résultats obtenus et les difficultés rencontrées.

Le code comporte des tests automatisés côté backend et frontend. Ils peuvent contribuer au suivi de la qualité technique, mais leur présence ou leur réussite ne remplace ni une recette métier, ni une validation des exigences par les utilisateurs. Les documents consultés ne fournissent pas de journal d’avancement ni de comptes rendus permettant de confirmer la fréquence des points de suivi du projet.

### 1.5.4 Application de la méthodologie Scrum

Scrum organise le travail en itérations courtes et s’appuie notamment sur un Product Backlog, une planification de sprint, des incréments vérifiables, une revue et une rétrospective. Ce cadre peut être pertinent pour un projet composé de modules pouvant être développés et validés progressivement.

Toutefois, les éléments disponibles pour ERP BASMAT ne démontrent pas la tenue de ces événements ni l’existence des artefacts Scrum correspondants. Le Gantt présente des lots prévisionnels, dont les périodes se chevauchent, mais cela ne suffit pas à établir que le projet a été mené en Scrum. En l’absence de preuves complémentaires, il faut donc présenter Scrum comme un cadre méthodologique de référence ou une organisation à adopter, et non comme une pratique historique confirmée.

Pour documenter une application effective de Scrum, il faudrait compléter le dossier avec les rôles des participants, le backlog, la durée et les objectifs de chaque sprint, ainsi que les comptes rendus des revues et rétrospectives.

### 1.5.5 Apports de la méthodologie adoptée

La planification par domaines facilite la séparation des principaux chantiers fonctionnels et rend visibles leurs dépendances et périodes de chevauchement. Une démarche incrémentale permet également de vérifier progressivement l’authentification, les modules métier et l’intégration de l’IA, au lieu d’attendre la fin du projet pour effectuer les premières validations.

L’association d’un planning, de tests automatisés et de validations fonctionnelles peut aider à détecter les écarts plus tôt, à mieux maîtriser les changements et à rendre l’avancement plus lisible. Ces apports dépendent toutefois de la mise à jour régulière du planning et de la réalisation effective des validations. Les documents disponibles décrivent un planning prévisionnel et des tests présents dans le projet ; ils ne permettent pas, à eux seuls, de conclure que toutes ces pratiques ont été suivies pendant toute la durée du projet.

## Références utilisées

1. **Digital Choice**, *Profil de l’entreprise* (brochure institutionnelle en arabe), PDF fourni par l’utilisateur : [profile_ar_digital_choice.pdf](file:///C:/Users/Mohamed%20Amine/Downloads/profile_ar_digital_choice.pdf).
2. **ERP BASMAT**, code source frontend et backend présent dans l’espace de travail, notamment `frontend/src/app/app.routes.ts` et `backend/erp/src/main/java/com/basmat/erp`.
3. **ERP BASMAT**, configuration du backend et dépendances : `backend/erp/src/main/resources/application.properties` et `backend/erp/pom.xml`.
4. **ERP BASMAT**, [planning Gantt prévisionnel](Planning_Gantt_ERP_BASMAT_corrige.svg) couvrant la période du 20 mai au 20 novembre 2026.
