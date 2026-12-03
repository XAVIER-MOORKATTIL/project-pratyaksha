require("dotenv").config({ path: require("path").join(__dirname, ".env") });

const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Asset = require("./src/models/Asset");

const VERIFY_URL = "http://localhost:5000/api/verify-chain";

async function fetchChain() {
  const response = await fetch(VERIFY_URL);
  if (!response.ok) {
    throw new Error(`Chain verification request failed with HTTP ${response.status}.`);
  }

  const result = await response.json();
  if (typeof result.valid !== "boolean" || !Array.isArray(result.tamperedIds)) {
    throw new Error("Chain verification returned an unexpected response.");
  }
  return result;
}

function appendError(current, next) {
  if (!current) {
    return next;
  }
  return new AggregateError([current, next], "Tamper verification or cleanup failed.");
}

async function main() {
  let failure;
  let asset;
  let originalBudget;
  let tamperedBudget;
  let mutationAttempted = false;

  try {
    const before = await fetchChain();
    assert.equal(before.valid, true, "The chain must be valid before tampering.");
    console.log(`Initial chain: valid=${before.valid}, records=${before.totalRecords}`);

    const { MONGO_URI } = process.env;
    if (!MONGO_URI || MONGO_URI === "YOUR_MONGODB_ATLAS_URI_HERE") {
      throw new Error("Set MONGO_URI in server/.env to your MongoDB Atlas URI.");
    }

    await mongoose.connect(MONGO_URI);
    asset = await Asset.findOne({})
      .sort({ createdAt: 1, _id: 1 })
      .select({ sanctionedBudgetINR: 1 })
      .lean();
    if (!asset) {
      throw new Error("No asset is available to tamper with.");
    }

    originalBudget = asset.sanctionedBudgetINR;
    if (typeof originalBudget !== "number" || !Number.isFinite(originalBudget)) {
      throw new Error(`Asset ${asset._id} has an invalid sanctionedBudgetINR value.`);
    }
    tamperedBudget = originalBudget + 1;
    if (!Number.isFinite(tamperedBudget) || tamperedBudget === originalBudget) {
      throw new Error(`Could not create a distinct test value for asset ${asset._id}.`);
    }

    mutationAttempted = true;
    const mutation = await Asset.collection.updateOne(
      { _id: asset._id, sanctionedBudgetINR: originalBudget },
      { $set: { sanctionedBudgetINR: tamperedBudget } }
    );
    if (mutation.matchedCount !== 1) {
      throw new Error(`Asset ${asset._id} changed before the test could tamper with it.`);
    }

    console.log(
      `Tampered asset ID: ${asset._id}; sanctionedBudgetINR ${originalBudget} -> ${tamperedBudget}`
    );

    const afterTampering = await fetchChain();
    assert.equal(afterTampering.valid, false, "Tampering must invalidate the chain.");
    assert.deepEqual(
      afterTampering.tamperedIds,
      [String(asset._id)],
      "The verifier must identify exactly the tampered asset."
    );
    console.log(
      `After mutation: valid=${afterTampering.valid}, tamperedIds=${JSON.stringify(
        afterTampering.tamperedIds
      )}`
    );
  } catch (error) {
    failure = error;
  } finally {
    if (mutationAttempted && asset) {
      try {
        const current = await Asset.collection.findOne(
          { _id: asset._id },
          { projection: { sanctionedBudgetINR: 1 } }
        );
        if (!current) {
          throw new Error(`Asset ${asset._id} disappeared before restoration.`);
        }

        if (current.sanctionedBudgetINR === tamperedBudget) {
          const restoration = await Asset.collection.updateOne(
            { _id: asset._id, sanctionedBudgetINR: tamperedBudget },
            { $set: { sanctionedBudgetINR: originalBudget } }
          );
          if (restoration.matchedCount !== 1) {
            throw new Error(`Could not safely restore asset ${asset._id}.`);
          }
        } else if (current.sanctionedBudgetINR !== originalBudget) {
          throw new Error(
            `Asset ${asset._id} changed unexpectedly; refusing to overwrite its current value.`
          );
        }

        const restored = await Asset.collection.findOne(
          { _id: asset._id },
          { projection: { sanctionedBudgetINR: 1 } }
        );
        assert.equal(
          restored && restored.sanctionedBudgetINR,
          originalBudget,
          `Asset ${asset._id} was not restored to its original budget.`
        );
        console.log(`Restored sanctionedBudgetINR for asset ${asset._id}.`);
      } catch (error) {
        failure = appendError(failure, error);
      }

      try {
        const finalCheck = await fetchChain();
        assert.equal(finalCheck.valid, true, "The chain must be valid after restoration.");
        console.log(`Final chain: valid=${finalCheck.valid}, records=${finalCheck.totalRecords}`);
        if (!failure) {
          console.log("PASS: tampering was detected and the original budget was restored.");
        }
      } catch (error) {
        failure = appendError(failure, error);
      }
    }

    if (mongoose.connection.readyState !== 0) {
      try {
        await mongoose.disconnect();
      } catch (error) {
        failure = appendError(failure, error);
      }
    }
  }

  if (failure) {
    throw failure;
  }
}

main().catch((error) => {
  console.error("FAIL:", error.message);
  if (error.errors) {
    for (const nestedError of error.errors) {
      console.error(" -", nestedError.message);
    }
  }
  process.exitCode = 1;
});
