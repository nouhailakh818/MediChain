import { createHash } from 'node:crypto'
import { serializeVisit } from './canonical.service.js'

// Calcul de l'empreinte SHA-256 d'une consultation
// Format compatible avec bytes32 de Solidity
export function hashVisit(visit) {
  const bytes = serializeVisit(visit)

  return '0x' + createHash('sha256')
    .update(bytes)
    .digest('hex')
}
