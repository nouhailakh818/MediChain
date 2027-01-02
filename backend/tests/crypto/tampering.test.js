import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'

import {
  buildVisitAAD
} from '../../src/services/crypto/aad.service.js'

import {
  hashVisit
} from '../../src/services/crypto/hash.service.js'

// Cle temporaire exclusivement reservee aux tests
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
  diagnosis: 'Demo A',
  treatment: 'Test',
  notes: ''
}

// Chiffrement initial
const original = {
  ...visit,
  ...encryptVisit(data, buildVisitAAD(visit))
}

// Empreinte de reference
const proof = hashVisit(original)

// Modification d'un seul bit
function flip(value) {
  const bytes = Buffer.from(value, 'base64')
  bytes[0] ^= 1
  return bytes.toString('base64')
}

// Verification du refus de dechiffrement
// et de la modification de l'empreinte
function checkRejection(row) {
  const aad = buildVisitAAD(row)

  assert.notEqual(
    hashVisit(row),
    proof
  )

  assert.throws(
    () => decryptVisit(row, aad),
    {
      message: 'Déchiffrement de la consultation impossible'
    }
  )
}

// ========================================
// TEST 01 - CONSULTATION INTACTE
// ========================================

test('Temoin - consultation intacte', () => {
  assert.deepEqual(
    decryptVisit(original, buildVisitAAD(original)),
    data
  )
})

// ========================================
// TESTS 02 A 04 - DONNEES CHIFFREES
// ========================================

for (const field of [
  'encryptedData',
  'nonce',
  'authTag'
]) {
  test('Un bit modifie - ' + field, () => {
    checkRejection({
      ...original,
      [field]: flip(original[field])
    })
  })
}

// ========================================
// TESTS 05 A 07 - IDENTIFIANTS
// ========================================

for (const field of [
  'id',
  'doctorId',
  'patientId'
]) {
  test('Identifiant remplace - ' + field, () => {
    checkRejection({
      ...original,
      [field]: randomUUID()
    })
  })
}

// ========================================
// TEST 08 - MODIFICATION DE LA DATE
// ========================================

test('Date decalee de 1 ms', () => {
  checkRejection({
    ...original,
    visitDate: new Date(
      visit.visitDate.getTime() + 1
    )
  })
})

// ========================================
// TEST 09 - COPIE ENTRE CONSULTATIONS
// ========================================

test('Copie du bloc chiffre depuis une autre visite', () => {
  const other = {
    ...visit,
    id: randomUUID()
  }

  const block = encryptVisit(
    data,
    buildVisitAAD(other)
  )

  assert.deepEqual(
    decryptVisit(block, buildVisitAAD(other)),
    data
  )

  checkRejection({
    ...original,
    ...block
  })
})

// ========================================
// TEST 10 - REMPLACEMENT AVEC LA MEME CLE
// ========================================

test('Remplacement valide sous la meme cle - preuve differente', () => {
  const replacement = {
    ...data,
    diagnosis: 'Demo B'
  }

  const row = {
    ...visit,
    ...encryptVisit(
      replacement,
      buildVisitAAD(visit)
    )
  }

  // Le dechiffrement reste valide
  assert.deepEqual(
    decryptVisit(row, buildVisitAAD(row)),
    replacement
  )

  // L'empreinte ne correspond plus a l'original
  assert.notEqual(
    hashVisit(row),
    proof
  )
})
