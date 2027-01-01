import { readFile } from 'node:fs/promises'
import { randomUUID, randomBytes, createCipheriv } from 'node:crypto'
import assert from 'node:assert/strict'
import { ethers } from 'ethers'

// Lecture des fichiers JSON
const readJSON = async path =>
  JSON.parse(
    await readFile(new URL(path, import.meta.url), 'utf8')
  )

// Connexion à la Blockchain locale
const provider = new ethers.JsonRpcProvider(
  'http://127.0.0.1:8545',
  undefined,
  { batchMaxCount: 1 }
)

async function main() {

  console.log('========================================')
  console.log(' MEDICHAIN - TEST INTEGRITE BLOCKCHAIN')
  console.log('========================================')

  // 1. Vérification du réseau
  const chainId = await provider.send('eth_chainId', [])

  assert.equal(chainId, '0x7a69', 'Réseau Hardhat incorrect')

  console.log('Blockchain connectée')
  console.log('Chain ID :', Number(chainId))

  // 2. Récupération de l'adresse du contrat
  const addresses = await readJSON(
    '../ignition/deployments/chain-31337/deployed_addresses.json'
  )

  const address =
    process.env.MEDICAL_RECORD_ADDRESS ||
    addresses['MedicalRecordModule#MedicalRecord']

  assert.ok(
    ethers.isAddress(address),
    'Adresse MedicalRecord introuvable'
  )

  // 3. Récupération de ABI
  const artifact = await readJSON(
    '../artifacts/contracts/MedicalRecord.sol/MedicalRecord.json'
  )

  const code = await provider.getCode(address)

  assert.ok(
    code !== '0x' && code === artifact.deployedBytecode,
    'Contrat absent ou différent du contrat compilé'
  )

  // 4. Sélection du signataire autorisé
  const signer = await provider.getSigner(1)

  const writer = await signer.getAddress()

  const contract = new ethers.Contract(
    address,
    artifact.abi,
    signer
  )

  assert.ok(
    await contract.authorizedWriters(writer),
    'Signataire non autorisé'
  )

  console.log('Contrat :', address)
  console.log('Signataire :', writer)

  // 5. Création d'une consultation fictive
  console.log('\n--- CONSULTATION MEDICALE ---')

  const medicalData = {
    reason: 'Consultation générale',
    symptoms: 'Fièvre et fatigue',
    diagnosis: 'Diagnostic fictif A',
    treatment: 'Traitement fictif B',
    observations: 'Contrôle ultérieur'
  }

  // 6. Chiffrement AES-256-GCM
  const key = randomBytes(32)
  const nonce = randomBytes(12)

  const cipher = createCipheriv(
    'aes-256-gcm',
    key,
    nonce
  )

  const data = Buffer.concat([
    cipher.update(JSON.stringify(medicalData), 'utf8'),
    cipher.final()
  ])

  const authTag = cipher.getAuthTag()

  console.log('Chiffrement AES-256-GCM réussi')

  // 7. Génération des identifiants
  const uuid = randomUUID()

  const id = ethers.zeroPadValue(
    '0x' + uuid.replaceAll('-', ''),
    32
  )

  const visit = {
    version: 1,
    visitId: uuid,
    doctorId: randomUUID(),
    patientId: randomUUID(),
    visitDate: new Date().toISOString(),
    encryptedData: data.toString('base64'),
    nonce: nonce.toString('base64'),
    authTag: authTag.toString('base64')
  }

  console.log('UUID consultation :', uuid)

  // 8. Calcul SHA-256
  const digest = obj =>
    ethers.sha256(
      ethers.toUtf8Bytes(JSON.stringify(obj))
    )

  const original = digest(visit)

  console.log('Empreinte originale :', original)

  // 9. Enregistrement Blockchain
  console.log('\n--- ENREGISTREMENT BLOCKCHAIN ---')

  assert.equal(await contract.visitExists(id), false)

  const tx = await contract.addVisit(id, original)

  console.log('Transaction Hash :', tx.hash)

  const receipt = await tx.wait()

  assert.equal(receipt?.status, 1)

  console.log('Transaction confirmée')
  console.log('Numéro du bloc :', receipt.blockNumber)
  console.log('Gas utilisé :', receipt.gasUsed.toString())

  // 10. Récupération de la preuve
  const proof = await contract.getVisitProof(id)

  console.log('Hash Blockchain :', proof.dataHash)

  assert.equal(proof.dataHash, original)
  assert.equal(proof.writer, writer)

  // 11. Vérification des données originales
  console.log('\n--- TEST 1 : DONNEES ORIGINALES ---')

  const valid = await contract.verifyVisit(id, original)

  console.log('Intégrité vérifiée :', valid)

  assert.equal(valid, true)

  console.log('SUCCESS : Consultation intacte')

  // 12. Simulation d'une modification
  console.log('\n--- TEST 2 : DONNEES MODIFIEES ---')

  const copy = Buffer.from(data)

  // Modification d'un octet de la copie
  copy[0] ^= 1

  const changed = digest({
    ...visit,
    encryptedData: copy.toString('base64')
  })

  console.log('Hash original :', original)
  console.log('Hash modifié :', changed)

  // 13. Vérification après modification
  const accepted = await contract.verifyVisit(id, changed)

  console.log('Intégrité vérifiée :', accepted)

  assert.equal(accepted, false)

  console.log('ALERTE : Modification détectée')

  // 14. Vérification de la preuve originale
  const storedHash = await contract.getVisitHash(id)

  assert.equal(storedHash, original)

  console.log('\n========================================')
  console.log('TEST REUSSI')
  console.log('Chiffrement : OK')
  console.log('Enregistrement Blockchain : OK')
  console.log('Vérification intégrité : OK')
  console.log('Détection modification : OK')
  console.log('Preuve originale conservée : OK')
  console.log('========================================')
}

try {
  await main()
} catch (error) {
  console.error('Erreur :', error.shortMessage ?? error.message)
  process.exitCode = 1
} finally {
  provider.destroy()
}