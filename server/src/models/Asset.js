const mongoose = require("mongoose");

const assetSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: { type: String, trim: true },
    state: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    sanctionedBudgetINR: { type: Number, required: true, min: 0 },
    physicalMatchScore: { type: Number, min: 0, max: 100 },
    elevationMeters: { type: Number, default: null },
    nearbyFeaturesCount: { type: Number, min: 0, default: null },
    verificationNotes: { type: String, default: "" },
    photoEvidenceHash: {
      type: String,
      default: null,
      match: /^[a-f0-9]{64}$/i,
    },
    gpsAccuracyMeters: { type: Number, min: 0, default: null },
    status: {
      type: String,
      enum: ["Sanctioned", "In Progress", "Verified", "Anomaly Detected"],
      default: "Sanctioned",
      required: true,
    },
    location: {
      type: {
        type: String,
        enum: ["Point"],
        required: true,
      },
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator: (coordinates) =>
            coordinates.length === 2 &&
            coordinates[0] >= -180 &&
            coordinates[0] <= 180 &&
            coordinates[1] >= -90 &&
            coordinates[1] <= 90,
          message: "Coordinates must be [longitude, latitude] within valid ranges.",
        },
      },
    },
    sensorMetadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    satelliteMetadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    evidenceHash: { type: String, required: true },
    previousHash: { type: String, default: null },
    createdAt: { type: Date, default: Date.now, required: true },
  },
  { versionKey: false }
);

assetSchema.index({ location: "2dsphere" });

module.exports = mongoose.model("Asset", assetSchema);
