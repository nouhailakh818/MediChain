import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID, createHash } from 'node:crypto'
import jwt from 'jsonwebtoken'

import { jwtConfig as cfg } from '../../src/config/jwt.js'

import {
  generateAccessToken,
  generateRefreshToken,
  generateTokenPair,
  verifyAccessToken,
  verifyRefreshToken,
  hashRefreshToken,
} from '../../src/services/auth/token.service.js'

// ==========================================
// UTILISATEUR FICTIF
// ==========================================

const user = {
  id: randomUUID(),
  role: 'DOCTOR',
  passwordHash: 'fictif',
  email: 'demo@example.test',
}

const pair = generateTokenPair(user)

const { accessToken, refreshToken } = pair

// ==========================================
// TEST 01
// ==========================================

test('01 Accès médecin et contenu minimal', () => {
  const p = verifyAccessToken(accessToken)

  assert.equal(p.sub, user.id)
  assert.equal(p.role, user.role)
  assert.equal(p.tokenType, 'access')

  assert.ok(
    !('passwordHash' in p) &&
    !('email' in p)
  )
})

// ==========================================
// TEST 02
// ==========================================

test('02 Accès patient', () => {
  const token = generateAccessToken({
    ...user,
    role: 'PATIENT',
  })

  assert.equal(
    verifyAccessToken(token).role,
    'PATIENT'
  )
})

// ==========================================
// TEST 03
// ==========================================

test('03 Renouvellement sans rôle', () => {
  const p = verifyRefreshToken(refreshToken)

  assert.equal(p.sub, user.id)
  assert.equal(p.tokenType, 'refresh')
  assert.ok(!('role' in p))
})

// ==========================================
// TEST 04
// ==========================================

test('04 Expiration Prisma alignée sur le JWT', () => {
  assert.equal(
    pair.expiresAt.getTime(),
    verifyRefreshToken(refreshToken).exp * 1000
  )
})

// ==========================================
// TEST 05
// ==========================================

test('05 Identifiants de jeton uniques pour un même compte', () => {
  const a = verifyRefreshToken(refreshToken)

  const b = verifyRefreshToken(
    generateRefreshToken(user.id)
  )

  assert.notEqual(a.jti, b.jti)
})

// ==========================================
// TEST 06
// ==========================================

test('06 Empreinte SHA-256 hexadécimale', () => {
  assert.match(
    pair.tokenHash,
    /^[a-f0-9]{64}$/
  )

  assert.ok(
    pair.tokenHash ===
      createHash('sha256')
        .update(refreshToken)
        .digest('hex')
  )

  assert.notEqual(
    pair.tokenHash,
    hashRefreshToken(accessToken)
  )
})

// ==========================================
// TEST 07
// ==========================================

test('07 Refus du refresh comme accès', () => {
  assert.throws(
    () => verifyAccessToken(refreshToken),
    jwt.JsonWebTokenError
  )
})

// ==========================================
// TEST 08
// ==========================================

test('08 Refus de l’accès comme refresh', () => {
  assert.throws(
    () => verifyRefreshToken(accessToken),
    jwt.JsonWebTokenError
  )
})

// ==========================================
// TEST 09
// ==========================================

test('09 Signature modifiée refusée', () => {
  const [header, body, sig] = accessToken.split('.')

  const altered =
    (sig[0] === 'a' ? 'b' : 'a') + sig.slice(1)

  assert.throws(
    () => verifyAccessToken(
      [header, body, altered].join('.')
    ),
    jwt.JsonWebTokenError
  )
})

// ==========================================
// TEST 10
// ==========================================

test('10 Rôle inconnu refusé', () => {
  assert.throws(
    () => generateAccessToken({
      ...user,
      role: 'ADMIN',
    }),
    TypeError
  )
})

// ==========================================
// FONCTION DE CRÉATION DES TOKENS DE TEST
// ==========================================

function sample(options = {}, claims = {}) {
  return jwt.sign(
    {
      tokenType: 'access',
      role: user.role,
      ...claims,
    },

    cfg.accessSecret,

    {
      algorithm: cfg.algorithm,
      issuer: cfg.issuer,
      audience: cfg.audience,
      subject: user.id,
      jwtid: randomUUID(),
      expiresIn: '1m',
      ...options,
    }
  )
}

// ==========================================
// TEST 11
// ==========================================

test('11 Jeton expiré', () => {
  assert.throws(
    () => verifyAccessToken(
      sample({ expiresIn: -60 })
    ),
    jwt.TokenExpiredError
  )
})

// ==========================================
// TEST 12
// ==========================================

test('12 Émetteur incorrect', () => {
  assert.throws(
    () => verifyAccessToken(
      sample({
        issuer: cfg.issuer + '-autre',
      })
    ),
    jwt.JsonWebTokenError
  )
})

// ==========================================
// TEST 13
// ==========================================

test('13 Audience incorrecte', () => {
  assert.throws(
    () => verifyAccessToken(
      sample({
        audience: cfg.audience + '-autre',
      })
    ),
    jwt.JsonWebTokenError
  )
})

// ==========================================
// TEST 14
// ==========================================

test('14 Algorithme différent refusé', () => {
  assert.throws(
    () => verifyAccessToken(
      sample({
        algorithm: 'HS384',
      })
    ),
    jwt.JsonWebTokenError
  )
})

// ==========================================
// TEST 15
// ==========================================

test('15 Mauvais type malgré une signature valide', () => {
  assert.throws(
    () => verifyAccessToken(
      sample({}, {
        tokenType: 'refresh',
      })
    ),
    jwt.JsonWebTokenError
  )
})

// ==========================================
// TEST 16
// ==========================================

test('16 Expiration obligatoire', () => {
  const { exp, ...claims } =
    verifyAccessToken(accessToken)

  const token = jwt.sign(
    claims,
    cfg.accessSecret,
    {
      algorithm: cfg.algorithm,
    }
  )

  assert.throws(
    () => verifyAccessToken(token),
    jwt.JsonWebTokenError
  )
})