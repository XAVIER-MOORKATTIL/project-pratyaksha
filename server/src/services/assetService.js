const Asset = require("../models/Asset");
const { computeEvidenceHash } = require("./merkleService");
const { verifyPhysicalReality } = require("./physicalVerifier");

async function createAssetWithProof(input) {
  const latestAsset = await Asset.findOne({})
    .sort({ createdAt: -1, _id: -1 })
    .select("evidenceHash")
    .lean();

  const asset = new Asset({
    ...input,
    previousHash: latestAsset ? latestAsset.evidenceHash : null,
  });
  asset.evidenceHash = computeEvidenceHash(asset);
  return asset.save();
}

async function auditAssetWithProof(assetId) {
  const existingAsset = await Asset.findById(assetId).lean();
  if (!existingAsset) return null;

  const [longitude, latitude] = existingAsset.location.coordinates;
  const telemetry = await verifyPhysicalReality({
    title: existingAsset.title,
    category: existingAsset.category || "Public infrastructure",
    latitude,
    longitude,
    sanctionedBudgetINR: existingAsset.sanctionedBudgetINR,
  });

  const session = await Asset.startSession();
  let auditedAsset = null;
  try {
    await session.withTransaction(async () => {
      const assets = await Asset.find({})
        .sort({ createdAt: 1, _id: 1 })
        .session(session);
      const index = assets.findIndex((asset) => String(asset._id) === String(assetId));
      if (index === -1) return;

      const target = assets[index];
      Object.assign(target, telemetry);
      if (
        target.sanctionedBudgetINR > 5_000_000 &&
        target.physicalMatchScore < 35
      ) {
        target.status = "Anomaly Detected";
      }

      let previousHash = index === 0 ? null : assets[index - 1].evidenceHash;
      for (let current = index; current < assets.length; current += 1) {
        const asset = assets[current];
        asset.previousHash = previousHash;
        asset.evidenceHash = computeEvidenceHash(asset);
        await asset.save({ session });
        previousHash = asset.evidenceHash;
      }
      auditedAsset = target.toObject();
    });
  } finally {
    await session.endSession();
  }

  return auditedAsset;
}

module.exports = { auditAssetWithProof, createAssetWithProof };
