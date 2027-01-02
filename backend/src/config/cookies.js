import 'dotenv/config'
import { jwtConfig } from './jwt.js'

// ==========================================
// CONVERSION DES DURÉES EN MILLISECONDES
// ==========================================

function durationToMilliseconds(duration) {
  const match = /^([1-9]\d*)([smhd])$/.exec(duration)

  if (!match) {
    throw new Error('Durée de cookie invalide')
  }

  const value = Number(match[1])
  const unit = match[2]

  const units = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  }

  const milliseconds = value * units[unit]

  if (!Number.isSafeInteger(milliseconds)) {
    throw new Error('Durée de cookie trop élevée')
  }

  return milliseconds
}

// ==========================================
// CONFIGURATION COMMUNE
// ==========================================

const isDevelopment =
  process.env.NODE_ENV === 'development'

const baseCookieOptions = Object.freeze({
  httpOnly: true,
  secure: !isDevelopment,
  sameSite: 'strict',
})

// ==========================================
// NOMS DES COOKIES
// ==========================================

export const cookieNames = Object.freeze({
  access: 'accessToken',
  refresh: 'refreshToken',
})

// ==========================================
// ACCESS TOKEN COOKIE
// ==========================================

export const accessCookieOptions = Object.freeze({
  ...baseCookieOptions,

  path: '/api',

  maxAge: durationToMilliseconds(
    jwtConfig.accessExpiresIn
  ),
})

// ==========================================
// REFRESH TOKEN COOKIE
// ==========================================

export const refreshCookieOptions = Object.freeze({
  ...baseCookieOptions,

  path: '/api/auth',

  maxAge: durationToMilliseconds(
    jwtConfig.refreshExpiresIn
  ),
})

// ==========================================
// ENREGISTRER LES COOKIES
// ==========================================

export function setAuthCookies(
  res,
  accessToken,
  refreshToken
) {
  res.cookie(
    cookieNames.access,
    accessToken,
    accessCookieOptions
  )

  res.cookie(
    cookieNames.refresh,
    refreshToken,
    refreshCookieOptions
  )
}

// ==========================================
// SUPPRIMER LES COOKIES
// ==========================================

export function clearAuthCookies(res) {
  res.clearCookie(cookieNames.access, {
    ...baseCookieOptions,
    path: '/api',
  })

  res.clearCookie(cookieNames.refresh, {
    ...baseCookieOptions,
    path: '/api/auth',
  })
}