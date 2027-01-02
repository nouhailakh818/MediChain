import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import argon2 from 'argon2'

import prisma from '../../src/config/prisma.js'

import * as auth from '../../src/services/auth/auth.service.js'

import {
  verifyAccessToken,
  hashRefreshToken,
  generateRefreshToken,
} from '../../src/services/auth/token.service.js'

// ==========================================
// PROTECTION DE LA BASE DE DONNÉES
// ==========================================

const url = new URL(process.env.DATABASE_URL)

assert.ok(
  process.env.NODE_ENV === 'development' &&
  ['localhost', '127.0.0.1', '[::1]'].includes(
    url.hostname
  ) &&
  url.pathname === '/medichain' &&
  (url.searchParams.get('schema') ?? 'public') === 'public',

  'Base locale medichain en développement uniquement'
)

// ==========================================
// PRÉPARATION DES DONNÉES FICTIVES
// ==========================================

const password = randomUUID()

let passwordHash

before(async () => {
  passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
  })
})

after(async () => {
  await prisma.$disconnect()
})

// ==========================================
// CRÉATION D'UN UTILISATEUR TEMPORAIRE
// ==========================================

async function account(
  t,
  role = 'PATIENT',
  isActive = true
) {
  const email =
    'auth-' + randomUUID() + '@medichain.test'

  const { id } = await prisma.user.create({
    data: {
      email,
      role,
      isActive,
      passwordHash,
    },

    select: {
      id: true,
    },
  })

  // Nettoyage automatique après chaque test
  t.after(async () => {
    await prisma.$transaction([
      prisma.auditLog.deleteMany({
        where: { userId: id },
      }),

      prisma.refreshToken.deleteMany({
        where: { userId: id },
      }),

      prisma.user.delete({
        where: { id },
      }),
    ])
  })

  return {
    id,
    email,
    login: () => auth.login({
      email,
      password,
    }),
  }
}

// ==========================================
// COMPTER LES SESSIONS NON RÉVOQUÉES
// ==========================================

const count = (userId) =>
  prisma.refreshToken.count({
    where: {
      userId,
      revoked: false,
    },
  })

// ==========================================
// VÉRIFICATION DES JOURNAUX D'AUDIT
// ==========================================

async function audited(
  userId,
  action,
  result = 'SUCCESS'
) {
  const n = await prisma.auditLog.count({
    where: {
      userId,
      action,
      result,
    },
  })

  assert.ok(n > 0)
}

// ==========================================
// VÉRIFICATION DES REFUS D'AUTHENTIFICATION
// ==========================================

const denied = (promise) =>
  assert.rejects(
    promise,
    (error) =>
      error instanceof auth.AuthError &&
      error.statusCode === 401
  )

// ==========================================
// TESTS 1 ET 2 - CONNEXION MÉDECIN ET PATIENT
// ==========================================

for (const role of ['DOCTOR', 'PATIENT']) {
  test('Connexion et audit ' + role, async (t) => {
    const u = await account(t, role)

    const s = await u.login()

    assert.equal(s.user.role, role)

    assert.equal(
      verifyAccessToken(s.accessToken).sub,
      u.id
    )

    assert.ok(!('passwordHash' in s.user))
    assert.ok(!('tokenHash' in s))

    const row =
      await prisma.refreshToken.findUniqueOrThrow({
        where: {
          tokenHash: hashRefreshToken(s.refreshToken),
        },
      })

    assert.equal(row.userId, u.id)
    assert.equal(row.revoked, false)

    await audited(u.id, 'LOGIN')
  })
}

// ==========================================
// TEST 3 - MAUVAIS MOT DE PASSE
// ==========================================

test('Mauvais mot de passe : refus et audit', async (t) => {
  const u = await account(t)

  await denied(
    auth.login({
      email: u.email,
      password: 'incorrect',
    })
  )

  assert.equal(await count(u.id), 0)

  await audited(
    u.id,
    'LOGIN',
    'FAILURE'
  )
})

// ==========================================
// TEST 4 - COMPTE DÉSACTIVÉ
// ==========================================

test('Compte désactivé : connexion refusée', async (t) => {
  const u = await account(t, 'DOCTOR', false)

  await denied(u.login())

  assert.equal(await count(u.id), 0)
})

// ==========================================
// TEST 5 - CONFIDENTIALITÉ DU PROFIL
// ==========================================

test('Profil sans données secrètes', async (t) => {
  const u = await account(t)

  const profile = await auth.getCurrentUser(u.id)

  assert.equal(profile.email, u.email)

  assert.ok(!('passwordHash' in profile))
})

// ==========================================
// TEST 6 - ROTATION DES TOKENS
// ==========================================

test('Rotation et refus de réutilisation', async (t) => {
  const u = await account(t)

  const old = await u.login()

  const fresh = await auth.refreshSession(
    old.refreshToken
  )

  assert.ok(
    fresh.refreshToken !== old.refreshToken
  )

  assert.equal(
    verifyAccessToken(fresh.accessToken).sub,
    u.id
  )

  await denied(
    auth.refreshSession(old.refreshToken)
  )

  assert.equal(await count(u.id), 1)

  await audited(
    u.id,
    'REFRESH_TOKEN'
  )

  await audited(
    u.id,
    'REFRESH_TOKEN',
    'FAILURE'
  )
})

// ==========================================
// TEST 7 - TOKEN ABSENT DE POSTGRESQL
// ==========================================

test('JWT signé mais sans session enregistrée', async (t) => {
  const u = await account(t)

  await denied(
    auth.refreshSession(
      generateRefreshToken(u.id)
    )
  )

  assert.equal(await count(u.id), 0)
})

// ==========================================
// TEST 8 - DÉSACTIVATION APRÈS CONNEXION
// ==========================================

test('Désactivation après connexion', async (t) => {
  const u = await account(t)

  const s = await u.login()

  await prisma.user.update({
    where: {
      id: u.id,
    },

    data: {
      isActive: false,
    },
  })

  await denied(
    auth.refreshSession(s.refreshToken)
  )

  await denied(
    auth.getCurrentUser(u.id)
  )
})

// ==========================================
// TEST 9 - DÉCONNEXION INDIVIDUELLE
// ==========================================

test('Déconnexion répétée et refus du renouvellement',
  async (t) => {
    const u = await account(t)

    const s = await u.login()

    await auth.logout(s.refreshToken)

    await auth.logout(s.refreshToken)

    await auth.logout()

    await denied(
      auth.refreshSession(s.refreshToken)
    )

    assert.equal(await count(u.id), 0)

    await audited(u.id, 'LOGOUT')
  }
)

// ==========================================
// TEST 10 - DÉCONNEXION GLOBALE
// ==========================================

test('Déconnexion globale limitée au compte', async (t) => {
  const a = await account(t)
  const b = await account(t)

  await a.login()
  await a.login()
  await b.login()

  assert.equal(
    await auth.logoutAll(a.id),
    2
  )

  assert.equal(await count(a.id), 0)
  assert.equal(await count(b.id), 1)

  await audited(a.id, 'LOGOUT_ALL')
})