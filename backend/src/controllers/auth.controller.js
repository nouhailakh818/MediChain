import * as authService from '../services/auth/auth.service.js'

import {
  cookieNames,
  setAuthCookies,
  clearAuthCookies,
} from '../config/cookies.js'

// ==========================================
// GESTION CENTRALISÉE DES ERREURS
// ==========================================

function handleAuthError(res, error) {
  if (error instanceof authService.AuthError) {
    return res.status(401).json({
      success: false,
      message: error.message,
    })
  }

  // Ne pas exposer les données sensibles
  console.error(
    'Auth Controller Error:',
    error?.code ?? error?.name ?? 'UnknownError'
  )

  return res.status(500).json({
    success: false,
    message: 'Erreur interne du serveur',
  })
}

// ==========================================
// PROTECTION CONTRE LA MISE EN CACHE
// ==========================================

function preventCache(res) {
  res.set('Cache-Control', 'no-store')
}

// ==========================================
// 1. CONNEXION
// POST /api/auth/login
// ==========================================

export async function login(req, res) {
  preventCache(res)

  try {
    // Données validées par Zod
    const { email, password } = req.validatedBody

    // Authentification
    const result = await authService.login({
      email,
      password,
    })

    // Enregistrement des cookies HttpOnly
    setAuthCookies(
      res,
      result.accessToken,
      result.refreshToken
    )

    // Retourner uniquement le profil utilisateur
    return res.status(200).json({
      success: true,
      message: 'Connexion réussie',
      data: {
        user: result.user,
      },
    })
  } catch (error) {
    return handleAuthError(res, error)
  }
}

// ==========================================
// 2. RENOUVELLEMENT DE LA SESSION
// POST /api/auth/refresh
// ==========================================

export async function refresh(req, res) {
  preventCache(res)

  try {
    // Récupération du Refresh Token
    const refreshToken =
      req.cookies?.[cookieNames.refresh]

    // Vérification et rotation
    const result =
      await authService.refreshSession(refreshToken)

    // Installation des nouveaux cookies
    setAuthCookies(
      res,
      result.accessToken,
      result.refreshToken
    )

    return res.status(200).json({
      success: true,
      message: 'Session renouvelée avec succès',
      data: {
        user: result.user,
      },
    })
  } catch (error) {
    // Supprimer les cookies si la session est invalide
    if (error instanceof authService.AuthError) {
      clearAuthCookies(res)
    }

    return handleAuthError(res, error)
  }
}

// ==========================================
// 3. DÉCONNEXION INDIVIDUELLE
// POST /api/auth/logout
// ==========================================

export async function logout(req, res) {
  preventCache(res)

  try {
    const refreshToken =
      req.cookies?.[cookieNames.refresh]

    // Révocation de la session dans PostgreSQL
    await authService.logout(refreshToken)

    // Suppression des cookies
    clearAuthCookies(res)

    return res.status(200).json({
      success: true,
      message: 'Déconnexion réussie',
    })
  } catch (error) {
    // Supprimer les cookies locaux même en cas d'erreur
    clearAuthCookies(res)

    return handleAuthError(res, error)
  }
}

// ==========================================
// 4. DÉCONNEXION DE TOUTES LES SESSIONS
// POST /api/auth/logout-all
// ==========================================

export async function logoutAll(req, res) {
  preventCache(res)

  try {
    // Identité fournie par le futur middleware JWT
    const userId = req.auth?.sub

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentification obligatoire',
      })
    }

    // Révocation de toutes les sessions
    const revokedSessions =
      await authService.logoutAll(userId)

    clearAuthCookies(res)

    return res.status(200).json({
      success: true,
      message: 'Toutes les sessions ont été révoquées',
      data: {
        revokedSessions,
      },
    })
  } catch (error) {
    return handleAuthError(res, error)
  }
}

// ==========================================
// 5. PROFIL DE L'UTILISATEUR CONNECTÉ
// GET /api/auth/me
// ==========================================

export async function getMe(req, res) {
  preventCache(res)

  try {
    const userId = req.auth?.sub

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentification obligatoire',
      })
    }

    // Récupération du profil actuel
    const user =
      await authService.getCurrentUser(userId)

    return res.status(200).json({
      success: true,
      message: 'Profil récupéré avec succès',
      data: {
        user,
      },
    })
  } catch (error) {
    return handleAuthError(res, error)
  }
}