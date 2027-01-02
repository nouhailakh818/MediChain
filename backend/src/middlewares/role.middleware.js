// ==========================================
// RÔLES DISPONIBLES DANS MEDICHAIN
// ==========================================

const roles = ['DOCTOR', 'PATIENT']

// ==========================================
// MIDDLEWARE GÉNÉRIQUE DE CONTRÔLE DES RÔLES
// ==========================================

export function requireRole(...allowed) {

  // Vérification de la configuration des rôles
  if (
    !allowed.length ||
    allowed.some(role => !roles.includes(role))
  ) {
    throw new TypeError(
      'Configuration des rôles invalide'
    )
  }

  return (req, res, next) => {

    // Récupération de l'identité authentifiée
    const auth = req.auth

    // Vérification de l'authentification
    if (
      typeof auth?.sub !== 'string' ||
      !auth.sub.trim()
    ) {
      return res.status(401).json({
        success: false,
        message: 'Authentification obligatoire',
      })
    }

    // Vérification du rôle
    if (!allowed.includes(auth.role)) {
      return res.status(403).json({
        success: false,
        message: 'Accès interdit',
      })
    }

    // Autorisation accordée
    return next()
  }
}

// ==========================================
// ACCÈS RÉSERVÉ AUX MÉDECINS
// ==========================================

export const requireDoctor = requireRole('DOCTOR')

// ==========================================
// ACCÈS RÉSERVÉ AUX PATIENTS
// ==========================================

export const requirePatient = requireRole('PATIENT')