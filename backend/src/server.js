import 'dotenv/config'
import app from './app.js'

const PORT = Number(process.env.PORT || 5000)

app.listen(PORT, 'localhost', () => {
  console.log('================================')
  console.log('       MediChain Backend')
  console.log('================================')
  console.log(`Server: http://localhost:${PORT}`)
  console.log(`Health: http://localhost:${PORT}/api/health`)
  console.log(`Environment: ${process.env.NODE_ENV}`)
  console.log('================================')
})