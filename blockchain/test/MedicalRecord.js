import { expect } from "chai";
import { network } from "hardhat";

describe("MedicalRecord", function () {
  let ethers, owner, writer, other, registry, id, hash, altered;
  before(async function () {
    ({ ethers } = await network.create());
    [owner, writer, other] = await ethers.getSigners();
    const uuid = "f1444b65-cbcb-4697-9ea9-15ef1cc2d3fc";
    id = ethers.zeroPadValue("0x" + uuid.replaceAll("-", ""), 32);
    hash = ethers.sha256(ethers.toUtf8Bytes("chiffre-fictif-1"));
    altered = ethers.sha256(ethers.toUtf8Bytes("chiffre-fictif-2"));
  });
  beforeEach(async function () {
    registry = await ethers.deployContract("MedicalRecord", [owner.address, writer.address]);
    await registry.waitForDeployment();
  });
  it("sépare le propriétaire du signataire du backend", async function () {
    expect(await registry.owner()).to.equal(owner.address);
    expect(await registry.authorizedWriters(writer.address)).to.equal(true);
    await expect(registry.addVisit(id, hash)).to.be.revertedWithCustomError(registry, "UnauthorizedWriter");
  });
  it("enregistre une preuve et émet VisitAdded", async function () {
    await expect(registry.connect(writer).addVisit(id, hash)).to.emit(registry, "VisitAdded");
    const proof = await registry.getVisitProof(id);
    expect(proof.writer).to.equal(writer.address);
    expect(proof.dataHash).to.equal(hash);
    expect(proof.recordedAt > 0n).to.equal(true);
    expect(await registry.visitExists(id)).to.equal(true);
  });
  it("distingue une empreinte identique et une empreinte différente", async function () {
    await registry.connect(writer).addVisit(id, hash);
    expect(await registry.verifyVisit(id, hash)).to.equal(true);
    expect(await registry.verifyVisit(id, altered)).to.equal(false);
  });
  it("signale une preuve absente", async function () {
    expect(await registry.visitExists(id)).to.equal(false);
    await expect(registry.verifyVisit(id,hash)).to.be.revertedWithCustomError(registry,"VisitNotFound");
  });
  it("interdit tout remplacement, même par le signataire initial", async function () {
    const w = registry.connect(writer);
    await w.addVisit(id, hash);
    await expect(w.addVisit(id, altered)).to.be.revertedWithCustomError(registry,"VisitAlreadyExists");
    expect(await w.getVisitHash(id)).to.equal(hash);
  });
  it("refuse les valeurs nulles", async function () {
    const w = registry.connect(writer);
    await expect(w.addVisit(ethers.ZeroHash, hash)).to.be.revertedWithCustomError(registry,"InvalidVisitId");
    await expect(w.addVisit(id, ethers.ZeroHash)).to.be.revertedWithCustomError(registry,"InvalidDataHash");
    await expect(registry.authorizeWriter(ethers.ZeroAddress)).to.be.revertedWithCustomError(registry,"InvalidWriter");
  });
  it("réserve la gestion des signataires au propriétaire", async function () {
    const outsider = registry.connect(other);
    await expect(outsider.authorizeWriter(other.address)).to.be.revertedWithCustomError(registry,"OwnableUnauthorizedAccount");
    await expect(outsider.revokeWriter(writer.address)).to.be.revertedWithCustomError(registry,"OwnableUnauthorizedAccount");
  });
  it("applique la révocation et conserve les preuves précédentes", async function () {
    await registry.authorizeWriter(other.address);
    await registry.connect(other).addVisit(id, hash);
    await registry.revokeWriter(other.address);
    await expect(registry.connect(other).addVisit(altered,hash)).to.be.revertedWithCustomError(registry,"UnauthorizedWriter");
    expect(await registry.getVisitHash(id)).to.equal(hash);
  });
});
