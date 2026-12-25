import {
  getBlockchainStatus,
  getCounterValue
} from '../services/blockchain/blockchain.service.js'

// État de la Blockchain
export const blockchainStatus = async (req, res) => {
  try {

    const data = await getBlockchainStatus()

    res.status(200).json({
      success: true,
      message: 'Blockchain connectée avec succès',
      data
    })

  } catch (error) {

    console.error(error.message)

    res.status(503).json({
      success: false,
      message: 'Blockchain indisponible ou réseau incorrect'
    })
  }
}

// Lecture du compteur
export const readCounter = async (req, res) => {
  try {

    const data = await getCounterValue()

    res.status(200).json({
      success: true,
      message: 'Lecture du Smart Contract réussie',
      data
    })

  } catch (error) {

    console.error(error.message)

    res.status(503).json({
      success: false,
      message: 'Impossible de lire le Smart Contract'
    })
  }
}