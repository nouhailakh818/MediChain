import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

import {
  requireRole,
  requireDoctor,
  requirePatient,
} from '../../src/middlewares/role.middleware.js'

// ==========================================
// UTILISATEURS FICTIFS
// ==========================================

const doctor = {
  sub: randomUUID(),
  role: 'DOCTOR',
}

const patient = {
  sub: randomUUID(),
  role: 'PATIENT',
}

const both = requireRole('DOCTOR', 'PATIENT')

// ==========================================
// SIMULATION DU MIDDLEWARE EXPRESS
// ==========================================

function check(
  middleware,
  auth,
  expected,
  extra = {}
) {
  let calls = 0

  const res = {
    status(code) {
      this.code = code
      return this
    },

    json(body) {
      this.body = body
    },
  }

  middleware(
    {
      auth,
      ...extra,
    },
    res,
    () => {
      calls++
    }
  )

  assert.equal(
    calls,
    expected === 'ok' ? 1 : 0
  )

  if (expected === 'ok') {
    assert.equal(res.code, undefined)
  } else {
    assert.equal(res.code, expected)
    assert.equal(res.body.success, false)
  }
}

// ==========================================
// TESTS 1 À 10 - AUTORISATIONS
// ==========================================

for (const [name, guard, auth, expected] of [

  [
    'Médecin autorisé',
    requireDoctor,
    doctor,
    'ok',
  ],

  [
    'Patient autorisé',
    requirePatient,
    patient,
    'ok',
  ],

  [
    'Patient refusé côté médecin',
    requireDoctor,
    patient,
    403,
  ],

  [
    'Médecin refusé côté patient',
    requirePatient,
    doctor,
    403,
  ],

  [
    'Identité absente',
    both,
    undefined,
    401,
  ],

  [
    'Identifiant absent',
    both,
    { role: 'DOCTOR' },
    401,
  ],

  [
    'Rôle absent',
    both,
    { sub: patient.sub },
    403,
  ],

  [
    'Rôle inconnu',
    both,
    {
      sub: patient.sub,
      role: 'ADMIN',
    },
    403,
  ],

  [
    'Route commune médecin',
    both,
    doctor,
    'ok',
  ],

  [
    'Route commune patient',
    both,
    patient,
    'ok',
  ],

]) {
  test(name, () => {
    check(guard, auth, expected)
  })
}

// ==========================================
// TEST 11 - ÉLÉVATION DE PRIVILÈGES
// ==========================================

test(
  'Un patient ne peut pas imposer le rôle médecin',
  () => {
    check(
      requireDoctor,
      patient,
      403,
      {
        body: doctor,
        query: doctor,
        params: doctor,

        headers: {
          'x-role': 'DOCTOR',
        },
      }
    )
  }
)

// ==========================================
// TEST 12 - CONFIGURATION VIDE
// ==========================================

test('Liste vide refusée', () => {
  assert.throws(
    () => requireRole(),
    TypeError
  )
})

// ==========================================
// TEST 13 - CONFIGURATION INCORRECTE
// ==========================================

test('Faute de frappe refusée au démarrage', () => {
  assert.throws(
    () => requireRole('DOCTOR', 'PATENT'),
    TypeError
  )
})