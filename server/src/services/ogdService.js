const { createAssetWithProof } = require("./assetService");
const { verifyPhysicalReality } = require("./physicalVerifier");

class OgdInputError extends Error {}

function numericValue(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim()) return Number(value);
  return Number.NaN;
}

function normalizeOgdRecord(record, index) {
  const label = `records[${index}]`;
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    throw new OgdInputError(`${label} must be an object.`);
  }

  const title = record.projectTitle || record.project_title || record.title;
  const rawBudget =
    record.sanctionedBudgetINR ??
    record.budgetINR ??
    record.budget ??
    record.approvedBudgetINR;
  const coordinates = record.coordinates;
  const coordinatePair = Array.isArray(coordinates)
    ? coordinates
    : Array.isArray(coordinates?.coordinates)
      ? coordinates.coordinates
      : null;
  const latitude = numericValue(
    record.latitude ??
    record.lat ??
    (coordinatePair ? coordinatePair[1] : coordinates?.latitude ?? coordinates?.lat),
  );
  const longitude = numericValue(
    record.longitude ??
    record.lng ??
    record.lon ??
    (coordinatePair
      ? coordinatePair[0]
      : coordinates?.longitude ?? coordinates?.lng ?? coordinates?.lon),
  );
  const sanctionedBudgetINR = numericValue(rawBudget);

  if (
    typeof title !== "string" ||
    !title.trim() ||
    typeof record.state !== "string" ||
    !record.state.trim() ||
    typeof record.district !== "string" ||
    !record.district.trim()
  ) {
    throw new OgdInputError(`${label} requires a project title, state, and district.`);
  }
  if (!Number.isFinite(sanctionedBudgetINR) || sanctionedBudgetINR < 0) {
    throw new OgdInputError(`${label}.budget must be a non-negative number.`);
  }
  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new OgdInputError(`${label} requires valid latitude and longitude coordinates.`);
  }

  return {
    title: title.trim(),
    state: record.state.trim(),
    district: record.district.trim(),
    sanctionedBudgetINR,
    latitude,
    longitude,
    category: record.category || "Public infrastructure",
    status: record.status || "Sanctioned",
  };
}

async function ingestOgdRecords(records) {
  if (!Array.isArray(records) || records.length === 0) {
    throw new OgdInputError("Request body must contain a non-empty records array.");
  }

  const normalizedRecords = records.map(normalizeOgdRecord);
  const assets = [];
  for (const record of normalizedRecords) {
    const physicalTelemetry = await verifyPhysicalReality(record);
    const asset = await createAssetWithProof({
      title: record.title,
      category: record.category,
      state: record.state,
      district: record.district,
      sanctionedBudgetINR: record.sanctionedBudgetINR,
      status:
        record.sanctionedBudgetINR > 5_000_000 &&
        physicalTelemetry.physicalMatchScore < 35
          ? "Anomaly Detected"
          : record.status,
      location: {
        type: "Point",
        coordinates: [record.longitude, record.latitude],
      },
      sensorMetadata: { source: "data.gov.in" },
      satelliteMetadata: {},
      ...physicalTelemetry,
    });
    assets.push(asset);
  }
  return assets;
}

module.exports = { ingestOgdRecords, normalizeOgdRecord, OgdInputError };
