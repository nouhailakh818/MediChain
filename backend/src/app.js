import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import cookieParser from 'cookie-parser'

// Routes
import blockchainRoutes from './routes/blockchain.routes.js'
import medicalRecordRoutes from './routes/medicalRecord.routes.js'
import authRoutes from './routes/auth.routes.js'

// Middleware de sécurité
import { apiLimiter } from './middlewares/rateLimit.middleware.js'

const app = express()

// Sécurité HTTP
app.disable('x-powered-by')
app.use(helmet())

// Configuration CORS
app.use(cors({
  origin: process.env.FRONTEND_URL,
  credentials: true,

  methods: [
    'GET',
    'POST',
    'PUT',
    'PATCH',
    'DELETE',
    'OPTIONS',
  ],

  allowedHeaders: [
    'Content-Type',
    'X-CSRF-Protection',
  ],
}))

// Journalisation
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'))
}

// Limitation des requêtes
app.use('/api', apiLimiter)

// Lecture JSON
app.use(express.json({
  limit: '100kb',
}))

// Lecture cookies
app.use(cookieParser())

// Route principale
app.get('/', (req, res) => {
  res.json({
    message: 'Bienvenue sur MediChain API',
    version: '1.0.0',
  })
})

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'MediChain Backend fonctionne correctement',
    status: 'UP',
    timestamp: new Date().toISOString(),
  })
})

// Routes authentification
app.use('/api/auth', authRoutes)

// Routes blockchain
app.use('/api/blockchain', blockchainRoutes)

// Routes MedicalRecord
app.use('/api/medical-record', medicalRecordRoutes)

// Gestion des erreurs 404
app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: 'Route introuvable',
  })
})

// Gestion globale des erreurs
app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error)
  }

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Format JSON invalide',
    })
  }

  if (error.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: 'Requête trop volumineuse',
    })
  }

  console.error(
    'Erreur Express :',
    error?.code ?? error?.name
  )

  return res.status(500).json({
    success: false,
    message: 'Erreur interne du serveur',
  })
})

export default app