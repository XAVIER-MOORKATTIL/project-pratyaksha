const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const ELEVATION_URL = "https://api.open-meteo.com/v1/elevation";
const SEARCH_RADIUS_METERS = 300;
const REQUEST_TIMEOUT_MS = 5000;
const UNAVAILABLE_SCORE = 50;

function buildOverpassQuery(latitude, longitude) {
  const point = `${latitude},${longitude}`;
  return [
    "[out:json][timeout:4];",
    "(",
    `way["highway"](around:${SEARCH_RADIUS_METERS},${point});`,
    `way["bridge"](around:${SEARCH_RADIUS_METERS},${point});`,
    `nwr["amenity"~"hospital|clinic|school",i](around:${SEARCH_RADIUS_METERS},${point});`,
    `nwr["man_made"~"water_works|pipeline|reservoir",i](around:${SEARCH_RADIUS_METERS},${point});`,
    `nwr["waterway"](around:${SEARCH_RADIUS_METERS},${point});`,
    ");out center;",
  ].join("");
}

async function requestJson(url, options) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Telemetry service returned HTTP ${response.status}.`);
    }
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchNearbyFeatures(latitude, longitude) {
  const query = buildOverpassQuery(latitude, longitude);
  const body = await requestJson(OVERPASS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `data=${encodeURIComponent(query)}`,
  });
  if (!Array.isArray(body.elements)) {
    throw new Error("Overpass returned an invalid feature list.");
  }

  const distinctFeatures = new Set(
    body.elements
      .filter((element) => element && element.type && element.id !== undefined)
      .map((element) => `${element.type}/${element.id}`),
  );
  return distinctFeatures.size;
}

async function fetchElevation(latitude, longitude) {
  const url = new URL(ELEVATION_URL);
  url.searchParams.set("latitude", latitude);
  url.searchParams.set("longitude", longitude);
  const body = await requestJson(url.toString());
  const elevation = body.elevation?.[0];
  if (!Number.isFinite(elevation)) {
    throw new Error("Open-Meteo returned an invalid elevation.");
  }
  return elevation;
}

function calculatePhysicalMatchScore(nearbyFeaturesCount) {
  if (!Number.isInteger(nearbyFeaturesCount) || nearbyFeaturesCount < 0) {
    return UNAVAILABLE_SCORE;
  }
  if (nearbyFeaturesCount === 0) return 0;
  return Math.min(100, 35 + (nearbyFeaturesCount - 1) * 15);
}

function formatCrores(amount) {
  return (amount / 10_000_000).toFixed(1);
}

async function verifyPhysicalReality({
  title,
  category,
  latitude,
  longitude,
  sanctionedBudgetINR,
}) {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new TypeError("Valid latitude and longitude are required for physical verification.");
  }

  const [featuresResult, elevationResult] = await Promise.allSettled([
    fetchNearbyFeatures(latitude, longitude),
    fetchElevation(latitude, longitude),
  ]);
  const nearbyFeaturesCount =
    featuresResult.status === "fulfilled" ? featuresResult.value : null;
  const elevationMeters =
    elevationResult.status === "fulfilled" ? elevationResult.value : null;
  const physicalMatchScore = calculatePhysicalMatchScore(nearbyFeaturesCount);
  const notes = [];

  if (nearbyFeaturesCount === null) {
    notes.push("OpenStreetMap telemetry unavailable; physical match score is provisional.");
  } else if (nearbyFeaturesCount === 0) {
    if (sanctionedBudgetINR > 5_000_000) {
      notes.push(
        `ANOMALY: ₹${formatCrores(sanctionedBudgetINR)} Cr claimed with 0 mapped physical structures within ${SEARCH_RADIUS_METERS}m`,
      );
    } else {
      notes.push(`No mapped physical structures within ${SEARCH_RADIUS_METERS}m.`);
    }
  } else {
    const elevationText =
      elevationMeters === null ? "" : ` at ${Math.round(elevationMeters)}m elevation`;
    notes.push(
      `Confirmed ${nearbyFeaturesCount} mapped physical features within ${SEARCH_RADIUS_METERS}m${elevationText}.`,
    );
  }

  if (elevationMeters === null) {
    notes.push("Open-Meteo elevation telemetry unavailable.");
  }

  return {
    physicalMatchScore,
    nearbyFeaturesCount,
    elevationMeters,
    verificationNotes: notes.join(" "),
  };
}

module.exports = {
  calculatePhysicalMatchScore,
  verifyPhysicalReality,
};
