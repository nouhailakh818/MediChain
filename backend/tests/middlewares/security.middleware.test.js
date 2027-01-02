import 'dotenv/config'
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { once } from 'node:events'

import {
  csrfProtection,
} from '../../src/middlewares/csrf.middleware.js'

import {
  loginLimiter,
  refreshLimiter,
} from '../../src/middlewares/rateLimit.middleware.js'

// ==========================================
// SERVEUR EXPRESS DE TEST
// ==========================================

const app = express()

const origin = new URL(
  process.env.FRONTEND_URL
).origin

app.use(express.json())

const validHeaders = {
  Origin: origin,
  'X-CSRF-Protection': '1',
  'Content-Type': 'application/json',
}

app.get('/test', csrfProtection, (req, res) => {
  res.status(200).json({ success: true })
})

app.post('/test', csrfProtection, (req, res) => {
  res.status(200).json({ success: true })
})

app.post(
  '/login',
  csrfProtection,
  loginLimiter,
  (req, res) => {
    if (req.body.valid === true) {
      return res.status(200).json({
        success: true,
      })
    }

    return res.status(401).json({
      success: false,
    })
  }
)

app.post(
  '/refresh',
  csrfProtection,
  refreshLimiter,
  (req, res) => {
    res.status(200).json({
      success: true,
    })
  }
)

let server
let baseUrl

before(async () => {
  server = app.listen(0, '127.0.0.1')

  await once(server, 'listening')

  baseUrl =
    'http://127.0.0.1:' + server.address().port
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close(error => {
      if (error) reject(error)
      else resolve()
    })
  })
})

// ==========================================
// FONCTION DE TEST HTTP
// ==========================================

async function post(
  path,
  headers = validHeaders,
  body = {}
) {
  const response = await fetch(baseUrl + path, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })

  const data = await response.json()

  return {
    status: response.status,
    headers: response.headers,
    data,
  }
}

// ==========================================
// TEST 1 - GET AUTORISÉ
// ==========================================

test('GET autorisé sans en-tête CSRF', async () => {
  const response = await fetch(baseUrl + '/test')

  assert.equal(response.status, 200)
})

// ==========================================
// TEST 2 - ORIGINE VALIDE
// ==========================================

test('POST valide autorisé', async () => {
  const response = await post('/test')

  assert.equal(response.status, 200)
})

// ==========================================
// TEST 3 - ORIGINE ABSENTE
// ==========================================

test('Origine absente refusée', async () => {
  const response = await post('/test', {
    'X-CSRF-Protection': '1',
    'Content-Type': 'application/json',
  })

  assert.equal(response.status, 403)
})

// ==========================================
// TEST 4 - ORIGINE NON AUTORISÉE
// ==========================================

test('Origine inconnue refusée', async () => {
  const response = await post('/test', {
    ...validHeaders,
    Origin: 'https://example.invalid',
  })

  assert.equal(response.status, 403)
})

// ==========================================
// TEST 5 - EN-TÊTE ABSENT
// ==========================================

test('En-tête CSRF absent refusé', async () => {
  const response = await post('/test', {
    Origin: origin,
    'Content-Type': 'application/json',
  })

  assert.equal(response.status, 403)
})

// ==========================================
// TEST 6 - EN-TÊTE INCORRECT
// ==========================================

test('En-tête CSRF incorrect refusé', async () => {
  const response = await post('/test', {
    ...validHeaders,
    'X-CSRF-Protection': 'incorrect',
  })

  assert.equal(response.status, 403)
})

// ==========================================
// TEST 7 - CONNEXIONS RÉUSSIES
// ==========================================

test('Les connexions réussies ne consomment pas la limite',
  async () => {
    for (let i = 0; i < 7; i++) {
      const response = await post(
        '/login',
        validHeaders,
        { valid: true }
      )

      assert.equal(response.status, 200)
    }
  }
)

// ==========================================
// TEST 8 - LIMITATION DES ÉCHECS
// ==========================================

test('Blocage après cinq connexions échouées',
  async () => {
    for (let i = 0; i < 5; i++) {
      const response = await post('/login')

      assert.equal(response.status, 401)
    }

    const blocked = await post('/login')

    assert.equal(blocked.status, 429)
    assert.equal(blocked.data.success, false)

    assert.ok(
      blocked.headers.has('retry-after')
    )
  }
)

// ==========================================
// TEST 9 - LIMITATION DU REFRESH
// ==========================================

test('Blocage après trente renouvellements',
  async () => {
    for (let i = 0; i < 30; i++) {
      const response = await post('/refresh')

      assert.equal(response.status, 200)
    }

    const blocked = await post('/refresh')

    assert.equal(blocked.status, 429)
  }
)