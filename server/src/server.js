require("dotenv").config();

const cors = require("cors");
const express = require("express");
const mongoose = require("mongoose");
const Asset = require("./models/Asset");
const {
  auditAssetWithProof,
  createAssetWithProof,
} = require("./services/assetService");
const { verifyPhysicalReality } = require("./services/physicalVerifier");
const { ingestOgdRecords, OgdInputError } = require("./services/ogdService");
const {
  computeInclusionProof,
  getLiveMerkleRoot,
  getOrderedAssets,
  verifyChain,
} = require("./services/merkleService");
const { publicKeyPem } = require("./services/witness");

const app = express();
app.use(cors({ origin: "*" }));
app.use(express.json());

app.get("/.well-known/pratyaksha-witness.json", (req, res) => {
  res.json({
    algorithm: "Ed25519",
    publicKeyPem,
    service: "Project Pratyaksha Witness",
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/assets", async (req, res, next) => {
  try {
    const assets = await Asset.find({}).sort({ createdAt: 1, _id: 1 }).lean();
    const merkleRoot = await getLiveMerkleRoot(assets);
    res.json({ assets, merkleRoot });
  } catch (error) {
    next(error);
  }
});

app.get("/api/assets/:id/proof", async (req, res, next) => {
  try {
    const assets = await getOrderedAssets();
    const index = assets.findIndex((asset) => String(asset._id) === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: "Asset not found." });
    }

    res.json(
      computeInclusionProof(
        assets.map((asset) => asset.evidenceHash),
        index,
      ),
    );
  } catch (error) {
    next(error);
  }
});

app.post("/api/assets", async (req, res, next) => {
  try {
    const {
      title,
      category,
      state,
      district,
      sanctionedBudgetINR,
      status,
      latitude,
      longitude,
      gpsAccuracyMeters,
      photoEvidenceHash,
      sensorMetadata,
      satelliteMetadata,
    } = req.body;

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return res.status(400).json({
        error: "latitude and longitude must be valid numbers.",
      });
    }
    if (
      gpsAccuracyMeters !== undefined &&
      gpsAccuracyMeters !== null &&
      (!Number.isFinite(gpsAccuracyMeters) || gpsAccuracyMeters < 0)
    ) {
      return res.status(400).json({
        error: "gpsAccuracyMeters must be a non-negative number.",
      });
    }
    if (
      photoEvidenceHash !== undefined &&
      photoEvidenceHash !== null &&
      (typeof photoEvidenceHash !== "string" ||
        !/^[a-f0-9]{64}$/i.test(photoEvidenceHash))
    ) {
      return res.status(400).json({
        error: "photoEvidenceHash must be a 64-character SHA-256 hex digest.",
      });
    }

    const assetCategory = category || "Public infrastructure";
    const physicalTelemetry = await verifyPhysicalReality({
      title,
      category: assetCategory,
      latitude,
      longitude,
      sanctionedBudgetINR,
    });
    const asset = await createAssetWithProof({
      title,
      category: assetCategory,
      state,
      district,
      sanctionedBudgetINR,
      status:
        sanctionedBudgetINR > 5_000_000 &&
        physicalTelemetry.physicalMatchScore < 35
          ? "Anomaly Detected"
          : status,
      location: { type: "Point", coordinates: [longitude, latitude] },
      sensorMetadata,
      satelliteMetadata,
      gpsAccuracyMeters,
      photoEvidenceHash,
      ...physicalTelemetry,
    });

    res.status(201).json(asset);
  } catch (error) {
    next(error);
  }
});

app.post("/api/ingest/ogd", async (req, res, next) => {
  try {
    const records = Array.isArray(req.body) ? req.body : req.body?.records;
    const assets = await ingestOgdRecords(records);
    res.status(201).json({ ingested: assets.length, assets });
  } catch (error) {
    if (error instanceof OgdInputError) {
      return res.status(400).json({ error: error.message });
    }
    next(error);
  }
});

app.post("/api/assets/:id/audit-telemetry", async (req, res, next) => {
  try {
    const asset = await auditAssetWithProof(req.params.id);
    if (!asset) {
      return res.status(404).json({ error: "Asset not found." });
    }
    res.json(asset);
  } catch (error) {
    next(error);
  }
});

app.get("/api/verify-chain", async (req, res, next) => {
  try {
    res.json(await verifyChain());
  } catch (error) {
    next(error);
  }
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({ error: error.message });
  }
  console.error(error);
  return res.status(500).json({ error: "Internal server error." });
});

async function start() {
  const { MONGO_URI } = process.env;
  const port = process.env.PORT || 5000;
  if (!MONGO_URI || MONGO_URI === "YOUR_MONGODB_ATLAS_URI_HERE") {
    throw new Error("Set MONGO_URI in server/.env to your MongoDB Atlas URI.");
  }

  await mongoose.connect(MONGO_URI);
  app.listen(port, () => {
    console.log(`Project Pratyaksha API listening on port ${port}`);
  });
}

if (require.main === module) {
  start().catch((error) => {
    console.error("Failed to start API:", error.message);
    process.exitCode = 1;
  });
}

module.exports = app;
