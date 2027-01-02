import {
  createEncryptionContext,
  encryptionConfig,
} from '../../config/encryption.js'

// ==========================================
// CHIFFREMENT D'UNE CONSULTATION MÉDICALE
// ==========================================

export function encryptVisit(
  { diagnosis, treatment, notes = '' },
  aad
) {

  // Validation des données médicales
  if (
    typeof diagnosis !== 'string' ||
    !diagnosis.trim() ||
    typeof treatment !== 'string' ||
    typeof notes !== 'string'
  ) {
    throw new TypeError('Consultation invalide')
  }

  // Validation des métadonnées authentifiées
  if (
    !Buffer.isBuffer(aad) ||
    aad.length === 0
  ) {
    throw new TypeError(
      'Métadonnées AAD obligatoires'
    )
  }

  // Initialisation du chiffrement AES-256-GCM
  const {
    cipher,
    nonce,
  } = createEncryptionContext()

  // Association des métadonnées
  cipher.setAAD(aad)

  // Sérialisation des données médicales
  const plaintext = Buffer.from(
    JSON.stringify({
      diagnosis,
      treatment,
      notes,
    }),
    'utf8'
  )

  try {

    // Chiffrement
    const encrypted = Buffer.concat([
      cipher.update(plaintext),
      cipher.final(),
    ])

    // Récupération du tag d'authentification
    const authTag = cipher.getAuthTag()

    const { encoding } = encryptionConfig

    // Résultat compatible avec PostgreSQL et Prisma
    return {
      encryptedData: encrypted.toString(encoding),
      nonce: nonce.toString(encoding),
      authTag: authTag.toString(encoding),
    }

  } finally {

    // Nettoyage du buffer temporaire
    plaintext.fill(0)

  }
}

import {
  createDecryptionContext,
} from '../../config/encryption.js'

// ==========================================
// VALIDATION ET DÉCODAGE BASE64
// ==========================================

function decodeBase64(value) {
  if (
    typeof value !== 'string' ||
    !value.length
  ) {
    throw new TypeError()
  }

  const bytes = Buffer.from(value, 'base64')

  if (bytes.toString('base64') !== value) {
    throw new TypeError()
  }

  return bytes
}

// ==========================================
// DÉCHIFFREMENT D'UNE CONSULTATION MÉDICALE
// ==========================================

export function decryptVisit(record, aad) {

  let first
  let last
  let plain

  try {

    // Validation des métadonnées
    if (
      !Buffer.isBuffer(aad) ||
      !aad.length
    ) {
      throw new TypeError()
    }

    // Initialisation du déchiffrement
    const decipher = createDecryptionContext(
      decodeBase64(record.nonce),
      decodeBase64(record.authTag)
    )

    // Association des métadonnées
    decipher.setAAD(aad)

    // Déchiffrement des données
    first = decipher.update(
      decodeBase64(record.encryptedData)
    )

    // Vérification de l'authenticité
    last = decipher.final()

    // Assemblage après validation du tag
    plain = Buffer.concat([
      first,
      last,
    ])

    // Conversion JSON
    const {
      diagnosis,
      treatment,
      notes,
    } = JSON.parse(plain.toString('utf8'))

    // Vérification de la structure médicale
    if (
      typeof diagnosis !== 'string' ||
      !diagnosis.trim() ||
      typeof treatment !== 'string' ||
      typeof notes !== 'string'
    ) {
      throw new TypeError()
    }

    // Retourner les données authentifiées
    return {
      diagnosis,
      treatment,
      notes,
    }

  } catch {

    // Message générique
    throw new Error(
      'Déchiffrement de la consultation impossible'
    )

  } finally {

    // Nettoyage des buffers temporaires
    first?.fill(0)
    last?.fill(0)
    plain?.fill(0)

  }
}
