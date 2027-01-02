import 'dotenv/config'

// ==========================================
// CONFIGURATION DE L'ORIGINE AUTORISÉE
// ==========================================

const frontendUrl = process.env.FRONTEND_URL

if (!frontendUrl) {
  throw new Error('FRONTEND_URL manquante')
}

const frontend = new URL(frontendUrl)

if (!['http:', 'https:'].includes(frontend.protocol)) {
  throw new Error('Protocole FRONTEND_URL invalide')
}

if (
  process.env.NODE_ENV === 'production' &&
  frontend.protocol !== 'https:'
) {
  throw new Error('HTTPS obligatoire en production')
}

const allowedOrigin = frontend.origin

// ==========================================
// MÉTHODES SANS MODIFICATION DE DONNÉES
// ==========================================

const safeMethods = new Set([
  'GET',
  'HEAD',
  'OPTIONS',
])

// ==========================================
// MIDDLEWARE DE PROTECTION CSRF
// ==========================================

export function csrfProtection(req, res, next) {

  // Autoriser les méthodes de lecture
  if (safeMethods.has(req.method)) {
    return next()
  }

  const origin = req.get('Origin')

  const csrfHeader = req.get('X-CSRF-Protection')

  // Vérifier l'origine de la requête
  if (origin !== allowedOrigin) {
    return res.status(403).json({
      success: false,
      message: 'Origine de la requête non autorisée',
    })
  }

  // Vérifier l'en-tête personnalisé
  if (csrfHeader !== '1') {
    return res.status(403).json({
      success: false,
      message: 'Vérification CSRF échouée',
    })
  }

  return next()
}