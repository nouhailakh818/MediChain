import { network } from "hardhat";

async function main() {

  console.log("====================================");
  console.log("     MEDICHAIN - BLOCKCHAIN TEST    ");
  console.log("====================================");

  // 1. Connexion au réseau Hardhat
  const { ethers } = await network.connect();

  const provider = ethers.provider;

  const networkInfo = await provider.getNetwork();

  console.log("Chain ID :", networkInfo.chainId.toString());

  // 2. Récupération du compte Ethereum
  const [signer] = await ethers.getSigners();

  console.log("Account address :", signer.address);

  // 3. Vérification du solde
  const balance = await provider.getBalance(signer.address);

  console.log("Balance :", ethers.formatEther(balance), "ETH");

  // 4. Adresse du Smart Contract déployé
  const contractAddress =
    "0x5FbDB2315678afecb367f032d93F642f64180aa3";

  // 5. Connexion au Smart Contract
  const counter = await ethers.getContractAt(
    "Counter",
    contractAddress,
    signer
  );

  console.log("Contract address :", await counter.getAddress());

  // 6. Lecture de la valeur actuelle
  const initialValue = await counter.x();

  console.log("Initial value :", initialValue.toString());

  // 7. Envoi d'une transaction
  console.log("Sending transaction...");

  const transaction = await counter.incBy(10n);

  console.log("Transaction hash :", transaction.hash);

  // 8. Attente de confirmation
  const receipt = await transaction.wait();

  if (!receipt) {
    throw new Error("Transaction not confirmed");
  }

  console.log("Transaction confirmed");

  console.log("Block number :", receipt.blockNumber);

  console.log("Gas used :", receipt.gasUsed.toString());

  // 9. Lecture de la nouvelle valeur
  const newValue = await counter.x();

  console.log("New value :", newValue.toString());

  // 10. Vérification du résultat
  if (newValue === initialValue + 10n) {
    console.log("SUCCESS: Counter updated correctly");
  } else {
    throw new Error("Unexpected counter value");
  }

  console.log("====================================");
}

main().catch((error) => {
  console.error("Error :", error);
  process.exitCode = 1;
});