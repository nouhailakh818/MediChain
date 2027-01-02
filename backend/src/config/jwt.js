import 'dotenv/config'
import { z } from 'zod'

// Validation des variables JWT
const jwtSchema = z.object({
  JWT_ACCESS_SECRET: z.string().regex(/^[a-f0-9]{128}$/i),

  JWT_REFRESH_SECRET: z.string().regex(/^[a-f0-9]{128}$/i),

  JWT_EXPIRES_IN: z.string().regex(/^[1-9]\d*[smhd]$/),

  JWT_REFRESH_EXPIRES_IN: z.string().regex(/^[1-9]\d*[smhd]$/),

  JWT_ISSUER: z.string().trim().min(1),

  JWT_AUDIENCE: z.string().trim().min(1),
})

const result = jwtSchema.safeParse(process.env)

if (!result.success) {
  const fields = result.error.issues.map(
    (issue) => issue.path.join('.')
  )

  throw new Error(
    `Configuration JWT invalide : ${fields.join(', ')}`
  )
}

const env = result.data

// Vérification de la séparation des secrets
if (
  env.JWT_ACCESS_SECRET.toLowerCase() ===
  env.JWT_REFRESH_SECRET.toLowerCase()
) {
  throw new Error(
    'Les secrets Access et Refresh doivent être différents'
  )
}

// Configuration centralisée
export const jwtConfig = Object.freeze({
  accessSecret: Buffer.from(env.JWT_ACCESS_SECRET, 'hex'),
  refreshSecret: Buffer.from(env.JWT_REFRESH_SECRET, 'hex'),

  accessExpiresIn: env.JWT_EXPIRES_IN,
  refreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN,

  issuer: env.JWT_ISSUER,
  audience: env.JWT_AUDIENCE,

  algorithm: 'HS256',
})