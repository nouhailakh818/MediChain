# MediChain — MedicalRecord Smart Contract

## 1. Objectif

Le Smart Contract MedicalRecord permet de garantir
l'intégrité des consultations médicales grâce à
l'enregistrement de preuves sur la blockchain.

Les données médicales ne sont jamais enregistrées
directement sur la blockchain.

## 2. Technologies

- Solidity 0.8.39
- Hardhat 3
- Ethers.js 6
- OpenZeppelin Contracts
- Mocha
- Chai

## 3. Installation

Depuis le dossier blockchain :

```powershell
npm install
```

## 4. Compilation

```powershell
npx hardhat build
```

## 5. Tests unitaires

```powershell
npx hardhat test test/MedicalRecord.js
```

Résultat obtenu : 8 tests réussis.

## 6. Démarrage de la blockchain locale

```powershell
npx hardhat node
```

- RPC URL : http://127.0.0.1:8545
- Chain ID : 31337

Conserver ce terminal ouvert.

## 7. Déploiement

Dans un deuxième terminal, depuis blockchain :

```powershell
npx hardhat ignition deploy ./ignition/modules/MedicalRecord.ts --network localhost
```

Copier l'adresse obtenue dans la variable
MEDICAL_RECORD_ADDRESS du fichier backend/.env.

## 8. Exportation de l'ABI

```powershell
node scripts/export-abi.js
```

Destination :

backend/src/contracts/MedicalRecordABI.json

## 9. Gestion des autorisations

| Compte | Responsabilité |
|---|---|
| Account 0 | Propriétaire du contrat |
| Account 1 | Signataire autorisé du backend |

Ces comptes sont exclusivement réservés aux tests locaux.

## 10. Fonctions principales

| Fonction | Description |
|---|---|
| addVisit | Enregistrer une preuve |
| verifyVisit | Vérifier une empreinte |
| getVisitProof | Récupérer une preuve |
| getVisitHash | Récupérer une empreinte |
| visitExists | Vérifier l'existence |
| authorizeWriter | Autoriser un signataire |
| revokeWriter | Révoquer un signataire |

## 11. Intégration backend

Le backend Express communique avec le Smart Contract
à travers Ethers.js.

Depuis le dossier backend :

```powershell
npm install
npm run dev
```

Test du service blockchain :

```powershell
node scripts/test-medical-record.js
```

## 12. API REST

| Méthode | Endpoint |
|---|---|
| GET | /api/medical-record/status |
| POST | /api/medical-record/proofs |
| POST | /api/medical-record/verify |
| GET | /api/medical-record/proofs/:visitId |
| GET | /api/medical-record/exists/:visitId |
| GET | /api/medical-record/hash/:visitId |

Les routes de preuve utilisent temporairement une clé
de test locale via l'en-tête X-Test-Key.

Configurer BLOCKCHAIN_TEST_API_KEY dans backend/.env
et dans l'environnement local Postman.

## 13. Tests d'intégration

Collection disponible dans :

postman/MediChain.postman_collection.json

| Catégorie | Résultat |
|---|---|
| Tests unitaires Solidity via Mocha | 8/8 |
| Tests du service backend | 8/8 |
| Tests Postman | 13/13 |

## 14. Sécurité et limites

- Utilisation d'identifiants UUID convertis en bytes32.
- Utilisation d'empreintes SHA-256.
- Interdiction du remplacement des preuves.
- Vérification des signataires autorisés.
- Séparation du propriétaire et du signataire.
- Détection des modifications de données.
- Aucune donnée médicale en clair sur la blockchain.
- Les empreintes et métadonnées restent visibles.
- Une empreinte conforme ne garantit pas la véracité
  des données initiales.
- Une indisponibilité du réseau ne prouve pas une fraude.
- Le redémarrage de Hardhat peut effacer les preuves locales.

L'authentification JWT, les autorisations métier et
le chiffrement AES-256-GCM seront intégrés dans les
prochaines étapes du projet.