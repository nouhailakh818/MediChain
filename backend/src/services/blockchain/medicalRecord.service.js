import { ethers } from 'ethers'

import {
  medicalRecordContract,
  getMedicalRecordWriter,
  checkMedicalRecord,
} from '../../config/medicalRecord.js'

// Conversion UUID PostgreSQL vers bytes32 Solidity
function convertVisitId(visitId) {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

  if (!uuidRegex.test(visitId)) {
    throw new Error('Identifiant de consultation invalide')
  }

  const hex = '0x' + visitId.replaceAll('-', '')

  const id = ethers.zeroPadValue(hex, 32)

  if (id === ethers.ZeroHash) {
    throw new Error('Identifiant nul interdit')
  }

  return id
}

// Validation de l'empreinte
function validateHash(dataHash) {
  if (
    !ethers.isHexString(dataHash, 32) ||
    dataHash === ethers.ZeroHash
  ) {
    throw new Error('Empreinte SHA-256 invalide')
  }
}

// 1. Enregistrer une preuve médicale
export async function addVisitProof(visitId, dataHash) {
  const id = convertVisitId(visitId)

  validateHash(dataHash)

  const contract = await getMedicalRecordWriter()

  const transaction = await contract.addVisit(id, dataHash)

  const receipt = await transaction.wait()

  if (!receipt || receipt.status !== 1) {
    throw new Error('Transaction blockchain échouée')
  }

  return {
    success: true,
    visitId,
    dataHash,
    transactionHash: transaction.hash,
    blockNumber: receipt.blockNumber,
    contractAddress: await contract.getAddress(),
    chainId: '31337',
    gasUsed: receipt.gasUsed.toString(),
  }
}

// 2. Vérifier l'intégrité
export async function verifyVisitIntegrity(visitId, dataHash) {
  const id = convertVisitId(visitId)

  validateHash(dataHash)

  await checkMedicalRecord()

  const exists = await medicalRecordContract.visitExists(id)

  if (!exists) {
    return {
      visitId,
      exists: false,
      isValid: null,
      message: 'Preuve introuvable',
    }
  }

  const isValid = await medicalRecordContract.verifyVisit(
    id,
    dataHash
  )

  return {
    visitId,
    exists: true,
    isValid,
    message: isValid
      ? 'Empreinte conforme'
      : 'Modification détectée',
  }
}

// 3. Récupérer une preuve
export async function getVisitProof(visitId) {
  const id = convertVisitId(visitId)

  await checkMedicalRecord()

  const proof = await medicalRecordContract.getVisitProof(id)

  return {
    visitId,
    dataHash: proof.dataHash,
    writer: proof.writer,
    recordedAt: new Date(
      Number(proof.recordedAt) * 1000
    ).toISOString(),
  }
}

// 4. Vérifier l'existence
export async function visitExists(visitId) {
  const id = convertVisitId(visitId)

  await checkMedicalRecord()

  return await medicalRecordContract.visitExists(id)
}

// 5. Récupérer l'empreinte
export async function getVisitHash(visitId) {
  const id = convertVisitId(visitId)

  await checkMedicalRecord()

  return await medicalRecordContract.getVisitHash(id)
}