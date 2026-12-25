import 'dotenv/config'
import { ethers } from 'ethers'

// Configuration du réseau Blockchain
const rpcUrl = process.env.BLOCKCHAIN_RPC_URL
const contractAddress = process.env.CONTRACT_ADDRESS

if (!rpcUrl || !ethers.isAddress(contractAddress)) {
  throw new Error('Configuration Blockchain invalide')
}

// Connexion à la Blockchain
const provider = new ethers.JsonRpcProvider(rpcUrl)

// ABI minimale du contrat Counter
const counterABI = [
  'function x() view returns (uint256)'
]

// Connexion au Smart Contract
const contract = new ethers.Contract(
  contractAddress,
  counterABI,
  provider
)

export { provider, contract }