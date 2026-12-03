const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const test = require("node:test");
const {
  computeInclusionProof,
  computeMerkleRoot,
} = require("./src/services/merkleService");
const { publicKeyPem, signWitness } = require("./src/services/witness");

function hashPair(leftHash, rightHash) {
  return crypto
    .createHash("sha256")
    .update(Buffer.concat([Buffer.from(leftHash, "hex"), Buffer.from(rightHash, "hex")]))
    .digest("hex");
}

test("Merkle inclusion proofs reconstruct roots, including duplicated odd leaves", () => {
  const hashes = ["one", "two", "three", "four", "five"].map((value) =>
    crypto.createHash("sha256").update(value).digest("hex"),
  );
  const expectedRoot = computeMerkleRoot(hashes);

  for (let leafIndex = 0; leafIndex < hashes.length; leafIndex += 1) {
    const proof = computeInclusionProof(hashes, leafIndex);
    let currentHash = proof.leafHash;

    for (const sibling of proof.siblings) {
      currentHash =
        sibling.position === "left"
          ? hashPair(sibling.hash, currentHash)
          : hashPair(currentHash, sibling.hash);
    }

    assert.equal(proof.leafHash, hashes[leafIndex]);
    assert.equal(proof.merkleRoot, expectedRoot);
    assert.equal(currentHash, expectedRoot);
  }
});

test("Witness signatures verify the exact attested payload", () => {
  const payload = {
    merkleRoot: "ab".repeat(32),
    totalRecords: 3,
    timestamp: "2026-12-03T00:00:00.000Z",
  };
  const signature = Buffer.from(signWitness(payload), "base64");
  const publicKey = crypto.createPublicKey(publicKeyPem);

  assert.equal(crypto.verify(null, Buffer.from(JSON.stringify(payload)), publicKey, signature), true);
  assert.equal(
    crypto.verify(
      null,
      Buffer.from(JSON.stringify({ ...payload, totalRecords: 4 })),
      publicKey,
      signature,
    ),
    false,
  );
});
