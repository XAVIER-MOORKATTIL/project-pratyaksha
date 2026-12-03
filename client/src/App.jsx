import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import {
  LayersControl,
  MapContainer,
  Marker,
  TileLayer,
  WMSTileLayer,
  useMap,
} from "react-leaflet";
import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock3,
  Download,
  FileCheck2,
  Gauge,
  Globe2,
  Hash,
  Landmark,
  LoaderCircle,
  MapPin,
  Navigation,
  Plus,
  Radio,
  RefreshCw,
  Satellite,
  ShieldAlert,
  ShieldCheck,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { createCivicAuditDossier, renderCivicAuditReport } from "./civicDossier.js";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";
const CACHE_KEY = "pratyaksha.verified-ledger.v1";
const INDIA_CENTER = [22.5, 79];

const translations = {
  en: {
    title: "Project Pratyaksha — Ground-Truth Ledger",
    subtitle: "Public infrastructure, independently verifiable.",
    brandTagline: "PUBLIC WORKS · PUBLIC PROOF",
    modalEyebrow: "PROJECT PRATYAKSHA",
    footerLabel: "PUBLIC LEDGER",
    mapLegend: "Map legend",
    switchToSatellite: "Switch to Satellite",
    switchToStreet: "Switch to Street",
    inspectSatellite: "Inspect in Satellite",
    languageLabel: "Language",
    genesis: "GENESIS",
    chainStatus: "LIVE CRYPTOGRAPHIC CHAIN",
    verified: "VERIFIED",
    tampered: "TAMPERED",
    syncing: "SYNCING",
    merkleRoot: "LIVE MERKLE ROOT",
    offlineFirst: "OFFLINE-FIRST",
    online: "Online · live ledger",
    offline: "Offline · showing cached ledger",
    slowNetwork: "2G · showing cached ledger",
    syncingLedger: "Connecting to ledger…",
    totalAssets: "TOTAL ASSETS",
    committedBudget: "SANCTIONED BUDGET",
    anomalies: "ANOMALIES FLAGGED",
    publicLedger: "Public asset ledger",
    ledgerHint: "Select an asset on the map or in the ledger to inspect its proof.",
    indiaMap: "INDIA · LIVE ASSET MAP",
    verifiedStatus: "Verified",
    inProgress: "In Progress",
    anomalyDetected: "Anomaly Detected",
    sanctioned: "Sanctioned",
    ledgerEntries: "LEDGER ENTRIES",
    mapLoading: "Loading verified assets…",
    noAssets: "No assets are available yet.",
    viewProof: "View proof",
    close: "Close",
    proofTitle: "Asset proof",
    physicalRealityScore: "Physical reality score",
    terrainElevation: "Terrain elevation",
    mappedInfrastructure: "Nearby mapped infrastructure",
    reauditTelemetry: "Re-Audit Live Telemetry",
    auditingTelemetry: "Auditing live telemetry…",
    auditTelemetryError: "Live telemetry audit failed.",
    auditTelemetrySuccess: "Live physical telemetry re-audited.",
    sanctionedBudget: "Sanctioned budget",
    coordinates: "GPS coordinates",
    evidenceHash: "EVIDENCE HASH",
    previousHash: "PREVIOUS HASH",
    createdAt: "RECORDED",
    verifyProof: "Verify proof",
    verifying: "Verifying…",
    proofValid: "Browser-Verified via Web Crypto SHA-256 & Merkle Path",
    proofInvalid: "Proof verification failed — hash mismatch or chain is invalid.",
    proofUnavailable: "Cryptographic verification is unavailable in this browser.",
    dossierDownload: "Download Civic Audit Dossier",
    dossierDownloading: "Preparing dossier…",
    dossierError: "Could not prepare the civic audit dossier.",
    dossierTimeout: "The live proof request timed out. Please try again.",
    dossierPopupBlocked: "Allow pop-ups to open the print-ready dossier.",
    dossierTitle: "Civic Audit Dossier",
    dossierSubtitle: "Offline Verification Certificate",
    dossierProjectName: "PROJECT PRATYAKSHA · PUBLIC LEDGER",
    generatedAt: "Generated",
    assetDetails: "Official asset record",
    officialAssetTitle: "Official asset title",
    stateDistrict: "State / District",
    gpsCoordinates: "GPS coordinates (latitude, longitude)",
    autonomousScore: "Autonomous physical reality score",
    elevation: "Elevation",
    telemetryNotes: "Physical telemetry notes",
    nearbyFeatures: "Nearby mapped infrastructure",
    sensorMetadata: "Sensor metadata",
    satelliteMetadata: "Satellite metadata",
    notRecorded: "Not recorded",
    cryptographicProof: "Cryptographic proof",
    liveMerkleRoot: "Live Merkle root",
    merkleLeaf: "Merkle leaf hash",
    merkleInclusionPath: "Merkle inclusion path (sibling position: hash)",
    noMerkleSiblings: "No sibling hashes; the root is the leaf.",
    witnessAttestation: "Ed25519 witness attestation",
    witnessSignature: "Ed25519 witness signature (Base64)",
    witnessPublicKey: "Witness public key (PEM)",
    totalRecords: "Records in signed tree",
    attestationTimestamp: "Witness timestamp",
    chainValid: "Chain reports valid",
    chainInvalid: "Chain reports invalid",
    reportActions: "Certificate actions",
    printReport: "Print / Save as PDF",
    downloadJson: "Download verification JSON",
    dossierWarning: "One or more checks need attention. Do not treat this snapshot as verified; run the offline verifier below.",
    dossierReady: "Live proof and witness data are consistent. Independently run the included verifier before relying on this certificate.",
    localVerification: "Checks performed in this browser",
    evidenceHashCheck: "Asset evidence hash",
    merklePathCheck: "Merkle inclusion path",
    attestedRootCheck: "Proof root matches signed root",
    witnessSignatureCheck: "Ed25519 signature",
    chainStatusCheck: "Server chain integrity",
    checkPassed: "PASS",
    checkFailed: "FAIL",
    checkManual: "VERIFY OFFLINE",
    verificationInstructions: "Independent offline verification",
    verifyEvidenceStep: "Recompute SHA-256 from proofData in the JSON, recursively sorting object keys before JSON serialization; compare it with evidenceHash and the Merkle leaf.",
    verifyMerkleStep: "Starting with the leaf digest bytes, concatenate each sibling digest as raw bytes on its stated left or right side, SHA-256 the pair, and compare the final digest with the live Merkle root.",
    verifyWitnessStep: "Verify the Ed25519 signature using the included PEM public key over the UTF-8 bytes of the exact JSON serialization of attestation (merkleRoot, totalRecords, timestamp, in that order).",
    runOfflineStep: "Save the JSON and the included script as verify-civic-dossier.cjs; with Node.js installed, run the command below. No API connection is needed.",
    verificationCommand: "Offline verification command",
    verificationScript: "Self-contained Node.js verification script",
    snapshotNotice: "This is a time-stamped snapshot. The included signature authenticates the Merkle root, record count, and timestamp; re-fetch the live proof and attestation to confirm current state.",
    citizenAttestation: "Submit citizen attestation",
    formIntro: "Add a public asset to the shared ground-truth ledger.",
    projectTitle: "Project / asset name",
    state: "State",
    district: "District",
    budget: "Sanctioned budget (₹)",
    status: "Current status",
    latitude: "Latitude",
    longitude: "Longitude",
    useGps: "Capture Live Hardware GPS",
    capturingGps: "Capturing GPS…",
    demoCoordinates: "Demo Coordinates",
    chooseDemoCoordinates: "Choose a demo location",
    gpsAccuracy: "GPS accuracy",
    fieldPhotoEvidence: "Field Photo Evidence (optional)",
    photoEvidenceHash: "Photo SHA-256",
    hashingPhoto: "Hashing photo locally…",
    photoHashError: "Could not compute the photo fingerprint in this browser.",
    submitting: "Submitting…",
    submit: "Submit attestation",
    cancel: "Cancel",
    required: "This field is required.",
    invalidBudget: "Enter a budget greater than zero.",
    invalidCoordinates: "Enter valid coordinates for India.",
    gpsError: "Unable to access GPS. Enter the coordinates manually.",
    submitSuccess: "Attestation recorded and added to the ledger.",
    submitError: "Could not submit attestation.",
    refresh: "Refresh ledger",
    loading: "Loading",
    footer: "An open ledger for public works. Every record carries a verifiable cryptographic proof.",
    hashCopied: "Hash copied",
    closeDialog: "Close dialog",
  },
  hi: {
    title: "प्रोजेक्ट प्रत्यक्ष — ज़मीनी-सत्य लेखा",
    subtitle: "सार्वजनिक बुनियादी ढाँचा, स्वतंत्र रूप से सत्यापन योग्य।",
    brandTagline: "सार्वजनिक कार्य · सार्वजनिक प्रमाण",
    modalEyebrow: "प्रोजेक्ट प्रत्यक्ष",
    footerLabel: "सार्वजनिक लेखा",
    mapLegend: "मानचित्र संकेत",
    switchToSatellite: "उपग्रह दृश्य पर जाएँ",
    switchToStreet: "सड़क मानचित्र पर जाएँ",
    inspectSatellite: "उपग्रह दृश्य में देखें",
    languageLabel: "भाषा",
    genesis: "आरंभ",
    chainStatus: "लाइव क्रिप्टोग्राफ़िक चेन",
    verified: "सत्यापित",
    tampered: "छेड़छाड़",
    syncing: "सिंक हो रहा है",
    merkleRoot: "लाइव मर्कल रूट",
    offlineFirst: "ऑफ़लाइन-प्रथम",
    online: "ऑनलाइन · लाइव लेखा",
    offline: "ऑफ़लाइन · कैश किया लेखा दिख रहा है",
    slowNetwork: "2G · कैश किया लेखा दिख रहा है",
    syncingLedger: "लेखे से कनेक्ट हो रहा है…",
    totalAssets: "कुल परिसंपत्तियाँ",
    committedBudget: "स्वीकृत बजट",
    anomalies: "चिह्नित विसंगतियाँ",
    publicLedger: "सार्वजनिक परिसंपत्ति लेखा",
    ledgerHint: "प्रमाण देखने के लिए मानचित्र या लेखे में कोई परिसंपत्ति चुनें।",
    indiaMap: "भारत · लाइव परिसंपत्ति मानचित्र",
    verifiedStatus: "सत्यापित",
    inProgress: "कार्य प्रगति पर",
    anomalyDetected: "विसंगति मिली",
    sanctioned: "स्वीकृत",
    ledgerEntries: "लेखा प्रविष्टियाँ",
    mapLoading: "सत्यापित परिसंपत्तियाँ लोड हो रही हैं…",
    noAssets: "अभी कोई परिसंपत्ति उपलब्ध नहीं है।",
    viewProof: "प्रमाण देखें",
    close: "बंद करें",
    proofTitle: "परिसंपत्ति प्रमाण",
    physicalRealityScore: "भौतिक वास्तविकता स्कोर",
    terrainElevation: "भू-भाग की ऊँचाई",
    mappedInfrastructure: "आस-पास का मानचित्रित बुनियादी ढाँचा",
    reauditTelemetry: "लाइव टेलीमेट्री का पुनः ऑडिट करें",
    auditingTelemetry: "लाइव टेलीमेट्री का ऑडिट हो रहा है…",
    auditTelemetryError: "लाइव टेलीमेट्री ऑडिट विफल रहा।",
    auditTelemetrySuccess: "लाइव भौतिक टेलीमेट्री का पुनः ऑडिट किया गया।",
    sanctionedBudget: "स्वीकृत बजट",
    coordinates: "जीपीएस निर्देशांक",
    evidenceHash: "प्रमाण हैश",
    previousHash: "पिछला हैश",
    createdAt: "दर्ज किया गया",
    verifyProof: "प्रमाण सत्यापित करें",
    verifying: "सत्यापन हो रहा है…",
    proofValid: "प्रमाण सत्यापित — हैश मेल खाता है।",
    proofInvalid: "प्रमाण सत्यापन विफल — हैश मेल नहीं खाता या चेन अमान्य है।",
    proofUnavailable: "इस ब्राउज़र में क्रिप्टोग्राफ़िक सत्यापन उपलब्ध नहीं है।",
    dossierDownload: "नागरिक ऑडिट डॉज़ियर डाउनलोड करें",
    dossierDownloading: "डॉज़ियर तैयार हो रहा है…",
    dossierError: "नागरिक ऑडिट डॉज़ियर तैयार नहीं हो सका।",
    dossierTimeout: "लाइव प्रमाण अनुरोध का समय समाप्त हो गया। कृपया फिर से प्रयास करें।",
    dossierPopupBlocked: "प्रिंट-तैयार डॉज़ियर खोलने के लिए पॉप-अप की अनुमति दें।",
    dossierTitle: "नागरिक ऑडिट डॉज़ियर",
    dossierSubtitle: "ऑफ़लाइन सत्यापन प्रमाणपत्र",
    dossierProjectName: "प्रोजेक्ट प्रत्यक्ष · सार्वजनिक लेखा",
    generatedAt: "तैयार किया गया",
    assetDetails: "आधिकारिक परिसंपत्ति रिकॉर्ड",
    officialAssetTitle: "आधिकारिक परिसंपत्ति शीर्षक",
    stateDistrict: "राज्य / ज़िला",
    gpsCoordinates: "GPS निर्देशांक (अक्षांश, देशांतर)",
    autonomousScore: "स्वायत्त भौतिक वास्तविकता स्कोर",
    elevation: "ऊँचाई",
    telemetryNotes: "भौतिक टेलीमेट्री टिप्पणियाँ",
    nearbyFeatures: "आस-पास का मानचित्रित बुनियादी ढाँचा",
    sensorMetadata: "सेंसर मेटाडेटा",
    satelliteMetadata: "उपग्रह मेटाडेटा",
    notRecorded: "दर्ज नहीं",
    cryptographicProof: "क्रिप्टोग्राफ़िक प्रमाण",
    liveMerkleRoot: "लाइव मर्कल रूट",
    merkleLeaf: "मर्कल लीफ़ हैश",
    merkleInclusionPath: "मर्कल समावेशन पथ (सिबलिंग की स्थिति: हैश)",
    noMerkleSiblings: "कोई सिबलिंग हैश नहीं; रूट ही लीफ़ है।",
    witnessAttestation: "Ed25519 विटनेस अटेस्टेशन",
    witnessSignature: "Ed25519 विटनेस हस्ताक्षर (Base64)",
    witnessPublicKey: "विटनेस सार्वजनिक कुंजी (PEM)",
    totalRecords: "हस्ताक्षरित ट्री में रिकॉर्ड",
    attestationTimestamp: "विटनेस टाइमस्टैम्प",
    chainValid: "चेन वैध बताई गई",
    chainInvalid: "चेन अवैध बताई गई",
    reportActions: "प्रमाणपत्र क्रियाएँ",
    printReport: "प्रिंट करें / PDF के रूप में सहेजें",
    downloadJson: "सत्यापन JSON डाउनलोड करें",
    dossierWarning: "एक या अधिक जाँचों पर ध्यान देना आवश्यक है। इस स्नैपशॉट को सत्यापित न मानें; नीचे दिया ऑफ़लाइन सत्यापन चलाएँ।",
    dossierReady: "लाइव प्रमाण और विटनेस डेटा में मेल है। इस प्रमाणपत्र पर भरोसा करने से पहले शामिल सत्यापन स्वतंत्र रूप से चलाएँ।",
    localVerification: "इस ब्राउज़र में की गई जाँचें",
    evidenceHashCheck: "परिसंपत्ति प्रमाण हैश",
    merklePathCheck: "मर्कल समावेशन पथ",
    attestedRootCheck: "प्रमाण रूट हस्ताक्षरित रूट से मेल खाता है",
    witnessSignatureCheck: "Ed25519 हस्ताक्षर",
    chainStatusCheck: "सर्वर चेन अखंडता",
    checkPassed: "सफल",
    checkFailed: "विफल",
    checkManual: "ऑफ़लाइन जाँचें",
    verificationInstructions: "स्वतंत्र ऑफ़लाइन सत्यापन",
    verifyEvidenceStep: "JSON में proofData से SHA-256 फिर से निकालें। JSON क्रमबद्ध करने से पहले ऑब्जेक्ट कुंजियों को हर स्तर पर क्रम में रखें; इसे evidenceHash और Merkle leaf से मिलाएँ।",
    verifyMerkleStep: "लीफ़ डाइजेस्ट बाइट्स से शुरू करें; हर सिबलिंग डाइजेस्ट को बताई गई बाईं या दाईं ओर कच्चे बाइट्स के रूप में जोड़ें, जोड़ी का SHA-256 निकालें और अंतिम डाइजेस्ट को लाइव मर्कल रूट से मिलाएँ।",
    verifyWitnessStep: "दिए गए PEM सार्वजनिक कुंजी से, attestation के ठीक JSON क्रमांकन (merkleRoot, totalRecords, timestamp, इसी क्रम में) के UTF-8 बाइट्स पर Ed25519 हस्ताक्षर सत्यापित करें।",
    runOfflineStep: "JSON और शामिल स्क्रिप्ट को verify-civic-dossier.cjs नाम से सहेजें; Node.js इंस्टॉल होने पर नीचे दिया कमांड चलाएँ। API कनेक्शन की आवश्यकता नहीं है।",
    verificationCommand: "ऑफ़लाइन सत्यापन कमांड",
    verificationScript: "स्व-निहित Node.js सत्यापन स्क्रिप्ट",
    snapshotNotice: "यह समय-मुद्रित स्नैपशॉट है। शामिल हस्ताक्षर मर्कल रूट, रिकॉर्ड संख्या और टाइमस्टैम्प को प्रमाणित करता है; वर्तमान स्थिति की पुष्टि के लिए लाइव प्रमाण और अटेस्टेशन फिर से प्राप्त करें।",
    citizenAttestation: "नागरिक सत्यापन जमा करें",
    formIntro: "साझा ज़मीनी-सत्य लेखे में सार्वजनिक परिसंपत्ति जोड़ें।",
    projectTitle: "परियोजना / परिसंपत्ति का नाम",
    state: "राज्य",
    district: "ज़िला",
    budget: "स्वीकृत बजट (₹)",
    status: "वर्तमान स्थिति",
    latitude: "अक्षांश",
    longitude: "देशांतर",
    useGps: "लाइव हार्डवेयर GPS कैप्चर करें",
    capturingGps: "GPS कैप्चर हो रहा है…",
    demoCoordinates: "डेमो निर्देशांक",
    chooseDemoCoordinates: "डेमो स्थान चुनें",
    gpsAccuracy: "GPS सटीकता",
    fieldPhotoEvidence: "फ़ील्ड फ़ोटो प्रमाण (वैकल्पिक)",
    photoEvidenceHash: "फ़ोटो SHA-256",
    hashingPhoto: "फ़ोटो स्थानीय रूप से हैश हो रही है…",
    photoHashError: "इस ब्राउज़र में फ़ोटो फ़िंगरप्रिंट नहीं बन सका।",
    submitting: "जमा हो रहा है…",
    submit: "सत्यापन जमा करें",
    cancel: "रद्द करें",
    required: "यह फ़ील्ड आवश्यक है।",
    invalidBudget: "शून्य से अधिक बजट दर्ज करें।",
    invalidCoordinates: "भारत के लिए मान्य निर्देशांक दर्ज करें।",
    gpsError: "GPS उपलब्ध नहीं है। निर्देशांक स्वयं दर्ज करें।",
    submitSuccess: "सत्यापन दर्ज करके लेखे में जोड़ दिया गया।",
    submitError: "सत्यापन जमा नहीं हो सका।",
    refresh: "लेखा रीफ़्रेश करें",
    loading: "लोड हो रहा है",
    footer: "सार्वजनिक कार्यों के लिए खुला लेखा। हर रिकॉर्ड में सत्यापन योग्य क्रिप्टोग्राफ़िक प्रमाण है।",
    hashCopied: "हैश कॉपी किया गया",
    closeDialog: "संवाद बंद करें",
  },
  mr: {
    title: "प्रकल्प प्रत्यक्ष — जमिनीवरील सत्य नोंदवही",
    subtitle: "सार्वजनिक पायाभूत सुविधा, स्वतंत्रपणे पडताळता येण्याजोगी.",
    brandTagline: "सार्वजनिक कामे · सार्वजनिक पुरावा",
    modalEyebrow: "प्रकल्प प्रत्यक्ष",
    footerLabel: "सार्वजनिक नोंदवही",
    mapLegend: "नकाशा संकेत",
    switchToSatellite: "उपग्रह दृश्यावर जा",
    switchToStreet: "रस्त्याच्या नकाशावर जा",
    inspectSatellite: "उपग्रह दृश्यात पाहा",
    languageLabel: "भाषा",
    genesis: "आरंभ",
    chainStatus: "थेट क्रिप्टोग्राफिक साखळी",
    verified: "पडताळले",
    tampered: "छेडछाड",
    syncing: "समक्रमित होत आहे",
    merkleRoot: "थेट मर्कल रूट",
    offlineFirst: "ऑफलाइन-प्रथम",
    online: "ऑनलाइन · थेट नोंदवही",
    offline: "ऑफलाइन · कॅश केलेली नोंदवही",
    slowNetwork: "2G · कॅश केलेली नोंदवही",
    syncingLedger: "नोंदवहीशी जोडत आहे…",
    totalAssets: "एकूण मालमत्ता",
    committedBudget: "मंजूर अर्थसंकल्प",
    anomalies: "नोंदवलेल्या विसंगती",
    publicLedger: "सार्वजनिक मालमत्ता नोंदवही",
    ledgerHint: "पुरावा पाहण्यासाठी नकाशावर किंवा नोंदवहीत मालमत्ता निवडा.",
    indiaMap: "भारत · थेट मालमत्ता नकाशा",
    verifiedStatus: "पडताळले",
    inProgress: "काम सुरू",
    anomalyDetected: "विसंगती आढळली",
    sanctioned: "मंजूर",
    ledgerEntries: "नोंदवहीतील नोंदी",
    mapLoading: "पडताळलेल्या मालमत्ता लोड होत आहेत…",
    noAssets: "अद्याप कोणतीही मालमत्ता उपलब्ध नाही.",
    viewProof: "पुरावा पहा",
    close: "बंद करा",
    proofTitle: "मालमत्तेचा पुरावा",
    physicalRealityScore: "भौतिक वास्तव स्कोअर",
    terrainElevation: "भूप्रदेशाची उंची",
    mappedInfrastructure: "जवळील नकाशावरील पायाभूत सुविधा",
    reauditTelemetry: "थेट टेलीमेट्रीचे पुन्हा ऑडिट करा",
    auditingTelemetry: "थेट टेलीमेट्रीचे ऑडिट होत आहे…",
    auditTelemetryError: "थेट टेलीमेट्री ऑडिट अयशस्वी झाले.",
    auditTelemetrySuccess: "थेट भौतिक टेलीमेट्रीचे पुन्हा ऑडिट केले.",
    sanctionedBudget: "मंजूर अर्थसंकल्प",
    coordinates: "GPS निर्देशांक",
    evidenceHash: "पुरावा हॅश",
    previousHash: "मागील हॅश",
    createdAt: "नोंदवले",
    verifyProof: "पुरावा पडताळा",
    verifying: "पडताळत आहे…",
    proofValid: "पुरावा पडताळला — हॅश जुळतो.",
    proofInvalid: "पुरावा पडताळणी अयशस्वी — हॅश जुळत नाही किंवा साखळी अवैध आहे.",
    proofUnavailable: "या ब्राउझरमध्ये क्रिप्टोग्राफिक पडताळणी उपलब्ध नाही.",
    dossierDownload: "नागरी लेखापरीक्षण डोसिअर डाउनलोड करा",
    dossierDownloading: "डोसिअर तयार होत आहे…",
    dossierError: "नागरी लेखापरीक्षण डोसिअर तयार करता आले नाही.",
    dossierTimeout: "थेट पुराव्याची विनंती कालबाह्य झाली. कृपया पुन्हा प्रयत्न करा.",
    dossierPopupBlocked: "प्रिंटसाठी तयार डोसिअर उघडण्यासाठी पॉप-अपना परवानगी द्या.",
    dossierTitle: "नागरी लेखापरीक्षण डोसिअर",
    dossierSubtitle: "ऑफलाइन पडताळणी प्रमाणपत्र",
    dossierProjectName: "प्रकल्प प्रत्यक्ष · सार्वजनिक नोंदवही",
    generatedAt: "तयार केले",
    assetDetails: "अधिकृत मालमत्ता नोंद",
    officialAssetTitle: "अधिकृत मालमत्तेचे शीर्षक",
    stateDistrict: "राज्य / जिल्हा",
    gpsCoordinates: "GPS निर्देशांक (अक्षांश, रेखांश)",
    autonomousScore: "स्वायत्त भौतिक वास्तव स्कोअर",
    elevation: "उंची",
    telemetryNotes: "भौतिक टेलीमेट्री नोंदी",
    nearbyFeatures: "जवळील नकाशावरील पायाभूत सुविधा",
    sensorMetadata: "सेन्सर मेटाडेटा",
    satelliteMetadata: "उपग्रह मेटाडेटा",
    notRecorded: "नोंदवलेले नाही",
    cryptographicProof: "क्रिप्टोग्राफिक पुरावा",
    liveMerkleRoot: "थेट मर्कल रूट",
    merkleLeaf: "मर्कल लीफ हॅश",
    merkleInclusionPath: "मर्कल समावेशन मार्ग (सिबलिंगची बाजू: हॅश)",
    noMerkleSiblings: "सिबलिंग हॅश नाहीत; रूट हाच लीफ आहे.",
    witnessAttestation: "Ed25519 विटनेस अटेस्टेशन",
    witnessSignature: "Ed25519 विटनेस स्वाक्षरी (Base64)",
    witnessPublicKey: "विटनेस सार्वजनिक की (PEM)",
    totalRecords: "स्वाक्षरी केलेल्या ट्रीतील नोंदी",
    attestationTimestamp: "विटनेस टाइमस्टॅम्प",
    chainValid: "साखळी वैध असल्याचे सर्व्हरचे म्हणणे",
    chainInvalid: "साखळी अवैध असल्याचे सर्व्हरचे म्हणणे",
    reportActions: "प्रमाणपत्र कृती",
    printReport: "प्रिंट / PDF म्हणून जतन करा",
    downloadJson: "पडताळणी JSON डाउनलोड करा",
    dossierWarning: "एक किंवा अधिक तपासण्यांकडे लक्ष देणे आवश्यक आहे. हा स्नॅपशॉट पडताळलेला मानू नका; खालील ऑफलाइन पडताळणी चालवा.",
    dossierReady: "थेट पुरावा आणि विटनेस डेटामध्ये सुसंगती आहे. या प्रमाणपत्रावर अवलंबून राहण्यापूर्वी समाविष्ट पडताळणी स्वतंत्रपणे चालवा.",
    localVerification: "या ब्राउझरमध्ये केलेल्या तपासण्या",
    evidenceHashCheck: "मालमत्ता पुरावा हॅश",
    merklePathCheck: "मर्कल समावेशन मार्ग",
    attestedRootCheck: "पुरावा रूट स्वाक्षरी केलेल्या रूटशी जुळतो",
    witnessSignatureCheck: "Ed25519 स्वाक्षरी",
    chainStatusCheck: "सर्व्हर साखळी अखंडता",
    checkPassed: "उत्तीर्ण",
    checkFailed: "अयशस्वी",
    checkManual: "ऑफलाइन तपासा",
    verificationInstructions: "स्वतंत्र ऑफलाइन पडताळणी",
    verifyEvidenceStep: "JSON मधील proofData वरून SHA-256 पुन्हा काढा. JSON क्रमबद्ध करण्यापूर्वी प्रत्येक स्तरावरील ऑब्जेक्ट की क्रमाने लावा; तो evidenceHash आणि Merkle लीफशी तुलना करा.",
    verifyMerkleStep: "लीफ डाइजेस्ट बाइट्सपासून सुरुवात करा; प्रत्येक सिबलिंग डाइजेस्ट नमूद केलेल्या डाव्या किंवा उजव्या बाजूला कच्चे बाइट्स म्हणून जोडा, जोडीचा SHA-256 काढा आणि अंतिम डाइजेस्ट थेट मर्कल रूटशी तुलना करा.",
    verifyWitnessStep: "दिलेल्या PEM सार्वजनिक कीने attestation च्या अचूक JSON क्रमांकनाच्या UTF-8 बाइट्सवरील Ed25519 स्वाक्षरी तपासा (merkleRoot, totalRecords, timestamp, याच क्रमाने).",
    runOfflineStep: "JSON आणि समाविष्ट स्क्रिप्ट verify-civic-dossier.cjs नावाने जतन करा; Node.js स्थापित असल्यास खालील कमांड चालवा. API जोडणीची गरज नाही.",
    verificationCommand: "ऑफलाइन पडताळणी कमांड",
    verificationScript: "स्वयंपूर्ण Node.js पडताळणी स्क्रिप्ट",
    snapshotNotice: "हा टाइमस्टॅम्प केलेला स्नॅपशॉट आहे. समाविष्ट स्वाक्षरी मर्कल रूट, नोंदींची संख्या आणि टाइमस्टॅम्प प्रमाणित करते; सध्याच्या स्थितीसाठी थेट पुरावा आणि अटेस्टेशन पुन्हा मिळवा.",
    citizenAttestation: "नागरिक पडताळणी सादर करा",
    formIntro: "सामायिक जमिनीवरील सत्य नोंदवहीत सार्वजनिक मालमत्ता जोडा.",
    projectTitle: "प्रकल्प / मालमत्तेचे नाव",
    state: "राज्य",
    district: "जिल्हा",
    budget: "मंजूर अर्थसंकल्प (₹)",
    status: "सध्याची स्थिती",
    latitude: "अक्षांश",
    longitude: "रेखांश",
    useGps: "लाइव्ह हार्डवेअर GPS कॅप्चर करा",
    capturingGps: "GPS कॅप्चर होत आहे…",
    demoCoordinates: "डेमो निर्देशांक",
    chooseDemoCoordinates: "डेमो ठिकाण निवडा",
    gpsAccuracy: "GPS अचूकता",
    fieldPhotoEvidence: "फील्ड फोटो पुरावा (ऐच्छिक)",
    photoEvidenceHash: "फोटो SHA-256",
    hashingPhoto: "फोटो स्थानिकरीत्या हॅश होत आहे…",
    photoHashError: "या ब्राउझरमध्ये फोटो फिंगरप्रिंट तयार करता आला नाही.",
    submitting: "सादर करत आहे…",
    submit: "पडताळणी सादर करा",
    cancel: "रद्द करा",
    required: "हे क्षेत्र आवश्यक आहे.",
    invalidBudget: "शून्यापेक्षा अधिक अर्थसंकल्प भरा.",
    invalidCoordinates: "भारतासाठी योग्य निर्देशांक भरा.",
    gpsError: "GPS उपलब्ध नाही. निर्देशांक स्वतः भरा.",
    submitSuccess: "पडताळणी नोंदवून नोंदवहीत जोडली.",
    submitError: "पडताळणी सादर करता आली नाही.",
    refresh: "नोंदवही ताजी करा",
    loading: "लोड होत आहे",
    footer: "सार्वजनिक कामांसाठी खुली नोंदवही. प्रत्येक नोंदीसोबत पडताळता येणारा क्रिप्टोग्राफिक पुरावा आहे.",
    hashCopied: "हॅश कॉपी केला",
    closeDialog: "संवाद बंद करा",
  },
};

const statusInfo = {
  Verified: { key: "verifiedStatus", color: "#138a59" },
  "In Progress": { key: "inProgress", color: "#d98a12" },
  "Anomaly Detected": { key: "anomalyDetected", color: "#d8473f" },
  Sanctioned: { key: "sanctioned", color: "#3478bc" },
};

function readCachedLedger() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw);
    if (
      cached?.chain?.valid === true &&
      Array.isArray(cached.assets) &&
      cached.chain.merkleRoot === cached.assetsMerkleRoot
    ) {
      return cached;
    }
  } catch (error) {
    console.warn("Unable to read the cached verified ledger.", error);
  }
  return null;
}

function getConnectionType() {
  return navigator.connection?.effectiveType || "";
}

function isSlowConnection() {
  return ["slow-2g", "2g"].includes(getConnectionType());
}

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.keys(value)
      .sort()
      .reduce((sorted, key) => {
        if (value[key] !== undefined) sorted[key] = stableValue(value[key]);
        return sorted;
      }, {});
  }
  return value;
}

async function hashAssetEvidence(asset) {
  if (!window.crypto?.subtle || !globalThis.TextEncoder) {
    throw new Error("crypto-unavailable");
  }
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
  const canonical = JSON.stringify(stableValue(proofData));
  const digest = await window.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(canonical),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function bytesFromHex(hash) {
  if (typeof hash !== "string" || !/^[0-9a-f]{64}$/i.test(hash)) {
    throw new Error("invalid-merkle-proof");
  }
  return Uint8Array.from(hash.match(/.{2}/g), (byte) => Number.parseInt(byte, 16));
}

async function hashMerklePair(leftHash, rightHash) {
  const left = bytesFromHex(leftHash);
  const right = bytesFromHex(rightHash);
  const pair = new Uint8Array(left.length + right.length);
  pair.set(left);
  pair.set(right, left.length);
  const digest = await window.crypto.subtle.digest("SHA-256", pair);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

async function verifyMerklePath(leafHash, siblings, merkleRoot) {
  if (!Array.isArray(siblings) || typeof merkleRoot !== "string") {
    return false;
  }

  let currentHash = leafHash;
  for (const sibling of siblings) {
    if (sibling?.position === "left") {
      currentHash = await hashMerklePair(sibling.hash, currentHash);
    } else if (sibling?.position === "right") {
      currentHash = await hashMerklePair(currentHash, sibling.hash);
    } else {
      return false;
    }
  }
  return currentHash === merkleRoot;
}

async function verifyWitnessSignature(chain) {
  if (!window.crypto?.subtle || !globalThis.TextEncoder || !globalThis.atob) {
    return null;
  }
  const pemBody = chain.publicKeyPem
    .replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s/g, "");
  const publicKeyBytes = Uint8Array.from(atob(pemBody), (character) =>
    character.charCodeAt(0),
  );
  const signatureBytes = Uint8Array.from(atob(chain.witnessSignature), (character) =>
    character.charCodeAt(0),
  );
  try {
    const publicKey = await window.crypto.subtle.importKey(
      "spki",
      publicKeyBytes,
      { name: "Ed25519" },
      false,
      ["verify"],
    );
    const attestation = {
      merkleRoot: chain.merkleRoot,
      totalRecords: chain.totalRecords,
      timestamp: chain.timestamp,
    };
    return await window.crypto.subtle.verify(
      { name: "Ed25519" },
      publicKey,
      signatureBytes,
      new TextEncoder().encode(JSON.stringify(attestation)),
    );
  } catch (error) {
    if (error.name === "NotSupportedError") return null;
    throw error;
  }
}

function formatCurrency(value, language) {
  const locale = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" }[language];
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function formatBudget(value, language, t) {
  const locale = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" }[language];
  if (value >= 10_000_000) {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(
      value / 10_000_000,
    )} ${language === "en" ? "crore" : language === "hi" ? "करोड़" : "कोटी"}`;
  }
  if (value >= 100_000) {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(
      value / 100_000,
    )} ${language === "en" ? "lakh" : language === "hi" ? "लाख" : "लाख"}`;
  }
  return formatCurrency(value, language);
}

function formatDate(value, language) {
  if (!value) return "—";
  const locale = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" }[language];
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function markerFor(status) {
  const color = statusInfo[status]?.color || "#3478bc";
  return L.divIcon({
    className: "asset-marker-shell",
    html: `<span class="asset-marker" style="--marker-color:${color}"></span>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

function MapResizer({ assets }) {
  const map = useMap();
  useEffect(() => {
    const timer = window.setTimeout(() => map.invalidateSize(), 100);
    return () => window.clearTimeout(timer);
  }, [assets.length, map]);
  return null;
}

function MapViewController({ layerRefs, focusTarget, onBasemapChange }) {
  const map = useMap();

  useEffect(() => {
    const handleBaselayerChange = (event) => {
      const activeLayer = Object.entries(layerRefs).find(
        ([, layerRef]) => layerRef.current === event.layer,
      )?.[0];
      if (activeLayer) onBasemapChange(activeLayer);
    };

    map.on("baselayerchange", handleBaselayerChange);
    return () => map.off("baselayerchange", handleBaselayerChange);
  }, [layerRefs, map, onBasemapChange]);

  useEffect(() => {
    if (focusTarget) {
      map.flyTo(focusTarget, 16, { animate: true, duration: 1.2 });
    }
  }, [focusTarget, map]);

  return null;
}

function StatusBadge({ status, t }) {
  const info = statusInfo[status] || statusInfo.Sanctioned;
  return (
    <span className={`status-pill status-${status.toLowerCase().replaceAll(" ", "-")}`}>
      <span className="status-dot" />
      {t(info.key)}
    </span>
  );
}

function ProofDrawer({
  asset,
  chain,
  language,
  t,
  onClose,
  onInspectSatellite,
  onAuditTelemetry,
}) {
  const [verification, setVerification] = useState("idle");
  const [copied, setCopied] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [auditError, setAuditError] = useState("");
  const [buildingDossier, setBuildingDossier] = useState(false);
  const [dossierError, setDossierError] = useState("");

  useEffect(() => {
    setVerification("idle");
    setAuditing(false);
    setAuditError("");
    setBuildingDossier(false);
    setDossierError("");
  }, [asset?._id]);

  if (!asset) return null;

  const [longitude, latitude] = asset.location?.coordinates || [];
  const physicalScore = Number.isFinite(asset.physicalMatchScore)
    ? asset.physicalMatchScore
    : null;
  const auditTelemetry = async () => {
    setAuditing(true);
    setAuditError("");
    try {
      await onAuditTelemetry(asset._id);
    } catch (error) {
      setAuditError(error.message || t("auditTelemetryError"));
    } finally {
      setAuditing(false);
    }
  };
  const verifyProof = async () => {
    setVerification("checking");
    try {
      const actualHash = await hashAssetEvidence(asset);
      const response = await fetch(
        `${API_BASE}/api/assets/${encodeURIComponent(asset._id)}/proof`,
        { cache: "no-store" },
      );
      if (!response.ok) {
        throw new Error(`Proof request failed with HTTP ${response.status}.`);
      }
      const proof = await response.json();
      const pathIsValid =
        proof.leafHash === actualHash &&
        proof.leafHash === asset.evidenceHash &&
        proof.merkleRoot === chain?.merkleRoot &&
        (await verifyMerklePath(proof.leafHash, proof.siblings, proof.merkleRoot));
      setVerification(
        pathIsValid && chain?.valid
          ? "valid"
          : "invalid",
      );
    } catch (error) {
      setVerification(error.message === "crypto-unavailable" ? "unavailable" : "invalid");
    }
  };

  const downloadDossier = async () => {
    const reportWindow = window.open("", "_blank");
    if (!reportWindow) {
      setDossierError(t("dossierPopupBlocked"));
      return;
    }

    reportWindow.opener = null;
    setBuildingDossier(true);
    setDossierError("");
    let downloadUrl = "";
    const requestController = new AbortController();
    const requestTimeout = window.setTimeout(() => requestController.abort(), 15000);
    try {
      reportWindow.document.open();
      reportWindow.document.write("<!doctype html><title></title><p></p>");
      reportWindow.document.close();
      reportWindow.document.title = t("dossierDownloading");
      reportWindow.document.querySelector("p").textContent = t("dossierDownloading");

      const [proofResponse, chainResponse] = await Promise.all([
        fetch(`${API_BASE}/api/assets/${encodeURIComponent(asset._id)}/proof`, {
          cache: "no-store",
          signal: requestController.signal,
        }),
        fetch(`${API_BASE}/api/verify-chain`, {
          cache: "no-store",
          signal: requestController.signal,
        }),
      ]);
      if (!proofResponse.ok || !chainResponse.ok) {
        const failedResponse = !proofResponse.ok ? proofResponse : chainResponse;
        throw new Error(`${t("dossierError")} (HTTP ${failedResponse.status}).`);
      }

      const [proof, liveChain] = await Promise.all([
        proofResponse.json(),
        chainResponse.json(),
      ]);
      if (
        typeof proof.leafHash !== "string" ||
        typeof proof.merkleRoot !== "string" ||
        !Array.isArray(proof.siblings) ||
        typeof liveChain.merkleRoot !== "string" ||
        typeof liveChain.witnessSignature !== "string" ||
        typeof liveChain.publicKeyPem !== "string" ||
        !Number.isInteger(liveChain.totalRecords) ||
        typeof liveChain.timestamp !== "string"
      ) {
        throw new Error(t("dossierError"));
      }

      let evidenceHashMatches = null;
      let merklePathMatches = null;
      try {
        const actualHash = await hashAssetEvidence(asset);
        evidenceHashMatches =
          actualHash === asset.evidenceHash && actualHash === proof.leafHash;
        merklePathMatches = await verifyMerklePath(
          proof.leafHash,
          proof.siblings,
          proof.merkleRoot,
        );
      } catch (error) {
        if (error.message !== "crypto-unavailable") throw error;
      }
      const checks = {
        evidenceHashMatches,
        merklePathMatches,
        attestedRootMatches: proof.merkleRoot === liveChain.merkleRoot,
        witnessSignatureValid: await verifyWitnessSignature(liveChain),
        chainValid: liveChain.valid === true,
      };
      const dossierLabels = [
        "dossierTitle", "dossierSubtitle", "dossierProjectName", "generatedAt",
        "assetDetails", "officialAssetTitle", "stateDistrict", "sanctionedBudget",
        "gpsCoordinates", "autonomousScore", "elevation", "telemetryNotes",
        "nearbyFeatures", "sensorMetadata", "satelliteMetadata", "notRecorded",
        "cryptographicProof", "evidenceHash", "photoEvidenceHash", "liveMerkleRoot",
        "merkleLeaf", "merkleInclusionPath", "noMerkleSiblings", "witnessAttestation",
        "witnessSignature", "witnessPublicKey", "totalRecords", "attestationTimestamp",
        "chainStatusCheck", "chainValid", "chainInvalid", "reportActions", "printReport",
        "downloadJson", "dossierWarning", "dossierReady", "localVerification",
        "evidenceHashCheck", "merklePathCheck", "attestedRootCheck",
        "witnessSignatureCheck", "checkPassed", "checkFailed", "checkManual",
        "verificationInstructions", "verifyEvidenceStep", "verifyMerkleStep",
        "verifyWitnessStep", "runOfflineStep", "verificationCommand",
        "verificationScript", "snapshotNotice",
      ].reduce((result, key) => {
        result[key] = t(key);
        return result;
      }, {});
      const dossier = createCivicAuditDossier(
        asset,
        proof,
        liveChain,
        checks,
        language,
        dossierLabels,
      );
      reportWindow.document.open();
      reportWindow.document.write(renderCivicAuditReport(dossier, dossierLabels));
      reportWindow.document.close();

      const downloadLink = reportWindow.document.getElementById("download-json");
      const printButton = reportWindow.document.getElementById("print-certificate");
      if (!downloadLink || !printButton) {
        throw new Error(t("dossierError"));
      }
      downloadUrl = URL.createObjectURL(
        new Blob([JSON.stringify(dossier, null, 2)], { type: "application/json" }),
      );
      downloadLink.href = downloadUrl;
      downloadLink.download = `civic-audit-${String(asset._id).replace(/[^a-zA-Z0-9_-]/g, "")}.json`;
      printButton.addEventListener("click", () => reportWindow.print());
      reportWindow.addEventListener(
        "beforeunload",
        () => URL.revokeObjectURL(downloadUrl),
        { once: true },
      );
    } catch (error) {
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      reportWindow.close();
      setDossierError(
        error.name === "AbortError"
          ? t("dossierTimeout")
          : error.message || t("dossierError"),
      );
    } finally {
      window.clearTimeout(requestTimeout);
      setBuildingDossier(false);
    }
  };

  const copyHash = async () => {
    try {
      await navigator.clipboard.writeText(asset.evidenceHash);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <aside className="proof-drawer" aria-label={t("proofTitle")} aria-live="polite">
      <div className="drawer-topline">
        <div className="drawer-kicker"><FileCheck2 size={15} /> {t("proofTitle")}</div>
        <button className="icon-button" onClick={onClose} aria-label={t("close")}>
          <X size={18} />
        </button>
      </div>
      <h3>{asset.title}</h3>
      <p className="drawer-location">{asset.district}, {asset.state}</p>
      <StatusBadge status={asset.status} t={t} />

      <div className="proof-budget">
        <span>{t("sanctionedBudget")}</span>
        <strong>{formatBudget(asset.sanctionedBudgetINR, language, t)}</strong>
        <small>{formatCurrency(asset.sanctionedBudgetINR, language)}</small>
      </div>

      <section className="physical-proof" aria-label={t("physicalRealityScore")}>
        <div className="physical-score-row">
          <div
            className="physical-score-gauge"
            style={{ "--score": `${physicalScore ?? 0}%` }}
            role="img"
            aria-label={`${t("physicalRealityScore")}: ${physicalScore ?? "—"}%`}
          >
            <span>{physicalScore === null ? "—" : `${physicalScore}%`}</span>
          </div>
          <div className="physical-score-copy">
            <span><Gauge size={14} /> {t("physicalRealityScore")}</span>
            <strong>{t("terrainElevation")}</strong>
            <small>
              {Number.isFinite(asset.elevationMeters)
                ? `${Math.round(asset.elevationMeters)} m`
                : "—"}
            </small>
          </div>
        </div>
        <div className="physical-feature-count">
          <span>{t("mappedInfrastructure")}</span>
          <strong>
            {Number.isInteger(asset.nearbyFeaturesCount)
              ? asset.nearbyFeaturesCount
              : "—"}
          </strong>
        </div>
        {asset.verificationNotes && (
          <p className="physical-notes">{asset.verificationNotes}</p>
        )}
      </section>

      <div className="proof-details">
        <div className="proof-detail">
          <span><MapPin size={14} /> {t("coordinates")}</span>
          <strong>{Number(latitude).toFixed(5)}, {Number(longitude).toFixed(5)}</strong>
        </div>
        <div className="proof-detail">
          <span><Clock3 size={14} /> {t("createdAt")}</span>
          <strong>{formatDate(asset.createdAt, language)}</strong>
        </div>
        <div className="proof-hash">
          <span><Hash size={14} /> {t("evidenceHash")}</span>
          <button onClick={copyHash} className="hash-copy" title={asset.evidenceHash}>
            {copied ? t("hashCopied") : asset.evidenceHash}
          </button>
        </div>
        <div className="proof-hash previous-hash">
          <span><Hash size={14} /> {t("previousHash")}</span>
          <code>{asset.previousHash || t("genesis")}</code>
        </div>
      </div>

      {verification !== "idle" && verification !== "checking" && (
        <p className={`proof-result proof-result-${verification}`}>
          {verification === "valid" ? <CheckCircle2 size={16} /> : <ShieldAlert size={16} />}
          {t(
            verification === "valid"
              ? "proofValid"
              : verification === "unavailable"
                ? "proofUnavailable"
                : "proofInvalid",
          )}
        </p>
      )}
      {auditError && <p className="proof-result proof-result-invalid" role="alert">{auditError}</p>}
      {dossierError && <p className="proof-result proof-result-invalid" role="alert">{dossierError}</p>}
      <button className="button button-light proof-inspect" onClick={onInspectSatellite}>
        <Satellite size={16} /> {t("inspectSatellite")}
      </button>
      <button className="button button-light proof-audit" onClick={auditTelemetry} disabled={auditing}>
        {auditing ? <LoaderCircle className="spin" size={16} /> : <RefreshCw size={16} />}
        {auditing ? t("auditingTelemetry") : t("reauditTelemetry")}
      </button>
      <button className="button button-dark proof-verify" onClick={verifyProof} disabled={verification === "checking"}>
        {verification === "checking" ? <LoaderCircle className="spin" size={16} /> : <ShieldCheck size={16} />}
        {verification === "checking" ? t("verifying") : t("verifyProof")}
      </button>
      <button className="button button-green proof-dossier" onClick={downloadDossier} disabled={buildingDossier}>
        {buildingDossier ? <LoaderCircle className="spin" size={16} /> : <Download size={16} />}
        {buildingDossier ? t("dossierDownloading") : t("dossierDownload")}
      </button>
    </aside>
  );
}

function AttestationModal({ t, onClose, onSubmit }) {
  const [form, setForm] = useState({
    title: "",
    state: "",
    district: "",
    sanctionedBudgetINR: "",
    status: "Sanctioned",
    latitude: "",
    longitude: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [gpsLocked, setGpsLocked] = useState(false);
  const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState(null);
  const [capturingGps, setCapturingGps] = useState(false);
  const [photoEvidenceHash, setPhotoEvidenceHash] = useState(null);
  const [photoSelected, setPhotoSelected] = useState(false);
  const [hashingPhoto, setHashingPhoto] = useState(false);

  const update = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const useGps = () => {
    if (!navigator.geolocation) {
      setError(t("gpsError"));
      return;
    }
    setCapturingGps(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setForm((current) => ({
          ...current,
          latitude: String(coords.latitude),
          longitude: String(coords.longitude),
        }));
        setGpsAccuracyMeters(coords.accuracy);
        setGpsLocked(true);
        setCapturingGps(false);
        setError("");
      },
      () => {
        setCapturingGps(false);
        setError(t("gpsError"));
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const useDemoCoordinates = (event) => {
    const presets = {
      pune: { latitude: "18.5204", longitude: "73.8567" },
      delhi: { latitude: "28.6139", longitude: "77.2090" },
    };
    const preset = presets[event.target.value];
    if (!preset) return;
    setForm((current) => ({ ...current, ...preset }));
    setGpsAccuracyMeters(null);
    setGpsLocked(false);
    setError("");
  };

  const hashPhoto = (event) => {
    const file = event.target.files?.[0];
    setPhotoSelected(Boolean(file));
    setPhotoEvidenceHash(null);
    setError("");
    if (!file) return;

    setHashingPhoto(true);
    const reader = new FileReader();
    reader.onerror = () => {
      setHashingPhoto(false);
      setError(t("photoHashError"));
    };
    reader.onload = async () => {
      try {
        if (!(reader.result instanceof ArrayBuffer) || !window.crypto?.subtle) {
          throw new Error("Web Crypto SHA-256 is unavailable.");
        }
        const digest = await window.crypto.subtle.digest("SHA-256", reader.result);
        const hash = Array.from(new Uint8Array(digest), (byte) =>
          byte.toString(16).padStart(2, "0"),
        ).join("");
        setPhotoEvidenceHash(hash);
      } catch {
        setError(t("photoHashError"));
      } finally {
        setHashingPhoto(false);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (hashingPhoto) return;
    if (photoSelected && !photoEvidenceHash) {
      setError(t("photoHashError"));
      return;
    }
    const budget = Number(form.sanctionedBudgetINR);
    const latitude = Number(form.latitude);
    const longitude = Number(form.longitude);
    if (!form.title.trim() || !form.state.trim() || !form.district.trim()) {
      setError(t("required"));
      return;
    }
    if (!Number.isFinite(budget) || budget <= 0) {
      setError(t("invalidBudget"));
      return;
    }
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < 6 ||
      latitude > 38 ||
      longitude < 68 ||
      longitude > 98
    ) {
      setError(t("invalidCoordinates"));
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        title: form.title.trim(),
        state: form.state.trim(),
        district: form.district.trim(),
        sanctionedBudgetINR: budget,
        status: form.status,
        latitude,
        longitude,
        gpsAccuracyMeters,
        photoEvidenceHash,
        sensorMetadata: { source: "citizen-attestation" },
        satelliteMetadata: {},
      });
    } catch (submitError) {
      setError(submitError.message || t("submitError"));
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="attestation-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-heading">
          <div className="modal-icon"><Landmark size={21} /></div>
          <button className="icon-button" onClick={onClose} aria-label={t("closeDialog")} disabled={submitting}>
            <X size={19} />
          </button>
        </div>
        <p className="section-eyebrow">{t("modalEyebrow")}</p>
        <h2 id="modal-title">{t("citizenAttestation")}</h2>
        <p className="modal-intro">{t("formIntro")}</p>
        <form onSubmit={submit}>
          <label className="form-field form-full">
            <span>{t("projectTitle")} *</span>
            <input name="title" value={form.title} onChange={update} required maxLength={140} />
          </label>
          <div className="form-row">
            <label className="form-field">
              <span>{t("state")} *</span>
              <input name="state" value={form.state} onChange={update} required maxLength={80} />
            </label>
            <label className="form-field">
              <span>{t("district")} *</span>
              <input name="district" value={form.district} onChange={update} required maxLength={80} />
            </label>
          </div>
          <div className="form-row">
            <label className="form-field">
              <span>{t("budget")} *</span>
              <input name="sanctionedBudgetINR" type="number" min="1" step="1" value={form.sanctionedBudgetINR} onChange={update} required />
            </label>
            <label className="form-field">
              <span>{t("status")}</span>
              <select name="status" value={form.status} onChange={update}>
                {Object.keys(statusInfo).map((status) => (
                  <option value={status} key={status}>{t(statusInfo[status].key)}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="coordinates-heading">
            <span>{t("coordinates")} *</span>
            <button type="button" className="gps-button" onClick={useGps} disabled={capturingGps}>
              {capturingGps ? <LoaderCircle className="spin" size={14} /> : <Navigation size={14} />}
              {capturingGps ? t("capturingGps") : t("useGps")}
            </button>
          </div>
          <label className="form-field form-full">
            <span>{t("demoCoordinates")}</span>
            <select defaultValue="" onChange={useDemoCoordinates}>
              <option value="">{t("chooseDemoCoordinates")}</option>
              <option value="pune">Pune, Maharashtra</option>
              <option value="delhi">New Delhi</option>
            </select>
          </label>
          <div className="form-row">
            <label className="form-field">
              <span>{t("latitude")}</span>
              <input name="latitude" type="number" min="6" max="38" step="any" value={form.latitude} onChange={update} readOnly={gpsLocked} required />
            </label>
            <label className="form-field">
              <span>{t("longitude")}</span>
              <input name="longitude" type="number" min="68" max="98" step="any" value={form.longitude} onChange={update} readOnly={gpsLocked} required />
            </label>
          </div>
          {gpsAccuracyMeters !== null && (
            <p className="evidence-badge"><Navigation size={13} /> {t("gpsAccuracy")}: ±{gpsAccuracyMeters.toFixed(1)} m</p>
          )}
          <label className="form-field form-full">
            <span>{t("fieldPhotoEvidence")}</span>
            <input className="evidence-file-input" type="file" accept="image/*" onChange={hashPhoto} disabled={hashingPhoto} />
          </label>
          {hashingPhoto && <p className="evidence-status">{t("hashingPhoto")}</p>}
          {photoEvidenceHash && (
            <div className="evidence-hash">
              <span>{t("photoEvidenceHash")}</span>
              <code>{photoEvidenceHash}</code>
            </div>
          )}
          {error && <p className="form-error" role="alert"><AlertTriangle size={15} /> {error}</p>}
          <div className="modal-actions">
            <button type="button" className="button button-light" onClick={onClose} disabled={submitting}>{t("cancel")}</button>
            <button type="submit" className="button button-green" disabled={submitting || hashingPhoto}>
              {submitting ? <LoaderCircle className="spin" size={16} /> : <Plus size={16} />}
              {submitting ? t("submitting") : t("submit")}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function App() {
  const [language, setLanguage] = useState("en");
  const [assets, setAssets] = useState([]);
  const [chain, setChain] = useState(null);
  const [syncState, setSyncState] = useState("checking");
  const [ledgerError, setLedgerError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [activeBasemap, setActiveBasemap] = useState("street");
  const [focusTarget, setFocusTarget] = useState(null);
  const [showAttestation, setShowAttestation] = useState(false);
  const [notice, setNotice] = useState("");
  const streetLayerRef = useRef(null);
  const satelliteLayerRef = useRef(null);
  const bhuvanLayerRef = useRef(null);
  const layerRefs = useMemo(
    () => ({
      street: streetLayerRef,
      satellite: satelliteLayerRef,
      bhuvan: bhuvanLayerRef,
    }),
    [],
  );
  const t = (key) => translations[language][key] || translations.en[key] || key;

  const inspectAssetInSatellite = (asset) => {
    const [longitude, latitude] = asset.location.coordinates;
    setActiveBasemap("satellite");
    setFocusTarget([latitude, longitude]);
  };

  const refreshLedger = useCallback(async () => {
    if (!navigator.onLine) {
      setSyncState("offline");
      return false;
    }

    const slow = isSlowConnection();
    setSyncState(slow ? "slow" : "syncing");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const [chainResponse, assetsResponse] = await Promise.all([
        fetch(`${API_BASE}/api/verify-chain`, { signal: controller.signal, cache: "no-store" }),
        fetch(`${API_BASE}/api/assets`, { signal: controller.signal, cache: "no-store" }),
      ]);
      if (!chainResponse.ok || !assetsResponse.ok) {
        throw new Error(`Backend returned HTTP ${!chainResponse.ok ? chainResponse.status : assetsResponse.status}.`);
      }
      const [nextChain, ledger] = await Promise.all([
        chainResponse.json(),
        assetsResponse.json(),
      ]);
      if (!Array.isArray(ledger.assets) || typeof ledger.merkleRoot !== "string") {
        throw new Error("The backend returned an invalid asset ledger.");
      }
      const rootMatches = nextChain.merkleRoot === ledger.merkleRoot;
      const displayedChain = rootMatches
        ? nextChain
        : { ...nextChain, valid: false };
      setAssets(ledger.assets);
      setChain(displayedChain);
      setLastUpdated(new Date().toISOString());
      setLedgerError(
        rootMatches
          ? ""
          : "The chain and asset responses disagree. Refresh to retry.",
      );
      setSyncState(slow ? "slow" : "online");

      if (nextChain.valid === true && rootMatches) {
        try {
          localStorage.setItem(
            CACHE_KEY,
            JSON.stringify({
              chain: nextChain,
              assets: ledger.assets,
              assetsMerkleRoot: ledger.merkleRoot,
              savedAt: new Date().toISOString(),
            }),
          );
        } catch (error) {
          console.warn("Unable to cache the verified ledger.", error);
        }
      }
      return nextChain.valid === true && rootMatches;
    } catch (error) {
      setSyncState(navigator.onLine ? (slow ? "slow" : "offline") : "offline");
      setLedgerError(
        error.name === "AbortError"
          ? "The ledger request timed out. Showing the last verified copy if available."
          : error.message,
      );
      return false;
    } finally {
      window.clearTimeout(timeout);
    }
  }, []);

  useEffect(() => {
    const cached = readCachedLedger();
    if (cached) {
      setAssets(cached.assets);
      setChain(cached.chain);
      setLastUpdated(cached.savedAt);
      setSyncState(navigator.onLine ? (isSlowConnection() ? "slow" : "syncing") : "offline");
    }
    refreshLedger();

    const onOffline = () => setSyncState("offline");
    const onOnline = () => refreshLedger();
    const connection = navigator.connection;
    const onConnectionChange = () => {
      if (isSlowConnection()) setSyncState("slow");
      else if (navigator.onLine) refreshLedger();
    };
    const interval = window.setInterval(refreshLedger, 60000);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    connection?.addEventListener?.("change", onConnectionChange);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      connection?.removeEventListener?.("change", onConnectionChange);
    };
  }, [refreshLedger]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 3800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const totalBudget = useMemo(
    () => assets.reduce((sum, asset) => sum + (Number(asset.sanctionedBudgetINR) || 0), 0),
    [assets],
  );
  const anomalyCount = assets.filter((asset) => asset.status === "Anomaly Detected").length;
  const verifiedCount = assets.filter((asset) => asset.status === "Verified").length;
  const connectionLabel = {
    online: t("online"),
    slow: t("slowNetwork"),
    offline: t("offline"),
    syncing: t("syncingLedger"),
    checking: t("syncingLedger"),
  }[syncState];

  const submitAsset = async (payload) => {
    const response = await fetch(`${API_BASE}/api/assets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error || `${t("submitError")} (HTTP ${response.status})`);
    }
    setShowAttestation(false);
    setSelectedAsset(result);
    setNotice(t("submitSuccess"));
    await refreshLedger();
  };

  const auditAssetTelemetry = async (assetId) => {
    const response = await fetch(
      `${API_BASE}/api/assets/${encodeURIComponent(assetId)}/audit-telemetry`,
      { method: "POST" },
    );
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error || `${t("auditTelemetryError")} (HTTP ${response.status})`);
    }
    await refreshLedger();
    setSelectedAsset(result);
    setNotice(t("auditTelemetrySuccess"));
    return result;
  };

  const validChain = chain?.valid === true;
  const mapAssets = assets.filter(
    (asset) =>
      Number.isFinite(asset.location?.coordinates?.[0]) &&
      Number.isFinite(asset.location?.coordinates?.[1]),
  );

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand-mark" href="#" aria-label="Project Pratyaksha">
          <span className="brand-symbol"><Landmark size={22} strokeWidth={1.8} /></span>
          <span className="brand-copy">
            <strong>PRATYAKSHA</strong>
            <span>{t("brandTagline")}</span>
          </span>
        </a>
        <div className="topbar-tools">
          <div className={`chain-card ${chain ? (validChain ? "chain-valid" : "chain-invalid") : "chain-pending"}`}>
            <div className="chain-card-heading">
              {validChain ? <ShieldCheck size={17} /> : chain ? <ShieldAlert size={17} /> : <LoaderCircle className="spin" size={16} />}
              <span>{t("chainStatus")}</span>
              <strong>{chain ? t(validChain ? "verified" : "tampered") : t("syncing")}</strong>
            </div>
            <div className="root-line">
              <span>{t("merkleRoot")}</span>
              <code title={chain?.merkleRoot || ""}>{chain?.merkleRoot || "—"}</code>
            </div>
          </div>
          <div className="offline-indicator" title={connectionLabel}>
            {syncState === "offline" ? <WifiOff size={16} /> : syncState === "slow" ? <Radio size={16} /> : <Wifi size={16} />}
            <span className="offline-label">{t("offlineFirst")}</span>
            <span className={`connection-dot connection-${syncState}`} />
          </div>
          <label className="language-control">
            <Globe2 size={16} />
            <select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label={t("languageLabel")}>
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
              <option value="mr">मराठी</option>
            </select>
          </label>
        </div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <p className="section-eyebrow"><span className="eyebrow-line" /> {t("publicLedger")}</p>
            <h1>{t("title")}</h1>
            <p className="hero-subtitle">{t("subtitle")}</p>
          </div>
          <button className="button button-green add-asset-button" onClick={() => setShowAttestation(true)}>
            <Plus size={17} /> {t("citizenAttestation")}
          </button>
        </section>

        <section className="stats-grid" aria-label={t("publicLedger")}>
          <article className="stat-card">
            <div className="stat-icon stat-icon-green"><Landmark size={18} /></div>
            <div><span>{t("totalAssets")}</span><strong>{assets.length.toLocaleString("en-IN")}</strong></div>
            <span className="stat-foot"><BadgeCheck size={13} /> {verifiedCount} {t("verifiedStatus")}</span>
          </article>
          <article className="stat-card">
            <div className="stat-icon stat-icon-blue"><ArrowUpRight size={18} /></div>
            <div><span>{t("committedBudget")}</span><strong className="stat-currency">{formatCurrency(totalBudget, language)}</strong></div>
            <span className="stat-foot">{formatBudget(totalBudget, language, t)}</span>
          </article>
          <article className="stat-card">
            <div className="stat-icon stat-icon-red"><AlertTriangle size={18} /></div>
            <div><span>{t("anomalies")}</span><strong>{anomalyCount.toLocaleString("en-IN")}</strong></div>
            <span className="stat-foot">{anomalyCount ? t("anomalyDetected") : t("verifiedStatus")}</span>
          </article>
          <div className={`sync-summary sync-${syncState}`}>
            <span className="sync-summary-icon">{syncState === "offline" ? <WifiOff size={16} /> : <RefreshCw size={16} className={syncState === "syncing" ? "spin" : ""} />}</span>
            <div><strong>{t("offlineFirst")}</strong><span>{connectionLabel}</span></div>
            <button onClick={refreshLedger} aria-label={t("refresh")} title={t("refresh")}><RefreshCw size={16} /></button>
          </div>
        </section>

        {ledgerError && assets.length === 0 && (
          <div className="error-banner" role="status"><AlertTriangle size={17} /> {ledgerError}</div>
        )}

        <section className="workspace-grid">
          <div className="map-panel">
            <div className="panel-heading">
              <div>
                <p className="section-eyebrow">{t("indiaMap")}</p>
                <h2>{t("publicLedger")}</h2>
                <p>{t("ledgerHint")}</p>
              </div>
              <div className="map-legend" aria-label={t("mapLegend")}>
                <span><i className="legend-dot legend-verified" />{t("verifiedStatus")}</span>
                <span><i className="legend-dot legend-progress" />{t("inProgress")}</span>
                <span><i className="legend-dot legend-anomaly" />{t("anomalyDetected")}</span>
              </div>
            </div>
            <div className="map-canvas">
              {assets.length === 0 && syncState === "checking" ? (
                <div className="map-loading"><LoaderCircle className="spin" size={23} /> {t("mapLoading")}</div>
              ) : (
                <MapContainer center={INDIA_CENTER} zoom={4.5} scrollWheelZoom className="leaflet-map">
                  <MapResizer assets={mapAssets} />
                  <LayersControl position="topright">
                    <LayersControl.BaseLayer
                      checked={activeBasemap === "street"}
                      name="Street Map (Default)"
                    >
                      <TileLayer
                        ref={streetLayerRef}
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      />
                    </LayersControl.BaseLayer>
                    <LayersControl.BaseLayer
                      checked={activeBasemap === "satellite"}
                      name="Satellite View (Esri World Imagery)"
                    >
                      <TileLayer
                        ref={satelliteLayerRef}
                        attribution="Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community"
                        url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                      />
                    </LayersControl.BaseLayer>
                    <LayersControl.BaseLayer
                      checked={activeBasemap === "bhuvan"}
                      name="ISRO Bhuvan (India WMS)"
                    >
                      <WMSTileLayer
                        ref={bhuvanLayerRef}
                        url="https://bhuvan-vec1.nrsc.gov.in/bhuvan/wms"
                        layers="india3"
                        format="image/png"
                        transparent
                        attribution="© ISRO / NRSC Bhuvan"
                      />
                    </LayersControl.BaseLayer>
                  </LayersControl>
                  <MapViewController
                    layerRefs={layerRefs}
                    focusTarget={focusTarget}
                    onBasemapChange={setActiveBasemap}
                  />
                  {mapAssets.map((asset) => {
                    const [longitude, latitude] = asset.location.coordinates;
                    return (
                      <Marker
                        key={asset._id}
                        position={[latitude, longitude]}
                        icon={markerFor(asset.status)}
                        eventHandlers={{ click: () => setSelectedAsset(asset) }}
                      />
                    );
                  })}
                </MapContainer>
              )}
              <button
                className="map-basemap-toggle"
                onClick={() => setActiveBasemap((current) => current === "street" ? "satellite" : "street")}
                aria-label={t(activeBasemap === "street" ? "switchToSatellite" : "switchToStreet")}
                title={t(activeBasemap === "street" ? "switchToSatellite" : "switchToStreet")}
              >
                <Satellite size={16} />
                {t(activeBasemap === "street" ? "switchToSatellite" : "switchToStreet")}
              </button>
              <div className="map-caption"><span className="map-live-dot" /> {t("indiaMap")}</div>
              {selectedAsset && (
                <ProofDrawer
                  asset={selectedAsset}
                  chain={chain}
                  language={language}
                  t={t}
                  onClose={() => setSelectedAsset(null)}
                  onInspectSatellite={() => inspectAssetInSatellite(selectedAsset)}
                  onAuditTelemetry={auditAssetTelemetry}
                />
              )}
            </div>
          </div>

          <aside className="ledger-panel">
            <div className="ledger-panel-heading">
              <div>
                <p className="section-eyebrow">{t("ledgerEntries")}</p>
                <h2>{assets.length.toString().padStart(2, "0")} <span>/ {t("totalAssets").toLowerCase()}</span></h2>
              </div>
              <span className={`ledger-health ${validChain ? "health-good" : "health-bad"}`} title={validChain ? t("verified") : t("tampered")}>
                {validChain ? <Check size={16} /> : <ShieldAlert size={16} />}
              </span>
            </div>
            <div className="ledger-list">
              {assets.length === 0 ? (
                <div className="empty-ledger">
                  {syncState === "checking" ? <LoaderCircle className="spin" size={21} /> : <MapPin size={21} />}
                  <p>{assets.length === 0 && syncState === "checking" ? t("loading") : t("noAssets")}</p>
                </div>
              ) : assets.map((asset, index) => {
                const [longitude, latitude] = asset.location?.coordinates || [];
                return (
                  <button
                    key={asset._id}
                    className={`ledger-entry ${selectedAsset?._id === asset._id ? "ledger-entry-selected" : ""}`}
                    onClick={() => setSelectedAsset(asset)}
                  >
                    <span className="entry-index">{String(index + 1).padStart(2, "0")}</span>
                    <span className="entry-copy">
                      <strong>{asset.title}</strong>
                      <span>{asset.district}, {asset.state}</span>
                      <span className="entry-meta">
                        <StatusBadge status={asset.status} t={t} />
                        <span>{formatBudget(asset.sanctionedBudgetINR, language, t)}</span>
                      </span>
                    </span>
                    <ArrowUpRight className="entry-arrow" size={16} />
                  </button>
                );
              })}
            </div>
            <div className="ledger-panel-footer">
              <span><Radio size={14} /> {t("offlineFirst")}</span>
              {lastUpdated && <time dateTime={lastUpdated}>{formatDate(lastUpdated, language)}</time>}
            </div>
          </aside>
        </section>
      </main>

      <footer className="page-footer">
        <span className="footer-brand"><ShieldCheck size={16} /> PRATYAKSHA</span>
        <p>{t("footer")}</p>
        <span className="footer-secure"><Globe2 size={14} /> {t("footerLabel")}</span>
      </footer>

      {showAttestation && (
        <AttestationModal
          t={t}
          onClose={() => setShowAttestation(false)}
          onSubmit={submitAsset}
        />
      )}
      {notice && <div className="toast-message" role="status"><CheckCircle2 size={17} /> {notice}</div>}
    </div>
  );
}
