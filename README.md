# MediChain

Application sécurisée de gestion des dossiers médicaux
basée sur la technologie Blockchain.

## Objectifs

- Sécuriser les dossiers médicaux.
- Garantir la confidentialité des données.
- Vérifier l'intégrité des consultations.
- Assurer la traçabilité des enregistrements.
- Contrôler les accès aux informations médicales.

## Fonctionnalités prévues

- Authentification des médecins et patients.
- Ajout des consultations médicales.
- Consultation de l'historique médical.
- Chiffrement AES-256-GCM.
- Vérification d'intégrité avec SHA-256.
- Enregistrement des empreintes sur la Blockchain.

## Technologies

### Frontend

- React.js
- Vite
- Tailwind CSS
- Axios
- React Router DOM

### Backend

- Node.js
- Express.js
- PostgreSQL
- Prisma ORM
- JWT
- Argon2

### Blockchain

- Ethereum
- Hardhat 3
- Solidity
- Ethers.js
- Mocha
- Chai

## Architecture

- frontend/ : Application React
- backend/ : API REST
- blockchain/ : Smart Contracts
- database/ : Documentation de la base de données
- documentation/ : UML et rapport
- postman/ : Collections de tests API

## Ports locaux

| Service | Port |
|---------|------|
| Frontend | 5173 |
| Backend | 5000 |
| PostgreSQL | 5432 |
| Blockchain | 8545 |

## Sécurité

Les fichiers .env ne doivent jamais être publiés.
Chaque membre configure ses propres variables locales.

Le projet utilise uniquement des données fictives.

## Équipe

- Nouhaila Khabar
- Nom du deuxième membre

## Contexte

Projet universitaire du module Sécurité.