import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'

import {
  buildVisitAAD
} from '../../src/services/crypto/aad.service.js'

import {
  serializeVisit
} from '../../src/services/crypto/canonical.service.js'

import {
  hashVisit
} from '../../src/services/crypto/hash.service.js'

// Cle temporaire reservee aux tests
process.env.AES_KEY_BASE64 = randomBytes(32).toString('base64')

const { encryptVisit, decryptVisit } =
  await import('../../src/services/crypto/encryption.service.js')

// Consultation fictive
const visit = {
  id: randomUUID(),
  doctorId: randomUUID(),
  patientId: randomUUID(),
  visitDate: new Date('2027-01-02T12:30:00.123Z')
}

const data = {
  diagnosis: 'Démo',
  treatment: 'Test',
  notes: 'سلام'
}

const aad = buildVisitAAD(visit)

const row = {
  ...visit,
  ...encryptVisit(data, aad)
}

// ========================================
// TESTS DES AAD
// ========================================

test('AAD - format v1', () => {
  assert.deepEqual(JSON.parse(aad.toString()), {
    version: 1,
    visitId: visit.id,
    doctorId: visit.doctorId,
    patientId: visit.patientId,
    visitDate: '2027-01-02T12:30:00.123Z'
  })
})

test('AAD - UUID invalide', () => {
  assert.throws(
    () => buildVisitAAD({ ...visit, id: 'abc' }),
    TypeError
  )
})

test('AAD - date invalide', () => {
  assert.throws(
    () => buildVisitAAD({
      ...visit,
      visitDate: new Date(NaN)
    }),
    TypeError
  )
})

// ========================================
// TESTS AES-256-GCM
// ========================================

test('AES - aller-retour Unicode', () => {
  assert.deepEqual(
    decryptVisit(row, buildVisitAAD(row)),
    data
  )
})

test('AES - notes facultatives', () => {
  const input = {
    diagnosis: 'Test',
    treatment: ''
  }

  assert.deepEqual(
    decryptVisit(encryptVisit(input, aad), aad),
    { ...input, notes: '' }
  )
})

test('AES - tailles du nonce et du tag', () => {
  assert.equal(
    Buffer.from(row.nonce, 'base64').length,
    12
  )

  assert.equal(
    Buffer.from(row.authTag, 'base64').length,
    16
  )
})

test('AES - nouveau nonce', () => {
  assert.notEqual(
    encryptVisit(data, aad).nonce,
    row.nonce
  )
})

test('AES - diagnostic vide refuse', () => {
  assert.throws(
    () => encryptVisit({
      ...data,
      diagnosis: ' '
    }, aad),
    TypeError
  )
})

test('AES - AAD obligatoires', () => {
  assert.throws(
    () => encryptVisit(data),
    TypeError
  )

  assert.throws(
    () => decryptVisit(row)
  )
})

// ========================================
// TESTS DE SERIALISATION CANONIQUE
// ========================================

test('Format - ordre exact et exclusion des champs supplementaires', () => {
  const bytes = serializeVisit({
    ...row,
    ...data,
    status: 'PENDING'
  })

  assert.ok(Buffer.isBuffer(bytes))

  assert.deepEqual(
    Object.keys(JSON.parse(bytes.toString())),
    [
      'version',
      'visitId',
      'doctorId',
      'patientId',
      'visitDate',
      'encryptedData',
      'nonce',
      'authTag'
    ]
  )
})

test('Format - ordre initial sans effet', () => {
  const copy = Object.fromEntries(
    Object.entries(row).reverse()
  )

  assert.deepEqual(
    serializeVisit(copy),
    serializeVisit(row)
  )
})

for (const field of ['encryptedData', 'nonce', 'authTag']) {
  test('Format - Base64 invalide pour ' + field, () => {
    assert.throws(
      () => serializeVisit({
        ...row,
        [field]: '!!!'
      }),
      TypeError
    )
  })
}

// ========================================
// TESTS SHA-256
// ========================================

test('SHA-256 - format bytes32', () => {
  assert.match(
    hashVisit(row),
    /^0x[0-9a-f]{64}$/
  )
})

test('SHA-256 - relecture simulee', () => {
  const copy = {
    ...row,
    visitDate: new Date(row.visitDate),
    status: 'VALIDATED'
  }

  assert.equal(
    hashVisit(copy),
    hashVisit(row)
  )
})

test('SHA-256 - comparaison avec Web Crypto', async () => {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    serializeVisit(row)
  )

  assert.equal(
    hashVisit(row),
    '0x' + Buffer.from(digest).toString('hex')
  )
})
