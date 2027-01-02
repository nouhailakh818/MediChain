import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID, randomBytes, createHash } from 'node:crypto'
import prisma from '../../src/config/prisma.js'

import {
  saveRefreshToken,
  findRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
  revokeAllRefreshTokens,
  createAuditLog,
} from '../../src/repositories/auth.repository.js'

// ==========================================
// VÉRIFICATION DE L'ENVIRONNEMENT
// ==========================================

// Le module prisma.js charge le .env du backend.
const url = new URL(process.env.DATABASE_URL)

assert.ok(
  process.env.NODE_ENV === 'development' &&
  ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
  url.pathname === '/medichain' &&
  (url.searchParams.get('schema') ?? 'public') === 'public',
  'Tests réservés à la base locale medichain en développement'
)

// ==========================================
// DÉCONNEXION APRÈS LES TESTS
// ==========================================

after(async () => {
  await prisma.$disconnect()
})

// ==========================================
// FONCTIONS UTILITAIRES
// ==========================================

// Générer une empreinte SHA-256 aléatoire
const hash = () =>
  createHash('sha256')
    .update(randomBytes(32))
    .digest('hex')

// Générer une date d'expiration dans une heure
const future = () => new Date(Date.now() + 3600000)

// ==========================================
// CRÉATION D'UN UTILISATEUR TEMPORAIRE
// ==========================================

async function account(t) {
  const email = 'repo-' + randomUUID() + '@medichain.test'

  const { id } = await prisma.user.create({
    data: {
      email,
      passwordHash: 'TEST-ONLY-NO-LOGIN',
      role: 'PATIENT',
      isActive: true,
    },

    select: {
      id: true,
    },
  })

  // Nettoyage après chaque test
  t.after(async () => {
    // AuditLog utilise Restrict.
    // Supprimer les journaux avant le compte.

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

  return id
}

// ==========================================
// CRÉATION D'UN REFRESH TOKEN DE TEST
// ==========================================

async function issue(userId, expiresAt = future()) {
  const tokenHash = hash()

  const row = await saveRefreshToken({
    userId,
    tokenHash,
    expiresAt,
  })

  return { row, tokenHash }
}

// ==========================================
// ROTATION D'UN REFRESH TOKEN
// ==========================================

function rotate(userId, oldTokenHash, newTokenHash = hash()) {
  return rotateRefreshToken({
    userId,
    oldTokenHash,
    newTokenHash,
    expiresAt: future(),
  })
}

// ==========================================
// TEST 01 — ENREGISTREMENT ET LECTURE
// ==========================================

test('01 Enregistrement et lecture sans exposer le hash', async t => {
  const id = await account(t)

  const { row, tokenHash } = await issue(id)

  const read = await findRefreshToken(tokenHash)

  assert.equal(read.id, row.id)

  assert.equal(read.userId, id)

  assert.equal(read.revoked, false)

  assert.equal(
    read.expiresAt.getTime(),
    row.expiresAt.getTime()
  )

  assert.ok(
    !('tokenHash' in row) &&
    !('tokenHash' in read)
  )
})

// ==========================================
// TEST 02 — EMPREINTE INCONNUE
// ==========================================

test('02 Empreinte inconnue', async () => {
  assert.equal(
    await findRefreshToken(hash()),
    null
  )
})

// ==========================================
// TEST 03 — ROTATION ET RÉUTILISATION
// ==========================================

test('03 Rotation et refus de réutilisation', async t => {
  const id = await account(t)

  const { tokenHash } = await issue(id)

  const next = hash()

  const result = await rotate(
    id,
    tokenHash,
    next
  )

  // Vérifier que l'ancien token est révoqué
  assert.equal(
    (await findRefreshToken(tokenHash)).revoked,
    true
  )

  // Vérifier le nouveau token
  const fresh = await findRefreshToken(next)

  assert.equal(fresh.id, result.id)

  assert.equal(fresh.revoked, false)

  // Refuser la réutilisation de l'ancien token
  assert.equal(
    await rotate(id, tokenHash),
    null
  )
})

// ==========================================
// TEST 04 — TOKEN EXPIRÉ
// ==========================================

test('04 Refus du renouvellement après expiration', async t => {
  const id = await account(t)

  const { tokenHash } = await issue(
    id,
    new Date(Date.now() - 60000)
  )

  assert.equal(
    await rotate(id, tokenHash),
    null
  )
})

// ==========================================
// TEST 05 — COMPTE DÉSACTIVÉ
// ==========================================

test('05 Refus du renouvellement pour un compte désactivé', async t => {
  const id = await account(t)

  const { tokenHash } = await issue(id)

  await prisma.user.update({
    where: {
      id,
    },

    data: {
      isActive: false,
    },
  })

  assert.equal(
    await rotate(id, tokenHash),
    null
  )
})

// ==========================================
// TEST 06 — SESSION D'UN AUTRE UTILISATEUR
// ==========================================

test('06 Un autre utilisateur ne peut pas renouveler la session', async t => {
  const id = await account(t)

  const other = await account(t)

  const { tokenHash } = await issue(id)

  assert.equal(
    await rotate(other, tokenHash),
    null
  )

  // La session originale doit rester active
  assert.equal(
    (await findRefreshToken(tokenHash)).revoked,
    false
  )
})

// ==========================================
// TEST 07 — RÉVOCATION INDIVIDUELLE
// ==========================================

test('07 Révocation individuelle et deuxième appel sans effet', async t => {
  const id = await account(t)

  const { tokenHash } = await issue(id)

  // Première révocation
  assert.equal(
    await revokeRefreshToken(tokenHash),
    true
  )

  // Deuxième révocation
  assert.equal(
    await revokeRefreshToken(tokenHash),
    false
  )

  assert.equal(
    (await findRefreshToken(tokenHash)).revoked,
    true
  )

  // Le token révoqué ne peut plus être renouvelé
  assert.equal(
    await rotate(id, tokenHash),
    null
  )
})

// ==========================================
// TEST 08 — RÉVOCATION GLOBALE
// ==========================================

test('08 Révocation globale limitée au compte ciblé', async t => {
  const id = await account(t)

  const other = await account(t)

  // Deux sessions pour le premier utilisateur
  await issue(id)

  await issue(id)

  // Une session pour le deuxième utilisateur
  const { tokenHash } = await issue(other)

  // Révoquer les deux sessions du premier utilisateur
  assert.equal(
    await revokeAllRefreshTokens(id),
    2
  )

  // Vérifier qu'il ne reste aucune session active
  assert.equal(
    await revokeAllRefreshTokens(id),
    0
  )

  // Vérifier que l'autre utilisateur reste connecté
  assert.equal(
    (await findRefreshToken(tokenHash)).revoked,
    false
  )
})

// ==========================================
// TEST 09 — ANNULATION DE TRANSACTION
// ==========================================

test('09 Annulation de la rotation si la nouvelle empreinte existe déjà', async t => {
  const id = await account(t)

  const a = await issue(id)

  const b = await issue(id)

  // Provoquer volontairement une violation
  // de la contrainte unique Prisma
  await assert.rejects(
    rotate(id, a.tokenHash, b.tokenHash),
    { code: 'P2002' }
  )

  // Vérifier que la transaction a été annulée
  const original = await prisma.refreshToken.findUniqueOrThrow({
    where: {
      id: a.row.id,
    },
  })

  // L'ancien token doit rester actif
  assert.equal(original.revoked, false)

  // Une nouvelle rotation doit fonctionner
  assert.ok(
    await rotate(id, a.tokenHash)
  )
})

// ==========================================
// TEST 10 — ROTATIONS SIMULTANÉES
// ==========================================

test('10 Deux rotations simultanées donnent une seule nouvelle session', async t => {
  const id = await account(t)

  const { tokenHash } = await issue(id)

  // Envoyer deux demandes simultanées
  const results = await Promise.all([
    rotate(id, tokenHash),
    rotate(id, tokenHash),
  ])

  // Une seule rotation doit réussir
  assert.equal(
    results.filter(Boolean).length,
    1
  )

  // Une seule rotation doit être refusée
  assert.equal(
    results.filter(r => r === null).length,
    1
  )

  // Vérifier qu'une seule session reste active
  assert.equal(
    await prisma.refreshToken.count({
      where: {
        userId: id,
        revoked: false,
      },
    }),
    1
  )
})

// ==========================================
// TESTS 11 ET 12 — JOURNAUX D'AUDIT
// ==========================================

for (const result of ['SUCCESS', 'FAILURE']) {
  test('Audit LOGIN ' + result + ' relu dans PostgreSQL', async t => {
    const userId = await account(t)

    // Enregistrer l'événement
    const entry = await createAuditLog({
      userId,
      action: 'LOGIN',
      result,
    })

    // Relire l'événement depuis PostgreSQL
    const saved = await prisma.auditLog.findUniqueOrThrow({
      where: {
        id: entry.id,
      },
    })

    // Vérifier les informations enregistrées
    assert.equal(saved.userId, userId)

    assert.equal(saved.resourceType, 'AUTH')

    assert.equal(saved.action, 'LOGIN')

    assert.equal(saved.result, result)

    assert.ok(saved.createdAt instanceof Date)
  })
}