import { Router } from 'express'

// ==========================================
// CONTRÔLEUR D'AUTHENTIFICATION
// ==========================================

import {
  login,
  refresh,
  logout,
  logoutAll,
  getMe,
} from '../controllers/auth.controller.js'

// ==========================================
// VALIDATION DES DONNÉES
// ==========================================

import {
  validateLogin,
} from '../validators/auth.validator.js'

// ==========================================
// MIDDLEWARE JWT
// ==========================================

import {
  requireAuth,
} from '../middlewares/auth.middleware.js'

// ==========================================
// PROTECTION CSRF
// ==========================================

import {
  csrfProtection,
} from '../middlewares/csrf.middleware.js'

// ==========================================
// RATE LIMITING
// ==========================================

import {
  loginLimiter,
  refreshLimiter,
} from '../middlewares/rateLimit.middleware.js'

// ==========================================
// INITIALISATION DU ROUTEUR
// ==========================================

const router = Router()

// Protection CSRF de toutes les routes d'authentification
router.use(csrfProtection)

// ==========================================
// 1. CONNEXION
// POST /api/auth/login
// ==========================================

router.post(
  '/login',
  loginLimiter,
  validateLogin,
  login
)

// ==========================================
// 2. RENOUVELLEMENT DE LA SESSION
// POST /api/auth/refresh
// ==========================================

router.post(
  '/refresh',
  refreshLimiter,
  refresh
)

// ==========================================
// 3. DÉCONNEXION INDIVIDUELLE
// POST /api/auth/logout
// ==========================================

router.post(
  '/logout',
  logout
)

// ==========================================
// 4. DÉCONNEXION GLOBALE
// POST /api/auth/logout-all
// ==========================================

router.post(
  '/logout-all',
  requireAuth,
  logoutAll
)

// ==========================================
// 5. PROFIL CONNECTÉ
// GET /api/auth/me
// ==========================================

router.get(
  '/me',
  requireAuth,
  getMe
)

export default router