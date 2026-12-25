import { provider, contract } from '../../config/blockchain.js'

// Vérifier la connexion à la Blockchain
export const getBlockchainStatus = async () => {

  const network = await provider.getNetwork()

  const blockNumber = await provider.getBlockNumber()

  const contractAddress = await contract.getAddress()

  const code = await provider.getCode(contractAddress)

  if (network.chainId !== BigInt(process.env.CHAIN_ID)) {
    throw new Error('Réseau Blockchain incorrect')
  }

  return {
    connected: true,
    chainId: network.chainId.toString(),
    blockNumber,
    contractAddress,
    contractDeployed: code !== '0x'
  }
}

// Lire la valeur du compteur
export const getCounterValue = async () => {

  const status = await getBlockchainStatus()

  if (!status.contractDeployed) {
    throw new Error('Smart Contract introuvable')
  }

  const value = await contract.x()

  return {
    counter: value.toString()
  }
}