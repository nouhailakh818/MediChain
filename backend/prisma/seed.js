import 'dotenv/config'
import argon2 from 'argon2'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client.ts'

// Configuration PostgreSQL
const connectionString = process.env.DATABASE_URL
const url = new URL(connectionString)

// Autoriser uniquement la base locale de développement
if (
  process.env.NODE_ENV !== 'development' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
  url.pathname !== '/medichain' ||
  (url.searchParams.get('schema') ?? 'public') !== 'public'
) {
  throw new Error('Seed réservé à la base locale medichain.')
}

// Mot de passe de démonstration
const password = process.env.SEED_PASSWORD

if (!password || password.length < 16) {
  throw new Error('SEED_PASSWORD doit contenir au moins 16 caractères.')
}

// Initialisation Prisma
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString })
})

// Médecins fictifs
const doctors = [
  ['karim', 'Karim', 'Bennani', 'Médecine générale', 'DEMO-001'],
  ['sara', 'Sara', 'Amrani', 'Cardiologie', 'DEMO-002']
]

// Patients fictifs
const patients = [
  ['ahmed', 'Ahmed', 'Idrissi', '1995-03-12'],
  ['lina', 'Lina', 'Mansouri', '2001-08-20'],
  ['yassine', 'Yassine', 'Alaoui', '1988-11-03']
]

// Autorisations médecin-patient
const permissions = [
  ['karim', 'ahmed', 'APPROVED'],
  ['karim', 'lina', 'APPROVED'],
  ['karim', 'yassine', 'REVOKED'],
  ['sara', 'ahmed', 'PENDING'],
  ['sara', 'lina', 'REJECTED'],
  ['sara', 'yassine', 'APPROVED']
]

async function seed() {

  console.log('Initialisation des données MediChain...')

  const accounts = []

  // Préparation des comptes
  for (const [
    key,
    firstName,
    lastName,
    detail,
    licenseNumber
  ] of [...doctors, ...patients]) {

    const role = licenseNumber ? 'DOCTOR' : 'PATIENT'

    const email = key + '@medichain.test'

    const profile = licenseNumber
      ? {
          doctor: {
            create: {
              firstName,
              lastName,
              specialty: detail,
              licenseNumber
            }
          }
        }
      : {
          patient: {
            create: {
              firstName,
              lastName,
              birthDate: new Date(detail)
            }
          }
        }

    // Hachage du mot de passe
    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id
    })

    accounts.push({
      key,
      email,
      role,
      passwordHash,
      profile
    })
  }

  // Transaction Prisma
  await prisma.$transaction(async (tx) => {

    const ids = new Map()

    // Création des utilisateurs
    for (const {
      key,
      email,
      role,
      passwordHash,
      profile
    } of accounts) {

      const user = await tx.user.upsert({
        where: { email },
        update: {},
        create: {
          email,
          role,
          passwordHash,
          ...profile
        },
        include: {
          doctor: true,
          patient: true
        }
      })

      const target = role === 'DOCTOR'
        ? user.doctor
        : user.patient

      if (
        user.role !== role ||
        !target ||
        (user.doctor && user.patient) ||
        !(await argon2.verify(user.passwordHash, password))
      ) {
        throw new Error('Compte incompatible : ' + email)
      }

      ids.set(key, target.id)

      console.log('Compte vérifié :', email)
    }

    // Création des autorisations
    for (const [doc, patient, status] of permissions) {

      const pair = {
        doctorId: ids.get(doc),
        patientId: ids.get(patient)
      }

      await tx.doctorPatientAccess.upsert({
        where: {
          doctorId_patientId: pair
        },

        update: {},

        create: {
          ...pair,
          status,

          grantedAt:
            ['APPROVED', 'REVOKED'].includes(status)
              ? new Date('2026-12-01T10:00:00Z')
              : null,

          revokedAt:
            status === 'REVOKED'
              ? new Date('2026-12-10T10:00:00Z')
              : null
        }
      })
    }

  }, { timeout: 30000 })

  console.log('================================')
  console.log('Seed terminé avec succès')
  console.log('5 utilisateurs')
  console.log('2 médecins')
  console.log('3 patients')
  console.log('6 autorisations')
  console.log('================================')
}

// Exécution
try {
  await seed()
} finally {
  await prisma.$disconnect()
}