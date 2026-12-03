const crypto = require("crypto");
const Asset = require("../models/Asset");
const { publicKeyPem, signWitness } = require("./witness");

function stableValue(value) {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(stableValue);
  }
  if (value && typeof value === "object") {
    return Object.keys(value)
      .sort()
      .reduce((sorted, key) => {
        if (value[key] !== undefined) {
          sorted[key] = stableValue(value[key]);
        }
        return sorted;
      }, {});
  }
  return value;
}

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function hashPair(left, right) {
  return crypto
    .createHash("sha256")
    .update(Buffer.concat([left, right]))
    .digest();
}

function computeEvidenceHash(asset) {
  const proofData = {
    title: asset.title,
    category: asset.category,
    state: asset.state,
    district: asset.district,
    sanctionedBudgetINR: asset.sanctionedBudgetINR,
    status: asset.status,
    coordinates: asset.location.coordinates,
    createdAt: new Date(asset.createdAt).toISOString(),
    sensorMetadata: asset.sensorMetadata || {},
    satelliteMetadata: asset.satelliteMetadata || {},
    physicalMatchScore: asset.physicalMatchScore,
    elevationMeters: asset.elevationMeters,
    nearbyFeaturesCount: asset.nearbyFeaturesCount,
    verificationNotes: asset.verificationNotes,
    photoEvidenceHash: asset.photoEvidenceHash,
    gpsAccuracyMeters: asset.gpsAccuracyMeters,
  };

  return sha256(JSON.stringify(stableValue(proofData)));
}

function computeMerkleRoot(hashes) {
  if (hashes.length === 0) {
    return sha256("");
  }

  let level = hashes.map((hash) => Buffer.from(hash, "hex"));

  while (level.length > 1) {
    const nextLevel = [];
    for (let index = 0; index < level.length; index += 2) {
      const left = level[index];
      const right = level[index + 1] || left;
      nextLevel.push(hashPair(left, right));
    }
    level = nextLevel;
  }

  return level[0].toString("hex");
}

function computeInclusionProof(hashes, leafIndex) {
  if (
    !Array.isArray(hashes) ||
    !Number.isInteger(leafIndex) ||
    leafIndex < 0 ||
    leafIndex >= hashes.length
  ) {
    throw new RangeError("A valid leaf index is required to create a Merkle proof.");
  }

  let level = hashes.map((hash) => Buffer.from(hash, "hex"));
  let index = leafIndex;
  const siblings = [];

  while (level.length > 1) {
    const isRightNode = index % 2 === 1;
    const siblingIndex = isRightNode ? index - 1 : index + 1;
    const sibling = level[siblingIndex] || level[index];
    siblings.push({
      hash: sibling.toString("hex"),
      position: isRightNode ? "left" : "right",
    });

    const nextLevel = [];
    for (let current = 0; current < level.length; current += 2) {
      nextLevel.push(hashPair(level[current], level[current + 1] || level[current]));
    }
    level = nextLevel;
    index = Math.floor(index / 2);
  }

  return {
    leafHash: hashes[leafIndex],
    siblings,
    merkleRoot: level[0].toString("hex"),
  };
}

async function getOrderedAssets() {
  return Asset.find({}).sort({ createdAt: 1, _id: 1 }).lean();
}

async function getLiveMerkleRoot(assets) {
  const records = assets || (await getOrderedAssets());
  return computeMerkleRoot(records.map((asset) => asset.evidenceHash));
}

async function verifyChain() {
  const assets = await getOrderedAssets();
  const tamperedIds = [];
  let previousHash = null;

  for (const asset of assets) {
    const evidenceIsValid = computeEvidenceHash(asset) === asset.evidenceHash;
    const linkIsValid = (asset.previousHash || null) === previousHash;

    if (!evidenceIsValid || !linkIsValid) {
      tamperedIds.push(String(asset._id));
    }
    previousHash = asset.evidenceHash;
  }

  const timestamp = new Date().toISOString();
  const merkleRoot = computeMerkleRoot(assets.map((asset) => asset.evidenceHash));
  const totalRecords = assets.length;
  const attestation = { merkleRoot, totalRecords, timestamp };

  return {
    valid: tamperedIds.length === 0,
    ...attestation,
    witnessSignature: signWitness(attestation),
    publicKeyPem,
    tamperedIds,
  };
}

module.exports = {
  computeEvidenceHash,
  computeInclusionProof,
  computeMerkleRoot,
  getOrderedAssets,
  getLiveMerkleRoot,
  verifyChain,
};
