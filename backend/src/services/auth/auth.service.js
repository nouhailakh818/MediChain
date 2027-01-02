import argon2 from 'argon2'
import jwt from 'jsonwebtoken'
import { randomBytes } from 'node:crypto'

import prisma from '../../config/prisma.js'
import * as repo from '../../repositories/auth.repository.js'

import {
  generateTokenPair,
  verifyRefreshToken,
  hashRefreshToken,
} from './token.service.js'

// ==========================================
// GESTION DES ERREURS D'AUTHENTIFICATION
// ==========================================

export class AuthError extends Error {
  constructor(message = 'Session invalide ou expirée') {
    super(message)
    this.name = 'AuthError'
    this.statusCode = 401
  }
}

// ==========================================
// PROTECTION CONTRE L'ÉNUMÉRATION
// ==========================================

let dummy

function dummyHash() {
  dummy ??= argon2.hash(randomBytes(32), {
    type: argon2.argon2id,
  })

  return dummy
}

// ==========================================
// JOURNALISATION DES ÉVÉNEMENTS
// ==========================================

function audit(action, userId, result, db = prisma) {
  return repo.createAuditLog(
    {
      action,
      userId,
      result,
      resourceType: 'AUTH',
    },
    db
  )
}

// ==========================================
// GESTION DES TENTATIVES REFUSÉES
// ==========================================

async function deny(action, userId = null) {
  await audit(action, userId, 'FAILURE')

  throw new AuthError(
    action === 'LOGIN'
      ? 'Identifiants invalides'
      : undefined
  )
}

// ==========================================
// FILTRAGE DU PROFIL UTILISATEUR
// ==========================================

function profile({
  id,
  email,
  role,
  doctor,
  patient,
}) {
  return {
    id,
    email,
    role,
    doctor,
    patient,
  }
}

// ==========================================
// CONSTRUCTION DE LA SESSION
// ==========================================

function session(user, { accessToken, refreshToken }) {
  return {
    user: profile(user),
    accessToken,
    refreshToken,
  }
}

// ==========================================
// 1. CONNEXION UTILISATEUR
// ==========================================

export async function login({ email, password }) {
  // Recherche de l'utilisateur
  const user = await repo.findUserByEmail(
    email.trim().toLowerCase()
  )

  // Vérification du mot de passe
  const hash = user?.passwordHash ?? await dummyHash()

  const matches = await argon2.verify(
    hash,
    password
  )

  // Vérification des identifiants et du compte
  if (!matches || !user?.isActive) {
    return deny('LOGIN', user?.id)
  }

  // Génération des tokens JWT
  const pair = generateTokenPair(user)

  // Enregistrement atomique de la session et de l'audit
  await prisma.$transaction(async (tx) => {
    await repo.saveRefreshToken(
      {
        userId: user.id,
        tokenHash: pair.tokenHash,
        expiresAt: pair.expiresAt,
      },
      tx
    )

    await audit(
      'LOGIN',
      user.id,
      'SUCCESS',
      tx
    )
  })

  return session(user, pair)
}

// ==========================================
// 2. RENOUVELLEMENT DE LA SESSION
// ==========================================

export async function refreshSession(refreshToken) {
  if (
    typeof refreshToken !== 'string' ||
    !refreshToken.trim()
  ) {
    return deny('REFRESH_TOKEN')
  }

  let payload

  try {
    payload = verifyRefreshToken(refreshToken)
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return deny('REFRESH_TOKEN')
    }

    throw error
  }

  // Recherche de l'utilisateur actuel
  const user = await repo.findUserById(payload.sub)

  if (!user?.isActive) {
    return deny('REFRESH_TOKEN', user?.id)
  }

  // Génération des nouveaux tokens
  const pair = generateTokenPair(user)

  // Rotation avec vérification de la session en base
  const rotated = await repo.rotateRefreshToken({
    userId: user.id,
    oldTokenHash: hashRefreshToken(refreshToken),
    newTokenHash: pair.tokenHash,
    expiresAt: pair.expiresAt,
  })

  if (!rotated) {
    return deny('REFRESH_TOKEN', user.id)
  }

  // Journalisation du renouvellement
  try {
    await audit(
      'REFRESH_TOKEN',
      user.id,
      'SUCCESS'
    )
  } catch (error) {
    await repo.revokeRefreshToken(pair.tokenHash)

    throw error
  }

  return session(user, pair)
}

// ==========================================
// 3. DÉCONNEXION INDIVIDUELLE
// ==========================================

export async function logout(refreshToken) {
  if (
    typeof refreshToken !== 'string' ||
    !refreshToken.trim()
  ) {
    return
  }

  const hash = hashRefreshToken(refreshToken)

  await prisma.$transaction(async (tx) => {
    const stored = await repo.findRefreshToken(
      hash,
      tx
    )

    if (
      stored &&
      await repo.revokeRefreshToken(hash, tx)
    ) {
      await audit(
        'LOGOUT',
        stored.userId,
        'SUCCESS',
        tx
      )
    }
  })
}

// ==========================================
// 4. RÉCUPÉRATION DU PROFIL CONNECTÉ
// ==========================================

export async function getCurrentUser(userId) {
  const user = await repo.findUserById(userId)

  if (!user?.isActive) {
    throw new AuthError()
  }

  return profile(user)
}

// ==========================================
// 5. DÉCONNEXION DE TOUTES LES SESSIONS
// ==========================================

export async function logoutAll(userId) {
  await getCurrentUser(userId)

  return prisma.$transaction(async (tx) => {
    const count = await repo.revokeAllRefreshTokens(
      userId,
      tx
    )

    await audit(
      'LOGOUT_ALL',
      userId,
      'SUCCESS',
      tx
    )

    return count
  })
}