import express from 'express'

import {
  blockchainStatus,
  readCounter
} from '../controllers/blockchain.controller.js'

const router = express.Router()

// Vérifier la connexion Blockchain
router.get('/status', blockchainStatus)

// Lire le Smart Contract
router.get('/counter', readCounter)

export default router