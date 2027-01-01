import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

// Démonstration locale uniquement. Le compte 0 administre, le compte 1 écrit.
export default buildModule("MedicalRecordModule", (m) => {
  const medicalRecord = m.contract("MedicalRecord", [m.getAccount(0), m.getAccount(1)]);
  return { medicalRecord };
});
