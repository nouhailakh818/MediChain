import 'dotenv/config'
import app from './app.js'

const PORT = Number(process.env.PORT || 5000)
const HOST = '127.0.0.1'

const server = app.listen(PORT, HOST, () => {
  console.log('================================')
  console.log('       MediChain Backend')
  console.log('================================')
  console.log(`Server: http://${HOST}:${PORT}`)
  console.log(`Health: http://${HOST}:${PORT}/api/health`)
  console.log(`Environment: ${process.env.NODE_ENV}`)
  console.log('================================')
})

server.on('error', (error) => {
  console.error('Erreur de démarrage du serveur :', error)
  process.exit(1)
})