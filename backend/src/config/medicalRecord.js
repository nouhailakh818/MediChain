import 'dotenv/config'
import { ethers } from 'ethers'
import { readFileSync } from 'node:fs'

// Chargement de l'ABI
const abi = JSON.parse(
  readFileSync(
    new URL('../contracts/MedicalRecordABI.json', import.meta.url),
    'utf8'
  )
)

// Configuration
const rpcUrl = process.env.BLOCKCHAIN_RPC_URL
const contractAddress = process.env.MEDICAL_RECORD_ADDRESS
const chainId = Number(process.env.CHAIN_ID)
const signerIndex = Number(process.env.MEDICAL_RECORD_SIGNER_INDEX)

// Vérification des variables
if (!rpcUrl) {
  throw new Error('BLOCKCHAIN_RPC_URL manquante')
}

if (!ethers.isAddress(contractAddress)) {
  throw new Error('Adresse MedicalRecord invalide')
}

if (!Array.isArray(abi)) {
  throw new Error('ABI MedicalRecord invalide')
}

// Connexion à la blockchain
const medicalProvider = new ethers.JsonRpcProvider(rpcUrl)

// Contrat en lecture seule
const medicalRecordContract = new ethers.Contract(
  contractAddress,
  abi,
  medicalProvider
)

// Vérification du réseau et du déploiement
async function checkMedicalRecord() {
  const network = await medicalProvider.getNetwork()

  if (network.chainId !== BigInt(chainId)) {
    throw new Error('Réseau blockchain incorrect')
  }

  const code = await medicalProvider.getCode(contractAddress)

  if (code === '0x') {
    throw new Error('MedicalRecord introuvable à cette adresse')
  }

  const owner = await medicalRecordContract.owner()

  return {
    connected: true,
    chainId: network.chainId.toString(),
    contractAddress,
    owner,
  }
}

// Contrat avec autorisation d'écriture locale
async function getMedicalRecordWriter() {
  if (
    process.env.NODE_ENV !== 'development' ||
    chainId !== 31337 ||
    rpcUrl !== 'http://127.0.0.1:8545'
  ) {
    throw new Error('Signataire réservé à Hardhat local')
  }

  if (!Number.isInteger(signerIndex) || signerIndex < 1) {
    throw new Error('Index du signataire invalide')
  }

  const { owner } = await checkMedicalRecord()

  const signer = await medicalProvider.getSigner(signerIndex)
  const signerAddress = await signer.getAddress()

  if (signerAddress.toLowerCase() === owner.toLowerCase()) {
    throw new Error('Le signataire doit être distinct du propriétaire')
  }

  const authorized =
    await medicalRecordContract.authorizedWriters(signerAddress)

  if (!authorized) {
    throw new Error('Signataire non autorisé')
  }

  return medicalRecordContract.connect(signer)
}

export {
  medicalProvider,
  medicalRecordContract,
  getMedicalRecordWriter,
  checkMedicalRecord,
}