const crypto = require("crypto");
const Asset = require("../models/Asset");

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

function computeEvidenceHash(asset) {
  const proofData = {
    title: asset.title,
    state: asset.state,
    district: asset.district,
    sanctionedBudgetINR: asset.sanctionedBudgetINR,
    status: asset.status,
    coordinates: asset.location.coordinates,
    createdAt: new Date(asset.createdAt).toISOString(),
    sensorMetadata: asset.sensorMetadata || {},
    satelliteMetadata: asset.satelliteMetadata || {},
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
      nextLevel.push(
        crypto
          .createHash("sha256")
          .update(Buffer.concat([left, right]))
          .digest()
      );
    }
    level = nextLevel;
  }

  return level[0].toString("hex");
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

  return {
    valid: tamperedIds.length === 0,
    totalRecords: assets.length,
    merkleRoot: computeMerkleRoot(assets.map((asset) => asset.evidenceHash)),
    tamperedIds,
  };
}

module.exports = {
  computeEvidenceHash,
  getLiveMerkleRoot,
  verifyChain,
};
