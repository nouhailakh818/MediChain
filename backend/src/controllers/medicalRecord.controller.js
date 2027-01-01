import { z } from 'zod'
import { ethers } from 'ethers'

import {
  addVisitProof,
  verifyVisitIntegrity,
  getVisitProof,
  visitExists,
  getVisitHash,
} from '../services/blockchain/medicalRecord.service.js'

import {
  checkMedicalRecord,
  medicalRecordContract,
} from '../config/medicalRecord.js'

// ==========================================
// VALIDATION DES DONNÉES
// ==========================================

const visitIdSchema = z.uuid().refine(
  (value) =>
    value !== '00000000-0000-0000-0000-000000000000',
  { message: 'Identifiant nul interdit' }
)

const dataHashSchema = z
  .string()
  .regex(/^0x[0-9a-fA-F]{64}$/, {
    message: 'Empreinte SHA-256 invalide',
  })
  .refine(
    (value) => value !== ethers.ZeroHash,
    { message: 'Empreinte nulle interdite' }
  )

const proofSchema = z.strictObject({
  visitId: visitIdSchema,
  dataHash: dataHashSchema,
})

// ==========================================
// GESTION CENTRALISÉE DES ERREURS
// ==========================================

function handleError(res, error) {
  // Erreur de validation
  if (error instanceof z.ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Données invalides',
      errors: error.issues.map((issue) => ({
        field: issue.path.join('.') || 'request',
        message: issue.message,
      })),
    })
  }

  // Erreur retournée par le Smart Contract
  if (ethers.isError(error, 'CALL_EXCEPTION')) {
    const data = error.data ?? error.info?.error?.data

    const rawData =
      typeof data === 'string' ? data : data?.data

    let errorName = error.revert?.name

    if (rawData) {
      try {
        const decoded =
          medicalRecordContract.interface.parseError(rawData)

        errorName = decoded?.name ?? errorName
      } catch {
        // Erreur Solidity non reconnue
      }
    }

    if (errorName === 'VisitAlreadyExists') {
      return res.status(409).json({
        success: false,
        message: 'Une preuve existe déjà pour cette consultation',
      })
    }

    if (errorName === 'VisitNotFound') {
      return res.status(404).json({
        success: false,
        message: 'Preuve blockchain introuvable',
      })
    }

    if (
      errorName === 'InvalidVisitId' ||
      errorName === 'InvalidDataHash'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Identifiant ou empreinte invalide',
      })
    }
  }

  // Erreur de connexion blockchain
  if (
    ethers.isError(error, 'NETWORK_ERROR') ||
    ethers.isError(error, 'TIMEOUT') ||
    error.code === 'ECONNREFUSED'
  ) {
    return res.status(503).json({
      success: false,
      message: 'Blockchain temporairement indisponible',
    })
  }

  // Erreur interne
  console.error('MedicalRecord Controller:', error.code ?? error.name)

  return res.status(500).json({
    success: false,
    message: 'Erreur interne du serveur',
  })
}

// ==========================================
// 1. VÉRIFIER LE STATUT DU SMART CONTRACT
// ==========================================

export async function getContractStatus(req, res) {
  try {
    const status = await checkMedicalRecord()

    return res.status(200).json({
      success: true,
      message: 'Smart Contract MedicalRecord connecté',
      data: status,
    })
  } catch (error) {
    return handleError(res, error)
  }
}

// ==========================================
// 2. ENREGISTRER UNE PREUVE
// ==========================================

export async function createVisitProof(req, res) {
  try {
    const { visitId, dataHash } = proofSchema.parse(req.body)

    const result = await addVisitProof(visitId, dataHash)

    return res.status(201).json({
      success: true,
      message: 'Preuve enregistrée sur la blockchain',
      data: result,
    })
  } catch (error) {
    return handleError(res, error)
  }
}

// ==========================================
// 3. VÉRIFIER UNE EMPREINTE
// ==========================================

export async function verifyVisit(req, res) {
  try {
    const { visitId, dataHash } = proofSchema.parse(req.body)

    const result = await verifyVisitIntegrity(
      visitId,
      dataHash
    )

    if (!result.exists) {
      return res.status(404).json({
        success: false,
        message: 'Preuve blockchain introuvable',
      })
    }

    return res.status(200).json({
      success: true,
      message: result.isValid
        ? 'Empreinte conforme'
        : 'Modification détectée',
      data: result,
    })
  } catch (error) {
    return handleError(res, error)
  }
}

// ==========================================
// 4. RÉCUPÉRER UNE PREUVE
// ==========================================

export async function getProof(req, res) {
  try {
    const visitId = visitIdSchema.parse(req.params.visitId)

    const proof = await getVisitProof(visitId)

    return res.status(200).json({
      success: true,
      message: 'Preuve récupérée avec succès',
      data: proof,
    })
  } catch (error) {
    return handleError(res, error)
  }
}

// ==========================================
// 5. VÉRIFIER L'EXISTENCE D'UNE PREUVE
// ==========================================

export async function checkVisitExists(req, res) {
  try {
    const visitId = visitIdSchema.parse(req.params.visitId)

    const exists = await visitExists(visitId)

    return res.status(200).json({
      success: true,
      data: {
        visitId,
        exists,
      },
    })
  } catch (error) {
    return handleError(res, error)
  }
}

// ==========================================
// 6. RÉCUPÉRER L'EMPREINTE ORIGINALE
// ==========================================

export async function getHash(req, res) {
  try {
    const visitId = visitIdSchema.parse(req.params.visitId)

    const dataHash = await getVisitHash(visitId)

    return res.status(200).json({
      success: true,
      message: 'Empreinte récupérée avec succès',
      data: {
        visitId,
        dataHash,
      },
    })
  } catch (error) {
    return handleError(res, error)
  }
}