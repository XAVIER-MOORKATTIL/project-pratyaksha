const assert = require("node:assert/strict");
const test = require("node:test");
const {
  calculatePhysicalMatchScore,
  verifyPhysicalReality,
} = require("./src/services/physicalVerifier");
const { computeEvidenceHash } = require("./src/services/merkleService");

const originalFetch = global.fetch;

function jsonResponse(body) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

test("physical verifier counts distinct nearby features and records elevation", async () => {
  global.fetch = async (url, options = {}) => {
    if (String(url).includes("open-meteo.com")) {
      return jsonResponse({ elevation: [214.4] });
    }

    assert.equal(String(url), "https://overpass-api.de/api/interpreter");
    assert.equal(options.method, "POST");
    const query = new URLSearchParams(options.body).get("data");
    assert.match(query, /around:300,18\.52,73\.85/);
    return jsonResponse({
      elements: [
        { type: "way", id: 21 },
        { type: "way", id: 22 },
        { type: "way", id: 21 },
      ],
    });
  };

  try {
    const result = await verifyPhysicalReality({
      title: "Road upgrade",
      category: "Road",
      latitude: 18.52,
      longitude: 73.85,
      sanctionedBudgetINR: 18_500_000,
    });

    assert.deepEqual(result, {
      physicalMatchScore: 50,
      nearbyFeaturesCount: 2,
      elevationMeters: 214.4,
      verificationNotes: "Confirmed 2 mapped physical features within 300m at 214m elevation.",
    });
  } finally {
    global.fetch = originalFetch;
  }
});

test("empty mapped results flag high-budget claims and unavailable data stays provisional", async () => {
  global.fetch = async (url) =>
    String(url).includes("open-meteo.com")
      ? jsonResponse({ elevation: [214] })
      : jsonResponse({ elements: [] });

  try {
    const anomaly = await verifyPhysicalReality({
      title: "Bridge project",
      category: "Bridge",
      latitude: 18.52,
      longitude: 73.85,
      sanctionedBudgetINR: 185_000_000,
    });
    assert.equal(anomaly.physicalMatchScore, 0);
    assert.equal(anomaly.nearbyFeaturesCount, 0);
    assert.match(anomaly.verificationNotes, /ANOMALY: ₹18\.5 Cr claimed/);

    global.fetch = async (url) =>
      String(url).includes("open-meteo.com")
        ? jsonResponse({ elevation: [214] })
        : Promise.reject(new Error("Overpass unavailable"));
    const unavailable = await verifyPhysicalReality({
      title: "School project",
      category: "Education",
      latitude: 18.52,
      longitude: 73.85,
      sanctionedBudgetINR: 185_000_000,
    });
    assert.equal(unavailable.physicalMatchScore, 50);
    assert.equal(unavailable.nearbyFeaturesCount, null);
    assert.match(unavailable.verificationNotes, /score is provisional/);
  } finally {
    global.fetch = originalFetch;
  }
});

test("score is deterministic, bounded, and neutral for missing feature data", () => {
  assert.equal(calculatePhysicalMatchScore(0), 0);
  assert.equal(calculatePhysicalMatchScore(1), 35);
  assert.equal(calculatePhysicalMatchScore(10), 100);
  assert.equal(calculatePhysicalMatchScore(null), 50);
});

test("evidence hashes change when any physical telemetry field changes", () => {
  const asset = {
    title: "Road upgrade",
    category: "Road",
    state: "Maharashtra",
    district: "Pune",
    sanctionedBudgetINR: 18_500_000,
    status: "In Progress",
    location: { coordinates: [73.85, 18.52] },
    createdAt: new Date("2026-12-03T00:00:00.000Z"),
    sensorMetadata: {},
    satelliteMetadata: {},
    physicalMatchScore: 50,
    elevationMeters: 214,
    nearbyFeaturesCount: 2,
    verificationNotes: "Confirmed 2 features.",
  };
  const originalHash = computeEvidenceHash(asset);

  for (const [field, changedValue] of [
    ["physicalMatchScore", 51],
    ["elevationMeters", 215],
    ["nearbyFeaturesCount", 3],
    ["verificationNotes", "Changed note."],
    ["photoEvidenceHash", "ab".repeat(32)],
    ["gpsAccuracyMeters", 4.5],
  ]) {
    assert.notEqual(
      computeEvidenceHash({ ...asset, [field]: changedValue }),
      originalHash,
      `${field} must be included in the evidence hash`,
    );
  }
});
