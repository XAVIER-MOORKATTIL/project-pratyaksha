const crypto = require("node:crypto");

const privateKeyPrefix = Buffer.from("302e020100300506032b657004220420", "hex");
const witnessSecret = process.env.WITNESS_SECRET;

let privateKey;
let publicKey;

if (witnessSecret) {
  const seed = crypto.createHash("sha256").update(witnessSecret, "utf8").digest();
  privateKey = crypto.createPrivateKey({
    key: Buffer.concat([privateKeyPrefix, seed]),
    format: "der",
    type: "pkcs8",
  });
  publicKey = crypto.createPublicKey(privateKey);
} else {
  ({ privateKey, publicKey } = crypto.generateKeyPairSync("ed25519"));
}

const publicKeyPem = publicKey.export({ type: "spki", format: "pem" });

function signWitness(payload) {
  return crypto.sign(null, Buffer.from(JSON.stringify(payload)), privateKey).toString("base64");
}

module.exports = { publicKeyPem, signWitness };
