const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// Validation et normalisation des identifiants
function normalizeId(value) {
  if (typeof value !== 'string' || !uuid.test(value)) {
    throw new TypeError('UUID v4 invalide')
  }

  return value.toLowerCase()
}

// Construction des metadonnees dans un ordre fixe
export function visitMetadata({
  id,
  doctorId,
  patientId,
  visitDate
}) {
  if (
    !(visitDate instanceof Date) ||
    !Number.isFinite(visitDate.getTime())
  ) {
    throw new TypeError('Date de consultation invalide')
  }

  return {
    version: 1,
    visitId: normalizeId(id),
    doctorId: normalizeId(doctorId),
    patientId: normalizeId(patientId),
    visitDate: visitDate.toISOString()
  }
}

// Construction des AAD pour AES-256-GCM
export function buildVisitAAD(visit) {
  return Buffer.from(
    JSON.stringify(visitMetadata(visit)),
    'utf8'
  )
}
