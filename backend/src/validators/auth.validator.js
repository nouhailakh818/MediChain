import { z } from 'zod'

// ==========================================
// VALIDATION DE L'EMAIL
// ==========================================

const emailSchema = z
  .string({
    error: 'L’adresse email est obligatoire',
  })
  .trim()
  .toLowerCase()
  .min(1, 'L’adresse email est obligatoire')
  .max(254, 'L’adresse email est trop longue')
  .pipe(
    z.email({
      error: 'Le format de l’adresse email est invalide',
    })
  )

// ==========================================
// VALIDATION DU MOT DE PASSE
// ==========================================

const passwordSchema = z
  .string({
    error: 'Le mot de passe est obligatoire',
  })
  .min(1, 'Le mot de passe est obligatoire')
  .max(1024, 'Le mot de passe est trop long')

// ==========================================
// SCHÉMA DE CONNEXION
// ==========================================

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: passwordSchema,
})

// ==========================================
// MIDDLEWARE DE VALIDATION
// ==========================================

export function validateLogin(req, res, next) {
  const result = loginSchema.safeParse(req.body)

  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',

      message:
        issue.code === 'unrecognized_keys'
          ? 'Champs supplémentaires non autorisés'
          : issue.message,
    }))

    return res.status(400).json({
      success: false,
      message: 'Données de connexion invalides',
      errors,
    })
  }

  // Données validées et normalisées
  req.validatedBody = result.data

  next()
}