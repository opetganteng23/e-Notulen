import forge from "node-forge";

/** Buat sertifikat self-signed + kunci, dibungkus PKCS#12 (.p12). Dipakai script dan fallback dev. */
export function buatP12SelfSigned(passphrase: string, cn = "e-Notulensi RTM AILO", tahun = 10) {
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = "01" + forge.util.bytesToHex(forge.random.getBytesSync(8));
  cert.validity.notBefore = new Date();
  cert.validity.notAfter = new Date(Date.now() + tahun * 365 * 24 * 3600 * 1000);
  const attrs = [
    { name: "countryName", value: "ID" },
    { name: "organizationName", value: "Telkom University" },
    { name: "organizationalUnitName", value: "Direktorat CoE AILO" },
    { name: "commonName", value: cn },
  ];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.setExtensions([
    { name: "basicConstraints", cA: false },
    { name: "keyUsage", digitalSignature: true, nonRepudiation: true },
  ]);
  cert.sign(keys.privateKey, forge.md.sha256.create());
  const asn1 = forge.pkcs12.toPkcs12Asn1(keys.privateKey, [cert], passphrase, { algorithm: "3des" });
  return Buffer.from(forge.asn1.toDer(asn1).getBytes(), "binary");
}
