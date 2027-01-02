import { visitMetadata } from './aad.service.js'

// Validation stricte du format Base64
function base64(value, field, size) {
  if (typeof value !== 'string' || !value.length) {
    throw new TypeError(field + ' absent ou invalide')
  }

  const bytes = Buffer.from(value, 'base64')

  if (
    bytes.toString('base64') !== value ||
    (size !== undefined && bytes.length !== size)
  ) {
    throw new TypeError(field + ' invalide')
  }

  return value
}

// Serialisation canonique MediChain version 1
export function serializeVisit(visit) {
  const record = {
    ...visitMetadata(visit),

    encryptedData: base64(
      visit.encryptedData,
      'encryptedData'
    ),

    nonce: base64(
      visit.nonce,
      'nonce',
      12
    ),

    authTag: base64(
      visit.authTag,
      'authTag',
      16
    )
  }

  return Buffer.from(
    JSON.stringify(record),
    'utf8'
  )
}
