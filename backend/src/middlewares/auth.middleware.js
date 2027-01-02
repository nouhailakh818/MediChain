import jwt from 'jsonwebtoken'

import {
  cookieNames,
} from '../config/cookies.js'

import {
  verifyAccessToken,
} from '../services/auth/token.service.js'

import {
  AuthError,
  getCurrentUser,
} from '../services/auth/auth.service.js'

// ==========================================
// RÉPONSE EN CAS D'AUTHENTIFICATION REFUSÉE
// ==========================================

function refuse(res) {
  return res.status(401).json({
    success: false,
    message: 'Authentification requise ou session invalide',
  })
}

// ==========================================
// CRÉATION DU MIDDLEWARE
// ==========================================

export function createAuthMiddleware(
  loadUser = getCurrentUser
) {
  return async function authenticate(req, res, next) {

    // Empêcher la mise en cache
    res.set('Cache-Control', 'no-store')

    // Récupérer l'Access Token
    const token = req.cookies?.[cookieNames.access]

    // Vérifier la présence du token
    if (
      typeof token !== 'string' ||
      !token.trim()
    ) {
      return refuse(res)
    }

    try {
      // Vérifier la signature et les claims JWT
      const payload = verifyAccessToken(token)

      // Vérifier l'utilisateur dans PostgreSQL
      const user = await loadUser(payload.sub)

      if (!user || user.id !== payload.sub) {
        return refuse(res)
      }

      // Transmettre l'identité authentifiée
      req.auth = Object.freeze({
        sub: user.id,
        role: user.role,
        jti: payload.jti,
      })

    } catch (error) {

      // JWT invalide, expiré ou compte désactivé
      if (
        error instanceof jwt.JsonWebTokenError ||
        error instanceof AuthError
      ) {
        return refuse(res)
      }

      // Erreur technique interne
      console.error(
        'Authentification :',
        error?.code ?? error?.name
      )

      return res.status(500).json({
        success: false,
        message: 'Erreur interne du serveur',
      })
    }

    // Autoriser le passage au middleware suivant
    return next()
  }
}

// ==========================================
// MIDDLEWARE UTILISÉ PAR EXPRESS
// ==========================================

export const requireAuth = createAuthMiddleware()