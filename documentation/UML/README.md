# MediChain — Documentation UML

## Présentation

Cette documentation présente la conception UML de MediChain,
une application sécurisée de gestion des dossiers médicaux
basée sur la Blockchain Ethereum.

## 1. Diagramme de classes

- [Diagramme de classes](classes/class-diagram.puml)

## 2. Diagrammes de séquence

- [Authentification](sequences/authentication.puml)
- [Ajout d'une consultation](sequences/add-visit.puml)
- [Consultation de l'historique](sequences/medical-history.puml)
- [Vérification d'intégrité](sequences/integrity-verification.puml)

## 3. Diagrammes d'activité

- [Activité globale](activities/global-activity.puml)
- [Ajout d'une consultation](activities/add-visit-activity.puml)
- [Consultation de l'historique](activities/medical-history-activity.puml)

## 4. Diagrammes de déploiement

- [Architecture détaillée](deployment/deployment.puml)
- [Architecture simplifiée](deployment/deployment-simplified.puml)

## 5. Technologies représentées

- React.js et Tailwind CSS
- Node.js et Express.js
- PostgreSQL et Prisma ORM
- Ethereum, Solidity et Hardhat
- Ethers.js
- AES-256-GCM et SHA-256
- JWT et Argon2id

## 6. Visualisation

1. Installer Visual Studio Code.
2. Installer l'extension PlantUML.
3. Ouvrir un fichier .puml.
4. Utiliser Alt + D pour afficher le diagramme.

## 7. Périmètre

Les diagrammes représentent l'architecture cible du prototype.
Certaines fonctionnalités sont encore en cours de développement.

Le projet utilise exclusivement des données médicales fictives.