const assert = require("node:assert/strict");
const test = require("node:test");
const {
  normalizeOgdRecord,
  OgdInputError,
} = require("./src/services/ogdService");

test("normalizes OGD project records with string numeric values and coordinates", () => {
  assert.deepEqual(
    normalizeOgdRecord(
      {
        project_title: "Rural road upgrade",
        state: "Maharashtra",
        district: "Pune",
        budget: "18500000",
        coordinates: { type: "Point", coordinates: ["73.85", "18.52"] },
      },
      0,
    ),
    {
      title: "Rural road upgrade",
      state: "Maharashtra",
      district: "Pune",
      sanctionedBudgetINR: 18_500_000,
      latitude: 18.52,
      longitude: 73.85,
      category: "Public infrastructure",
      status: "Sanctioned",
    },
  );
});

test("rejects OGD records without required fields or valid coordinates", () => {
  assert.throws(
    () =>
      normalizeOgdRecord(
        {
          title: "Incomplete project",
          state: "Maharashtra",
          district: "Pune",
          budget: 100,
          latitude: 92,
          longitude: 73,
        },
        2,
      ),
    OgdInputError,
  );
});
