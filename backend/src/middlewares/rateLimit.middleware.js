import { rateLimit } from 'express-rate-limit'

// ==========================================
// CONFIGURATION COMMUNE
// ==========================================

const windowMs = 15 * 60 * 1000

// ==========================================
// 1. LIMITATION DES CONNEXIONS
// ==========================================

export const loginLimiter = rateLimit({
  windowMs,

  limit: 5,

  standardHeaders: 'draft-7',

  legacyHeaders: false,

  // Ne pas comptabiliser les connexions réussies
  skipSuccessfulRequests: true,

  message: {
    success: false,
    message:
      'Trop de tentatives de connexion. Réessayez plus tard.',
  },
})

// ==========================================
// 2. LIMITATION DU RENOUVELLEMENT JWT
// ==========================================

export const refreshLimiter = rateLimit({
  windowMs,

  limit: 30,

  standardHeaders: 'draft-7',

  legacyHeaders: false,

  message: {
    success: false,
    message:
      'Trop de demandes de renouvellement de session.',
  },
})

// ==========================================
// 3. LIMITATION GÉNÉRALE DES API
// ==========================================

export const apiLimiter = rateLimit({
  windowMs,

  limit: 300,

  standardHeaders: 'draft-7',

  legacyHeaders: false,

  message: {
    success: false,
    message:
      'Trop de requêtes. Veuillez réessayer plus tard.',
  },
})