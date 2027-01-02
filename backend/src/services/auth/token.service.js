import jwt from 'jsonwebtoken'
import { createHash, randomUUID } from 'node:crypto'
import { jwtConfig as config } from '../../config/jwt.js'

// ==========================================
// VALIDATION DES IDENTIFIANTS ET DES RÔLES
// ==========================================

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i

const validId = value =>
  typeof value === 'string' && uuid.test(value)

const validRole = value =>
  value === 'DOCTOR' || value === 'PATIENT'

// ==========================================
// SIGNATURE DES TOKENS JWT
// ==========================================

function sign(userId, tokenType, role) {
  if (!validId(userId)) {
    throw new TypeError('Identifiant utilisateur invalide')
  }

  const access = tokenType === 'access'

  if (access && !validRole(role)) {
    throw new TypeError('Rôle invalide')
  }

  return jwt.sign(
    access ? { tokenType, role } : { tokenType },

    access
      ? config.accessSecret
      : config.refreshSecret,

    {
      algorithm: config.algorithm,
      issuer: config.issuer,
      audience: config.audience,
      subject: userId,
      jwtid: randomUUID(),

      expiresIn: access
        ? config.accessExpiresIn
        : config.refreshExpiresIn,
    }
  )
}

// ==========================================
// 1. GÉNÉRER UN ACCESS TOKEN
// ==========================================

export function generateAccessToken(user) {
  return sign(user.id, 'access', user.role)
}

// ==========================================
// 2. GÉNÉRER UN REFRESH TOKEN
// ==========================================

export function generateRefreshToken(userId) {
  return sign(userId, 'refresh')
}

// ==========================================
// VÉRIFICATION DES TOKENS JWT
// ==========================================

function verify(token, expectedType) {
  const access = expectedType === 'access'

  const payload = jwt.verify(
    token,

    access
      ? config.accessSecret
      : config.refreshSecret,

    {
      algorithms: [config.algorithm],
      issuer: config.issuer,
      audience: config.audience,
    }
  )

  if (
    payload.tokenType !== expectedType ||
    !validId(payload.sub) ||
    !validId(payload.jti) ||
    !Number.isSafeInteger(payload.exp) ||
    !Number.isSafeInteger(payload.iat) ||
    payload.exp <= payload.iat ||
    (access && !validRole(payload.role))
  ) {
    throw new jwt.JsonWebTokenError(
      'Contenu JWT invalide'
    )
  }

  return payload
}

// ==========================================
// 3. VÉRIFIER UN ACCESS TOKEN
// ==========================================

export function verifyAccessToken(token) {
  return verify(token, 'access')
}

// ==========================================
// 4. VÉRIFIER UN REFRESH TOKEN
// ==========================================

// Le service d'authentification devra également
// vérifier la session dans PostgreSQL.

export function verifyRefreshToken(token) {
  return verify(token, 'refresh')
}

// ==========================================
// 5. HACHER LE REFRESH TOKEN AVEC SHA-256
// ==========================================

export function hashRefreshToken(token) {
  if (typeof token !== 'string' || !token.trim()) {
    throw new TypeError('Refresh Token manquant')
  }

  return createHash('sha256')
    .update(token, 'utf8')
    .digest('hex')
}

// ==========================================
// 6. GÉNÉRER LA PAIRE DE TOKENS
// ==========================================

export function generateTokenPair(user) {
  const accessToken = generateAccessToken(user)

  const refreshToken = generateRefreshToken(user.id)

  const { exp } = verifyRefreshToken(refreshToken)

  return {
    accessToken,
    refreshToken,
    tokenHash: hashRefreshToken(refreshToken),
    expiresAt: new Date(exp * 1000),
  }
}