import { Router } from 'express'
import { timingSafeEqual } from 'node:crypto'

import {
  getContractStatus,
  createVisitProof,
  verifyVisit,
  getProof,
  checkVisitExists,
  getHash,
} from '../controllers/medicalRecord.controller.js'

const router = Router()

// ==========================================
// MIDDLEWARE TEMPORAIRE DE DÉVELOPPEMENT
// ==========================================

function requireLocalTestAccess(req, res, next) {
  const localAddresses = [
    '127.0.0.1',
    '::1',
    '::ffff:127.0.0.1',
  ]

  const expectedKey = process.env.BLOCKCHAIN_TEST_API_KEY
  const providedKey = req.get('X-Test-Key')

  // Autoriser uniquement les tests locaux
  if (
    process.env.NODE_ENV !== 'development' ||
    !localAddresses.includes(req.socket.remoteAddress) ||
    !expectedKey
  ) {
    return res.status(403).json({
      success: false,
      message: 'Accès aux tests blockchain interdit',
    })
  }

  // Vérification de la clé de test
  if (!providedKey) {
    return res.status(401).json({
      success: false,
      message: 'Clé de test obligatoire',
    })
  }

  const expected = Buffer.from(expectedKey)
  const provided = Buffer.from(providedKey)

  if (
    expected.length !== provided.length ||
    !timingSafeEqual(expected, provided)
  ) {
    return res.status(401).json({
      success: false,
      message: 'Clé de test invalide',
    })
  }

  next()
}

// ==========================================
// 1. GET - Statut du Smart Contract
// ==========================================

router.get('/status', getContractStatus)

// Protection des routes suivantes
router.use(requireLocalTestAccess)

// ==========================================
// 2. POST - Enregistrer une preuve
// ==========================================

router.post('/proofs', createVisitProof)

// ==========================================
// 3. POST - Vérifier une empreinte
// ==========================================

router.post('/verify', verifyVisit)

// ==========================================
// 4. GET - Récupérer une preuve
// ==========================================

router.get('/proofs/:visitId', getProof)

// ==========================================
// 5. GET - Vérifier l'existence d'une preuve
// ==========================================

router.get('/exists/:visitId', checkVisitExists)

// ==========================================
// 6. GET - Récupérer une empreinte
// ==========================================

router.get('/hash/:visitId', getHash)

export default router