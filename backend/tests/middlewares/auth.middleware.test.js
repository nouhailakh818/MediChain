import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

import {
  createAuthMiddleware,
} from '../../src/middlewares/auth.middleware.js'

import {
  AuthError,
} from '../../src/services/auth/auth.service.js'

import {
  generateTokenPair,
} from '../../src/services/auth/token.service.js'

import {
  cookieNames,
} from '../../src/config/cookies.js'

// ==========================================
// UTILISATEUR FICTIF
// ==========================================

const user = {
  id: randomUUID(),
  role: 'PATIENT',
}

const {
  accessToken,
  refreshToken,
} = generateTokenPair(user)

// ==========================================
// SIMULATION D'UNE REQUÊTE EXPRESS
// ==========================================

async function run(
  token,
  load = async () => user
) {
  const req = {
    cookies: {
      [cookieNames.access]: token,
    },

    // Tentative de fournir un autre rôle
    body: {
      role: 'DOCTOR',
    },
  }

  const res = {
    set() {},

    status(code) {
      this.code = code
      return this
    },

    json(body) {
      this.body = body
    },
  }

  let calls = 0

  await createAuthMiddleware(load)(
    req,
    res,
    () => {
      calls++
    }
  )

  return {
    req,
    res,
    calls,
  }
}

// ==========================================
// TESTS 1, 2 ET 3
// ==========================================

for (const [name, token] of [
  ['Cookie absent', undefined],
  ['JWT invalide', 'incorrect'],
  ['Refresh utilisé comme accès', refreshToken],
]) {
  test(name, async () => {
    const r = await run(token, () =>
      assert.fail('Lecture inutile')
    )

    assert.equal(r.res.code, 401)

    assert.equal(r.calls, 0)
  })
}

// ==========================================
// TEST 4 - IDENTITÉ ET RÔLE AUTHENTIFIÉS
// ==========================================

test(
  'Identité vérifiée et rôle du corps ignoré',
  async () => {
    const r = await run(accessToken)

    assert.equal(r.calls, 1)

    assert.equal(r.req.auth.sub, user.id)

    assert.equal(r.req.auth.role, 'PATIENT')
  }
)

// ==========================================
// TEST 5 - RÔLE ACTUEL PRIORITAIRE
// ==========================================

test('Rôle actuel prioritaire', async () => {
  const r = await run(
    accessToken,
    async () => ({
      ...user,
      role: 'DOCTOR',
    })
  )

  assert.equal(r.req.auth.role, 'DOCTOR')
})

// ==========================================
// TEST 6 - COMPTE DÉSACTIVÉ
// ==========================================

test('Compte désactivé ou supprimé', async () => {
  const r = await run(
    accessToken,
    async () => {
      throw new AuthError()
    }
  )

  assert.equal(r.res.code, 401)

  assert.equal(r.calls, 0)
})

// ==========================================
// TEST 7 - ERREUR INTERNE
// ==========================================

test(
  'Erreur interne sans fuite de détails',
  async () => {
    const r = await run(
      accessToken,
      async () => {
        throw new Error('détail privé')
      }
    )

    assert.equal(r.res.code, 500)

    assert.equal(r.calls, 0)

    assert.ok(
      !JSON.stringify(r.res.body)
        .includes('détail privé')
    )
  }
)