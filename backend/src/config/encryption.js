import 'dotenv/config'

import {
  createSecretKey,
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from 'node:crypto'

// Configuration cryptographique
export const encryptionConfig = Object.freeze({
  algorithm: 'aes-256-gcm',
  keyLength: 32,
  nonceLength: 12,
  authTagLength: 16,
  encoding: 'base64',
})

// Chargement de la clé AES
function loadKey() {
  const value = process.env.AES_KEY_BASE64

  if (!value) {
    throw new Error('AES_KEY_BASE64 manquante')
  }

  const bytes = Buffer.from(value, 'base64')

  try {
    if (
      bytes.length !== encryptionConfig.keyLength ||
      bytes.toString('base64') !== value
    ) {
      throw new Error(
        'AES_KEY_BASE64 invalide : 32 octets en Base64 requis'
      )
    }

    return createSecretKey(bytes)

  } finally {
    bytes.fill(0)
  }
}

// Initialisation de la clé
const key = loadKey()

const {
  algorithm,
  nonceLength,
  authTagLength,
} = encryptionConfig

// Création du contexte de chiffrement
export function createEncryptionContext() {
  const nonce = randomBytes(nonceLength)

  const cipher = createCipheriv(
    algorithm,
    key,
    nonce,
    { authTagLength }
  )

  return {
    cipher,
    nonce,
  }
}

// Création du contexte de déchiffrement
export function createDecryptionContext(nonce, authTag) {
  if (
    !Buffer.isBuffer(nonce) ||
    nonce.length !== nonceLength
  ) {
    throw new Error('Nonce AES-GCM invalide')
  }

  if (
    !Buffer.isBuffer(authTag) ||
    authTag.length !== authTagLength
  ) {
    throw new Error('Tag AES-GCM invalide')
  }

  const decipher = createDecipheriv(
    algorithm,
    key,
    nonce,
    { authTagLength }
  )

  decipher.setAuthTag(authTag)

  return decipher
}
