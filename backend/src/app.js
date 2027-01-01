import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import cookieParser from 'cookie-parser'
import blockchainRoutes from './routes/blockchain.routes.js'
import medicalRecordRoutes from './routes/medicalRecord.routes.js'
const app = express()

// Sécurité HTTP
app.use(helmet())

// Communication avec le frontend
app.use(cors({
  origin: process.env.FRONTEND_URL,
  credentials: true
}))

// Lecture des données JSON
app.use(express.json({ limit: '100kb' }))

// Lecture des cookies
app.use(cookieParser())

// Journalisation en développement
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'))
}

// Route principale
app.get('/', (req, res) => {
  res.json({
    message: 'Bienvenue sur MediChain API',
    version: '1.0.0'
  })
})

// Vérification du fonctionnement du serveur
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'MediChain Backend fonctionne correctement',
    status: 'UP',
    timestamp: new Date().toISOString()
  })
})
app.use('/api/blockchain', blockchainRoutes)

app.use('/api/medical-record', medicalRecordRoutes)
export default app