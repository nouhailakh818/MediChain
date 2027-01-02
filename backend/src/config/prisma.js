import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client.ts'

// ==========================================
// CONFIGURATION POSTGRESQL
// ==========================================

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error('DATABASE_URL est manquante dans le fichier .env')
}

// ==========================================
// INITIALISATION PRISMA CLIENT
// ==========================================

const adapter = new PrismaPg({
  connectionString,
  max: 10,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
})

const prisma = new PrismaClient({
  adapter,

  log:
    process.env.NODE_ENV === 'development'
      ? ['warn', 'error']
      : ['error'],
})

// ==========================================
// CONNEXION À POSTGRESQL
// ==========================================

export async function connectDatabase() {
  try {
    await prisma.$connect()

    await prisma.$queryRaw`SELECT 1`

    console.log('PostgreSQL connecté avec succès')
  } catch (error) {
    console.error('Erreur de connexion PostgreSQL')

    throw error
  }
}

// ==========================================
// DÉCONNEXION
// ==========================================

export async function disconnectDatabase() {
  await prisma.$disconnect()

  console.log('PostgreSQL déconnecté')
}

export default prisma