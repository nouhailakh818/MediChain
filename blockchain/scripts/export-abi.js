import { readFile, writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

async function exportABI() {

  console.log('===================================')
  console.log('   MEDICHAIN - EXPORT ABI')
  console.log('===================================')

  // Fichier généré par Hardhat
  const artifactPath = path.resolve(
    __dirname,
    '../artifacts/contracts/MedicalRecord.sol/MedicalRecord.json'
  )

  // Dossier de destination dans le backend
  const destinationDir = path.resolve(
    __dirname,
    '../../backend/src/contracts'
  )

  // Lecture du fichier compilé
  const fileContent = await readFile(artifactPath, 'utf8')

  const artifact = JSON.parse(fileContent)

  // Extraction de l'ABI
  const abi = artifact.abi

  if (!Array.isArray(abi) || abi.length === 0) {
    throw new Error('ABI introuvable ou invalide')
  }

  // Création du dossier si nécessaire
  await mkdir(destinationDir, { recursive: true })

  // Fichier de destination
  const destinationPath = path.join(
    destinationDir,
    'MedicalRecordABI.json'
  )

  // Enregistrement de l'ABI
  await writeFile(
    destinationPath,
    JSON.stringify(abi, null, 2),
    'utf8'
  )

  // Affichage des fonctions disponibles
  const functions = abi.filter(
    item => item.type === 'function'
  )

  console.log('Contrat :', artifact.contractName)
  console.log('Nombre de fonctions :', functions.length)

  console.log('\nFonctions disponibles :')

  functions.forEach(func => {
    console.log(`- ${func.name}()`)
  })

  console.log('\nABI exportée avec succès')
  console.log('Destination :', destinationPath)

  console.log('===================================')
}

exportABI().catch(error => {
  console.error('Erreur export ABI :', error.message)
  process.exitCode = 1
})