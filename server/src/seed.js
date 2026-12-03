require("dotenv").config();

const mongoose = require("mongoose");
const Asset = require("./models/Asset");
const { createAssetWithProof } = require("./services/assetService");

const assets = [
  {
    title: "Pune-Nashik Highway Safety Improvements",
    state: "Maharashtra",
    district: "Pune",
    sanctionedBudgetINR: 185000000,
    status: "In Progress",
    latitude: 18.5204,
    longitude: 73.8567,
    sensorMetadata: { device: "road-surface-sensor", condition: "work active" },
    satelliteMetadata: { provider: "Sentinel-2", captureDate: "2026-10-12" },
  },
  {
    title: "NH-730 Rural Access Road",
    state: "Uttar Pradesh",
    district: "Gorakhpur",
    sanctionedBudgetINR: 74200000,
    status: "Verified",
    latitude: 26.7606,
    longitude: 83.3732,
    sensorMetadata: { device: "mobile-inspection-unit", condition: "pavement complete" },
    satelliteMetadata: { provider: "Sentinel-2", captureDate: "2026-09-28" },
  },
  {
    title: "Chennai Suburban Stormwater Drain Phase II",
    state: "Tamil Nadu",
    district: "Chennai",
    sanctionedBudgetINR: 326000000,
    status: "In Progress",
    latitude: 13.0827,
    longitude: 80.2707,
    sensorMetadata: { device: "level-monitor-CHN-04", condition: "installation underway" },
    satelliteMetadata: { provider: "Resourcesat-2", captureDate: "2026-10-04" },
  },
  {
    title: "Barpeta Flood-Resilient Rural Bridge",
    state: "Assam",
    district: "Barpeta",
    sanctionedBudgetINR: 96800000,
    status: "Anomaly Detected",
    latitude: 26.3225,
    longitude: 91.0063,
    sensorMetadata: {
      device: "field-verification-team",
      condition: "physical verification failed; site work not found",
      disbursed: true,
    },
    satelliteMetadata: { provider: "Sentinel-2", captureDate: "2026-10-17" },
  },
  {
    title: "Jodhpur Drinking Water Pipeline Extension",
    state: "Rajasthan",
    district: "Jodhpur",
    sanctionedBudgetINR: 143500000,
    status: "Sanctioned",
    latitude: 26.2389,
    longitude: 73.0243,
    sensorMetadata: { device: "water-network-survey", condition: "pre-construction baseline" },
    satelliteMetadata: { provider: "Cartosat-3", captureDate: "2026-09-19" },
  },
];

async function seed() {
  const { MONGO_URI } = process.env;
  if (!MONGO_URI || MONGO_URI === "YOUR_MONGODB_ATLAS_URI_HERE") {
    throw new Error("Set MONGO_URI in server/.env to your MongoDB Atlas URI.");
  }

  await mongoose.connect(MONGO_URI);
  const existingCount = await Asset.countDocuments();
  if (existingCount > 0) {
    throw new Error(
      `Refusing to seed a non-empty assets collection (${existingCount} records found).`
    );
  }

  for (const { latitude, longitude, ...asset } of assets) {
    await createAssetWithProof({
      ...asset,
      location: { type: "Point", coordinates: [longitude, latitude] },
    });
  }

  console.log(`Seeded ${assets.length} infrastructure assets.`);
}

seed()
  .catch((error) => {
    console.error("Seeding failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
