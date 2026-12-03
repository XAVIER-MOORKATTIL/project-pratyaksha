const Asset = require("../models/Asset");
const { computeEvidenceHash } = require("./merkleService");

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

module.exports = { createAssetWithProof };
