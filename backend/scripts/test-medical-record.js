import 'dotenv/config'
import { ethers } from 'ethers'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'

import {
  addVisitProof,
  getVisitHash,
  getVisitProof,
  verifyVisitIntegrity,
  visitExists,
} from '../src/services/blockchain/medicalRecord.service.js'

import {
  medicalProvider,
  medicalRecordContract,
} from '../src/config/medicalRecord.js'

// Calcul SHA-256
function calculateHash(visit) {
  return ethers.sha256(
    ethers.toUtf8Bytes(JSON.stringify(visit))
  )
}

async function main() {
  console.log('========================================')
  console.log('   MEDICHAIN - TEST SERVICE BLOCKCHAIN')
  console.log('========================================')

  // TEST 1 : Consultation fictive
  const visit = {
    visitId: randomUUID(),
    doctorId: randomUUID(),
    patientId: randomUUID(),
    visitDate: new Date().toISOString(),
    diagnosis: 'Grippe saisonnière',
    treatment: 'Traitement fictif A',
    notes: 'Repos pendant 3 jours',
  }

  console.log('\nTEST 1 - Consultation fictive')
  console.log(visit)

  // TEST 2 : Calcul de l'empreinte
  const originalHash = calculateHash(visit)

  assert.ok(ethers.isHexString(originalHash, 32))

  console.log('\nTEST 2 - Empreinte SHA-256')
  console.log(originalHash)

  // TEST 3 : Vérification avant insertion
  const existsBefore = await visitExists(visit.visitId)

  assert.equal(existsBefore, false)

  console.log('\nTEST 3 - Avant enregistrement')
  console.log('Existe :', existsBefore)

  // TEST 4 : Enregistrement blockchain
  const transaction = await addVisitProof(
    visit.visitId,
    originalHash
  )

  assert.equal(transaction.success, true)

  console.log('\nTEST 4 - Enregistrement blockchain')
  console.log(transaction)

  const existsAfter = await visitExists(visit.visitId)

  assert.equal(existsAfter, true)

  console.log('Existe après insertion :', existsAfter)

  // TEST 5 : Récupération de la preuve
  const proof = await getVisitProof(visit.visitId)

  const storedHash = await getVisitHash(visit.visitId)

  assert.equal(storedHash, originalHash)
  assert.equal(proof.dataHash, originalHash)

  console.log('\nTEST 5 - Preuve blockchain')
  console.log(proof)

  // TEST 6 : Vérification des données originales
  const validResult = await verifyVisitIntegrity(
    visit.visitId,
    originalHash
  )

  assert.equal(validResult.exists, true)
  assert.equal(validResult.isValid, true)

  console.log('\nTEST 6 - Données originales')
  console.log(validResult)

  // TEST 7 : Simulation de falsification
  const modifiedVisit = {
    ...visit,
    diagnosis: 'Diagnostic frauduleusement modifié',
  }

  const modifiedHash = calculateHash(modifiedVisit)

  assert.notEqual(originalHash, modifiedHash)

  const invalidResult = await verifyVisitIntegrity(
    visit.visitId,
    modifiedHash
  )

  assert.equal(invalidResult.exists, true)
  assert.equal(invalidResult.isValid, false)

  console.log('\nTEST 7 - Simulation de falsification')
  console.log('Hash original :', originalHash)
  console.log('Hash modifié  :', modifiedHash)
  console.log(invalidResult)

  // TEST 8 : Tentative de remplacement
  console.log('\nTEST 8 - Double enregistrement')

  let duplicateRejected = false

  try {
    await addVisitProof(visit.visitId, modifiedHash)
  } catch (error) {
    if (!ethers.isError(error, 'CALL_EXCEPTION')) {
      throw error
    }

    const data = error.data ?? error.info?.error?.data
    const raw = typeof data === 'string' ? data : data?.data

    const decoded = raw
      ? medicalRecordContract.interface.parseError(raw)
      : null

    if (!decoded || !/already|duplicate/i.test(decoded.name)) {
      throw error
    }

    duplicateRejected = true

    console.log('Double enregistrement refusé')
    console.log('Erreur Solidity :', decoded.name)
  }

  assert.equal(duplicateRejected, true)

  // Vérification finale de la preuve initiale
  const finalHash = await getVisitHash(visit.visitId)

  assert.equal(finalHash, originalHash)

  console.log('Empreinte originale conservée')

  console.log('\n========================================')
  console.log('       8 TESTS RÉUSSIS SUR 8')
  console.log('========================================')
  console.log('Enregistrement réussi')
  console.log('Intégrité vérifiée')
  console.log('Falsification détectée')
  console.log('Remplacement interdit')
  console.log('========================================')
}

main()
  .catch((error) => {
    console.error('\nÉCHEC DU TEST')
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => {
    medicalProvider.destroy()
  })