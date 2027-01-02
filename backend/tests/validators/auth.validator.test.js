import test from 'node:test'
import assert from 'node:assert/strict'

import {
  loginSchema,
  validateLogin,
} from '../../src/validators/auth.validator.js'

// Données fictives
const validUser = {
  email: 'karim@medichain.test',
  password: 'PasswordFictif123!',
}

// TEST 1
test('Accepte des données valides', () => {
  const result = loginSchema.safeParse(validUser)

  assert.equal(result.success, true)
})

// TEST 2
test('Normalise l’adresse email', () => {
  const result = loginSchema.parse({
    ...validUser,
    email: '  KARIM@MEDICHAIN.TEST  ',
  })

  assert.equal(result.email, 'karim@medichain.test')
})

// TEST 3
test('Refuse un email invalide', () => {
  const result = loginSchema.safeParse({
    ...validUser,
    email: 'email-invalide',
  })

  assert.equal(result.success, false)
})

// TEST 4
test('Refuse un email vide', () => {
  const result = loginSchema.safeParse({
    ...validUser,
    email: '   ',
  })

  assert.equal(result.success, false)
})

// TEST 5
test('Refuse un mot de passe vide', () => {
  const result = loginSchema.safeParse({
    ...validUser,
    password: '',
  })

  assert.equal(result.success, false)
})

// TEST 6
test('Refuse un mot de passe absent', () => {
  const result = loginSchema.safeParse({
    email: validUser.email,
  })

  assert.equal(result.success, false)
})

// TEST 7
test('Refuse un email numérique', () => {
  const result = loginSchema.safeParse({
    ...validUser,
    email: 123456,
  })

  assert.equal(result.success, false)
})

// TEST 8
test('Refuse un rôle fourni par le client', () => {
  const result = loginSchema.safeParse({
    ...validUser,
    role: 'DOCTOR',
  })

  assert.equal(result.success, false)
})

// TEST 9
test('Refuse un champ isAdmin supplémentaire', () => {
  const result = loginSchema.safeParse({
    ...validUser,
    isAdmin: true,
  })

  assert.equal(result.success, false)
})

// TEST 10
test('Refuse un mot de passe trop long', () => {
  const result = loginSchema.safeParse({
    ...validUser,
    password: 'A'.repeat(1025),
  })

  assert.equal(result.success, false)
})

// TEST 11
test('Conserve exactement le mot de passe', () => {
  const password = '  TestPassword123!  '

  const result = loginSchema.parse({
    email: validUser.email,
    password,
  })

  assert.equal(result.password, password)
})

// TEST 12
test('Le middleware accepte une requête valide', () => {
  const req = {
    body: validUser,
  }

  const res = {}

  let nextCalled = false

  validateLogin(req, res, () => {
    nextCalled = true
  })

  assert.equal(nextCalled, true)
  assert.deepEqual(req.validatedBody, validUser)
})

// TEST 13
test('Le middleware retourne HTTP 400 si invalide', () => {
  const req = {
    body: {
      email: 'incorrect',
      password: '',
    },
  }

  let statusCode
  let response

  const res = {
    status(code) {
      statusCode = code
      return this
    },

    json(data) {
      response = data
    },
  }

  validateLogin(req, res, () => {
    assert.fail('next ne doit pas être appelé')
  })

  assert.equal(statusCode, 400)
  assert.equal(response.success, false)
  assert.ok(response.errors.length > 0)
})