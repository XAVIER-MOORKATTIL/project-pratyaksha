const NODE_VERIFICATION_SCRIPT = `const fs = require("node:fs");
const crypto = require("node:crypto");

const dossier = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const stableValue = (value) => {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.keys(value).sort().reduce((result, key) => {
      if (value[key] !== undefined) result[key] = stableValue(value[key]);
      return result;
    }, {});
  }
  return value;
};
const sha256 = (value) => crypto.createHash("sha256").update(value).digest();
const evidenceHash = sha256(JSON.stringify(stableValue(dossier.proofData))).toString("hex");
let merkleRoot = evidenceHash;
for (const sibling of dossier.merkleProof.siblings) {
  const left = Buffer.from(sibling.position === "left" ? sibling.hash : merkleRoot, "hex");
  const right = Buffer.from(sibling.position === "right" ? sibling.hash : merkleRoot, "hex");
  if (sibling.position !== "left" && sibling.position !== "right") {
    throw new Error("Invalid Merkle sibling position.");
  }
  merkleRoot = sha256(Buffer.concat([left, right])).toString("hex");
}
const witnessSignatureValid = crypto.verify(
  null,
  Buffer.from(JSON.stringify(dossier.witness.attestation), "utf8"),
  crypto.createPublicKey(dossier.witness.publicKeyPem),
  Buffer.from(dossier.witness.signature, "base64"),
);
const checks = {
  evidenceHash: evidenceHash === dossier.asset.evidenceHash &&
    evidenceHash === dossier.merkleProof.leafHash,
  merklePath: merkleRoot === dossier.merkleProof.merkleRoot,
  attestedRoot: merkleRoot === dossier.witness.attestation.merkleRoot,
  ed25519Signature: witnessSignatureValid,
  chainValid: dossier.witness.valid === true,
};
for (const [name, valid] of Object.entries(checks)) {
  console.log((valid ? "PASS " : "FAIL ") + name);
}
if (Object.values(checks).some((valid) => !valid)) process.exitCode = 1;
`;

const localeByLanguage = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };

function escapeHtml(value) {
  return String(value ?? "—").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function formatCurrency(value, language) {
  return new Intl.NumberFormat(localeByLanguage[language] || localeByLanguage.en, {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function renderValue(label, value) {
  return `<div class="field"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`;
}

function renderCode(label, value) {
  return `<section class="hash-block"><h3>${escapeHtml(label)}</h3><pre>${escapeHtml(value)}</pre></section>`;
}

export function createCivicAuditDossier(asset, proof, chain, checks, language, labels) {
  const [longitude, latitude] = asset.location.coordinates;
  const proofData = {
    title: asset.title,
    category: asset.category,
    state: asset.state,
    district: asset.district,
    sanctionedBudgetINR: asset.sanctionedBudgetINR,
    status: asset.status,
    coordinates: asset.location.coordinates,
    createdAt: new Date(asset.createdAt).toISOString(),
    sensorMetadata: asset.sensorMetadata || {},
    satelliteMetadata: asset.satelliteMetadata || {},
    physicalMatchScore: asset.physicalMatchScore,
    elevationMeters: asset.elevationMeters,
    nearbyFeaturesCount: asset.nearbyFeaturesCount,
    verificationNotes: asset.verificationNotes,
    photoEvidenceHash: asset.photoEvidenceHash,
    gpsAccuracyMeters: asset.gpsAccuracyMeters,
  };

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    language,
    asset: {
      id: String(asset._id),
      title: asset.title,
      category: asset.category || null,
      state: asset.state,
      district: asset.district,
      status: asset.status,
      sanctionedBudgetINR: asset.sanctionedBudgetINR,
      coordinates: { latitude, longitude },
      physicalMatchScore: asset.physicalMatchScore ?? null,
      elevationMeters: asset.elevationMeters ?? null,
      nearbyFeaturesCount: asset.nearbyFeaturesCount ?? null,
      verificationNotes: asset.verificationNotes || "",
      sensorMetadata: asset.sensorMetadata || {},
      satelliteMetadata: asset.satelliteMetadata || {},
      photoEvidenceHash: asset.photoEvidenceHash || null,
      gpsAccuracyMeters: asset.gpsAccuracyMeters ?? null,
      createdAt: proofData.createdAt,
      evidenceHash: asset.evidenceHash,
    },
    proofData,
    merkleProof: {
      leafHash: proof.leafHash,
      merkleRoot: proof.merkleRoot,
      siblings: proof.siblings,
    },
    witness: {
      valid: chain.valid === true,
      totalRecords: chain.totalRecords,
      timestamp: chain.timestamp,
      attestation: {
        merkleRoot: chain.merkleRoot,
        totalRecords: chain.totalRecords,
        timestamp: chain.timestamp,
      },
      signature: chain.witnessSignature,
      publicKeyPem: chain.publicKeyPem,
      tamperedIds: chain.tamperedIds || [],
    },
    integrityChecks: checks,
    verification: {
      instructions: [
        labels.verifyEvidenceStep,
        labels.verifyMerkleStep,
        labels.verifyWitnessStep,
        labels.runOfflineStep,
      ],
      nodeVerificationScript: NODE_VERIFICATION_SCRIPT,
      command: "node verify-civic-dossier.cjs civic-audit-dossier.json",
    },
  };
}

export function renderCivicAuditReport(dossier, labels) {
  const { asset, merkleProof, witness, integrityChecks } = dossier;
  const locale = localeByLanguage[dossier.language] || localeByLanguage.en;
  const resultFor = (valid) => valid === null
    ? labels.checkManual
    : valid ? labels.checkPassed : labels.checkFailed;
  const checklist = [
    [labels.evidenceHashCheck, resultFor(integrityChecks.evidenceHashMatches)],
    [labels.merklePathCheck, resultFor(integrityChecks.merklePathMatches)],
    [labels.attestedRootCheck, resultFor(integrityChecks.attestedRootMatches)],
    [
      labels.witnessSignatureCheck,
      resultFor(integrityChecks.witnessSignatureValid),
    ],
    [labels.chainStatusCheck, resultFor(integrityChecks.chainValid)],
  ];
  const hasWarnings = checklist.some(([, result]) => result !== labels.checkPassed);
  const coordinate = `${asset.coordinates.latitude}, ${asset.coordinates.longitude}`;
  const telemetry = [
    asset.verificationNotes,
    `${labels.nearbyFeatures}: ${asset.nearbyFeaturesCount ?? labels.notRecorded}`,
    `${labels.sensorMetadata}: ${JSON.stringify(asset.sensorMetadata, null, 2)}`,
    `${labels.satelliteMetadata}: ${JSON.stringify(asset.satelliteMetadata, null, 2)}`,
  ].filter(Boolean).join("\n\n");
  const path = merkleProof.siblings.length
    ? merkleProof.siblings.map((sibling, index) =>
      `${index + 1}. ${sibling.position}: ${sibling.hash}`,
    ).join("\n")
    : labels.noMerkleSiblings;
  const instructionList = dossier.verification.instructions
    .map((instruction) => `<li>${escapeHtml(instruction)}</li>`)
    .join("");

  return `<!doctype html>
<html lang="${escapeHtml(dossier.language)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(labels.dossierTitle)} — ${escapeHtml(asset.title)}</title>
  <style>
    :root { color-scheme: light; font-family: Arial, "Noto Sans Devanagari", sans-serif; color: #111; background: #e8ece8; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 28px; }
    .actions { display: flex; justify-content: center; gap: 12px; margin: 0 auto 18px; }
    .actions button, .actions a { border: 0; border-radius: 4px; padding: 11px 16px; background: #153f2a; color: #fff; font: 700 14px Arial, sans-serif; text-decoration: none; cursor: pointer; }
    .actions a { background: #202820; }
    main { max-width: 860px; margin: auto; padding: 38px 44px; background: #fff; border: 1px solid #c8d0c8; }
    header { border-bottom: 3px solid #173f2b; padding-bottom: 20px; margin-bottom: 24px; }
    .eyebrow { margin: 0 0 9px; color: #315940; font-size: 11px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
    h1 { margin: 0; font-size: 30px; line-height: 1.15; }
    .subtitle, .generated { margin: 8px 0 0; color: #3c463e; font-size: 13px; }
    h2 { margin: 25px 0 10px; padding-bottom: 7px; border-bottom: 1px solid #abb8ad; font-size: 16px; }
    h3 { margin: 0 0 7px; font-size: 12px; }
    dl { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 20px; margin: 0; }
    .field { min-width: 0; }
    dt { color: #39453c; font-size: 11px; font-weight: 700; }
    dd { margin: 4px 0 0; font-size: 13px; line-height: 1.45; overflow-wrap: anywhere; }
    .hash-block { margin: 12px 0; }
    pre { margin: 0; padding: 10px; border: 1px solid #ccd4cc; background: #f5f7f5; color: #111; font: 10px/1.5 Consolas, monospace; white-space: pre-wrap; overflow-wrap: anywhere; }
    .checks { width: 100%; border-collapse: collapse; }
    .checks td { padding: 8px 6px; border-bottom: 1px solid #d5dbd5; font-size: 12px; }
    .checks td:last-child { width: 130px; font-weight: 800; }
    .warning { padding: 12px; border: 2px solid #932c22; color: #6f1e17; background: #fff4f1; font-weight: 700; line-height: 1.5; }
    .verified { padding: 12px; border: 2px solid #17633c; color: #124a2d; background: #f0f8f2; font-weight: 700; }
    ol { padding-left: 22px; }
    li { margin: 7px 0; font-size: 12px; line-height: 1.5; }
    .footnote { margin-top: 20px; color: #333; font-size: 10px; line-height: 1.5; }
    @media print {
      @page { size: A4; margin: 14mm; }
      :root { background: #fff; }
      body { padding: 0; }
      .actions { display: none; }
      main { max-width: none; padding: 0; border: 0; }
      h2, .hash-block, .field, .checks tr { break-inside: avoid; }
      * { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    }
    @media (max-width: 620px) {
      body { padding: 12px; }
      main { padding: 23px 18px; }
      dl { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <nav class="actions" aria-label="${escapeHtml(labels.reportActions)}">
    <button id="print-certificate" type="button">${escapeHtml(labels.printReport)}</button>
    <a id="download-json" href="#" download>${escapeHtml(labels.downloadJson)}</a>
  </nav>
  <main>
    <header>
      <p class="eyebrow">${escapeHtml(labels.projectName)}</p>
      <h1>${escapeHtml(labels.dossierTitle)}</h1>
      <p class="subtitle">${escapeHtml(labels.dossierSubtitle)}</p>
      <p class="generated">${escapeHtml(labels.generatedAt)}: ${escapeHtml(new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(dossier.generatedAt)))}</p>
    </header>
    <div class="${hasWarnings ? "warning" : "verified"}">${escapeHtml(hasWarnings ? labels.dossierWarning : labels.dossierReady)}</div>
    <h2>${escapeHtml(labels.assetDetails)}</h2>
    <dl>
      ${renderValue(labels.officialAssetTitle, asset.title)}
      ${renderValue(labels.stateDistrict, `${asset.state}, ${asset.district}`)}
      ${renderValue(labels.sanctionedBudget, formatCurrency(asset.sanctionedBudgetINR, dossier.language))}
      ${renderValue(labels.gpsCoordinates, coordinate)}
      ${renderValue(labels.autonomousScore, asset.physicalMatchScore == null ? labels.notRecorded : `${asset.physicalMatchScore}%`)}
      ${renderValue(labels.elevation, asset.elevationMeters == null ? labels.notRecorded : `${asset.elevationMeters} m`)}
    </dl>
    <h2>${escapeHtml(labels.telemetryNotes)}</h2>
    ${renderCode(labels.telemetryNotes, telemetry || labels.notRecorded)}
    <h2>${escapeHtml(labels.cryptographicProof)}</h2>
    ${renderCode(labels.evidenceHash, asset.evidenceHash)}
    ${asset.photoEvidenceHash ? renderCode(labels.photoEvidenceHash, asset.photoEvidenceHash) : ""}
    ${renderCode(labels.liveMerkleRoot, merkleProof.merkleRoot)}
    ${renderCode(labels.merkleLeaf, merkleProof.leafHash)}
    ${renderCode(labels.merkleInclusionPath, path)}
    <h2>${escapeHtml(labels.witnessAttestation)}</h2>
    ${renderValue(labels.chainStatusCheck, witness.valid ? labels.chainValid : labels.chainInvalid)}
    ${renderValue(labels.totalRecords, witness.totalRecords)}
    ${renderValue(labels.attestationTimestamp, witness.timestamp)}
    ${renderCode(labels.witnessSignature, witness.signature)}
    ${renderCode(labels.witnessPublicKey, witness.publicKeyPem)}
    <h2>${escapeHtml(labels.localVerification)}</h2>
    <table class="checks"><tbody>${checklist.map(([name, result]) =>
      `<tr><td>${escapeHtml(name)}</td><td>${escapeHtml(result)}</td></tr>`,
    ).join("")}</tbody></table>
    <h2>${escapeHtml(labels.verificationInstructions)}</h2>
    <ol>${instructionList}</ol>
    ${renderCode(labels.verificationCommand, dossier.verification.command)}
    ${renderCode(labels.verificationScript, dossier.verification.nodeVerificationScript)}
    <p class="footnote">${escapeHtml(labels.snapshotNotice)}</p>
  </main>
</body>
</html>`;
}
