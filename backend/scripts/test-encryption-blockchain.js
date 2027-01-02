import 'dotenv/config'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { JsonRpcProvider, getAddress } from 'ethers'

import {
  buildVisitAAD
} from '../src/services/crypto/aad.service.js'

import {
  hashVisit
} from '../src/services/crypto/hash.service.js'

// ========================================
// VERIFICATION DU RESEAU LOCAL
// ========================================

assert.equal(
  process.env.NODE_ENV,
  'development',
  'Test reserve au developpement'
)

assert.equal(
  process.env.CHAIN_ID,
  '31337',
  'CHAIN_ID incorrect'
)

const rpc = new URL(process.env.BLOCKCHAIN_RPC_URL)

assert.ok(
  [
    'http://127.0.0.1:8545/',
    'http://localhost:8545/'
  ].includes(rpc.href),
  'Reseau local Hardhat obligatoire'
)

const provider = new JsonRpcProvider(rpc.href)

try {
  const chainId = await provider.send('eth_chainId', [])

  assert.equal(
    chainId,
    '0x7a69',
    'Reseau Hardhat incorrect'
  )

  const address = getAddress(
    process.env.MEDICAL_RECORD_ADDRESS
  )

  const code = await provider.getCode(address)

  assert.notEqual(
    code,
    '0x',
    'Aucun contrat deploye a cette adresse'
  )

  console.log('====================================')
  console.log('MEDICHAIN - TEST INTEGRATION')
  console.log('====================================')
  console.log('Hardhat connecte')
  console.log('Chain ID :', Number(chainId))
  console.log('Contrat :', address)

} finally {
  provider.destroy()
}

// ========================================
// IMPORT DES SERVICES
// ========================================

const {
  encryptVisit,
  decryptVisit
} = await import(
  '../src/services/crypto/encryption.service.js'
)

const {
  visitExists,
  addVisitProof,
  verifyVisitIntegrity
} = await import(
  '../src/services/blockchain/medicalRecord.service.js'
)

// ========================================
// CREATION D'UNE CONSULTATION FICTIVE
// ========================================

const visit = {
  id: randomUUID(),
  doctorId: randomUUID(),
  patientId: randomUUID(),
  visitDate: new Date()
}

const data = {
  diagnosis: 'Diagnostic fictif A',
  treatment: 'Traitement fictif',
  notes: 'Test integration MediChain'
}

// Construction des AAD
const aad = buildVisitAAD(visit)

// Chiffrement AES-256-GCM
const row = {
  ...visit,
  ...encryptVisit(data, aad)
}

// Calcul de l'empreinte SHA-256
const hash = hashVisit(row)

assert.match(hash, /^0x[0-9a-f]{64}$/)

console.log('Visit ID :', visit.id)
console.log('SHA-256 :', hash)
console.log('====================================')

// Fonction de verification blockchain
const check = candidate =>
  verifyVisitIntegrity(
    visit.id,
    hashVisit(candidate)
  )

// ========================================
// TEST 01 - ABSENCE INITIALE
// ========================================

assert.equal(
  await visitExists(visit.id),
  false
)

console.log('PASS 01 - Preuve initialement absente')

// ========================================
// TEST 02 - ENREGISTREMENT BLOCKCHAIN
// ========================================

const tx = await addVisitProof(
  visit.id,
  hash
)

if (typeof tx?.wait === 'function') {
  await tx.wait()
}

assert.equal(
  await visitExists(visit.id),
  true
)

console.log('PASS 02 - Empreinte enregistree')

const transactionHash =
  tx?.transactionHash ?? tx?.hash

if (transactionHash) {
  console.log('Transaction :', transactionHash)
}

// ========================================
// TEST 03 - CONSULTATION ORIGINALE
// ========================================

const result = await check(row)

assert.equal(result.exists, true)
assert.equal(result.isValid, true)

assert.deepEqual(
  decryptVisit(row, buildVisitAAD(row)),
  data
)

console.log('PASS 03 - Consultation originale valide')

// Fonction de verification des modifications
async function expectMismatch(candidate) {
  assert.notEqual(
    hashVisit(candidate),
    hash
  )

  const result = await check(candidate)

  assert.equal(result.exists, true)
  assert.equal(result.isValid, false)
}

// ========================================
// TEST 04 - MODIFICATION DU PATIENT
// ========================================

const changed = {
  ...row,
  patientId: randomUUID()
}

// AES-GCM doit refuser le dechiffrement
assert.throws(
  () => decryptVisit(
    changed,
    buildVisitAAD(changed)
  )
)

// La preuve blockchain doit etre differente
await expectMismatch(changed)

console.log('PASS 04 - Modification du patient detectee')

// ========================================
// TEST 05 - DIAGNOSTIC RECHIFFRE
// ========================================

const other = {
  ...data,
  diagnosis: 'Diagnostic fictif B'
}

const replacement = {
  ...visit,
  ...encryptVisit(other, aad)
}

// Le dechiffrement AES reste valide
assert.deepEqual(
  decryptVisit(replacement, aad),
  other
)

// La blockchain detecte le remplacement
await expectMismatch(replacement)

console.log('PASS 05 - Remplacement rechiffre detecte')

// ========================================
// TEST 06 - CONSERVATION DE L'ORIGINAL
// ========================================

const finalResult = await check(row)

assert.equal(finalResult.exists, true)
assert.equal(finalResult.isValid, true)

console.log('PASS 06 - Preuve originale conservee')

console.log('====================================')
console.log('6/6 TESTS REUSSIS')
console.log('AES-256-GCM : OK')
console.log('AAD : OK')
console.log('SHA-256 : OK')
console.log('BLOCKCHAIN : OK')
console.log('INTEGRITE : OK')
console.log('====================================')
