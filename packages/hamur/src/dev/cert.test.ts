import { expect, test } from "bun:test"
import { createPrivateKey, X509Certificate } from "node:crypto"
import { chmod, mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import {
  createDevCertificate,
  derInteger,
  derLength,
  derOid,
  derTime,
  devCertificateNames,
  ecdsaSignatureToDer,
  ensureDevCertificate,
} from "./cert.ts"
import { networkAddresses } from "./listen.ts"

const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString("hex")
const bytes = (text: string) => Uint8Array.from(Buffer.from(text, "hex"))

test("DER lengths use the short form below 128 and the long form above", () => {
  expect(hex(derLength(0))).toBe("00")
  expect(hex(derLength(127))).toBe("7f")
  expect(hex(derLength(128))).toBe("8180")
  expect(hex(derLength(255))).toBe("81ff")
  expect(hex(derLength(256))).toBe("820100")
  expect(hex(derLength(65_536))).toBe("83010000")
})

test("DER integers drop leading zeros and put one back when the high bit is set", () => {
  expect(hex(derInteger(bytes("05")))).toBe("020105")
  expect(hex(derInteger(bytes("000005")))).toBe("020105")
  expect(hex(derInteger(bytes("80")))).toBe("02020080")
  expect(hex(derInteger(bytes("000080")))).toBe("02020080")
  expect(hex(derInteger(bytes("7f")))).toBe("02017f")
  expect(hex(derInteger(bytes("0000")))).toBe("020100")
  expect(hex(derInteger(new Uint8Array(0)))).toBe("020100")
})

test("an OID packs its first two arcs and writes the rest in base 128", () => {
  expect(hex(derOid("1.2.840.10045.4.3.2"))).toBe("06082a8648ce3d040302")
  expect(hex(derOid("2.5.29.17"))).toBe("0603551d11")
})

test("times before 2050 are UTCTime and later ones GeneralizedTime", () => {
  expect(Buffer.from(derTime(new Date(Date.UTC(2049, 11, 31, 23, 59, 59)))).toString("latin1")).toBe(
    "\x17\x0d491231235959Z",
  )
  expect(Buffer.from(derTime(new Date(Date.UTC(2050, 0, 1, 0, 0, 0)))).toString("latin1")).toBe(
    "\x18\x0f20500101000000Z",
  )
})

test("a raw r || s signature becomes ECDSA-Sig-Value", () => {
  const r = "80" + "11".repeat(31)
  const s = "0000" + "22".repeat(30)
  expect(hex(ecdsaSignatureToDer(bytes(r + s)))).toBe("3043" + "022100" + r + "021e" + "22".repeat(30))
  const small = "00".repeat(31) + "01"
  expect(hex(ecdsaSignatureToDer(bytes(small + small)))).toBe("3006020101020101")
})

test("the names are the three loopback names, then the host", () => {
  expect(devCertificateNames("localhost")).toEqual(["localhost", "127.0.0.1", "::1"])
  expect(devCertificateNames("dev.example.test")).toEqual(["localhost", "127.0.0.1", "::1", "dev.example.test"])
  expect(devCertificateNames("0.0.0.0")).toEqual(["localhost", "127.0.0.1", "::1", ...networkAddresses().sort()])
  expect(devCertificateNames("Bücher.Example")).toEqual(["localhost", "127.0.0.1", "::1", "xn--bcher-kva.example"])
})

test("the certificate parses, carries the names and verifies with its own key", async () => {
  const now = new Date()
  const { key, cert } = await createDevCertificate(
    ["localhost", "127.0.0.1", "::1", "dev.example.test", "192.0.2.7", "2001:db8::1"],
    now,
  )
  expect(key.startsWith("-----BEGIN PRIVATE KEY-----\n")).toBe(true)
  const x509 = new X509Certificate(cert)
  expect(x509.subject).toContain("CN=localhost")
  expect(x509.subjectAltName).toContain("DNS:localhost")
  expect(x509.subjectAltName).toContain("DNS:dev.example.test")
  expect(x509.subjectAltName).toContain("IP Address:127.0.0.1")
  expect(x509.subjectAltName).toContain("IP Address:192.0.2.7")
  expect(x509.ca).toBe(false)
  expect(Buffer.from(x509.raw).includes(Buffer.from(derOid("2.5.29.15")))).toBe(false)
  expect(x509.checkPrivateKey(createPrivateKey(key))).toBe(true)
  expect(x509.verify(x509.publicKey)).toBe(true)
  expect(new Date(x509.validFrom).getTime()).toBe(Math.floor(now.getTime() / 1000) * 1000 - 3_600_000)
  expect(new Date(x509.validTo).getTime()).toBe(Math.floor(now.getTime() / 1000) * 1000 + 30 * 86_400_000)
  expect(Buffer.from(x509.serialNumber, "hex").length).toBe(16)
})

test("the mode Windows reports for every writable key does not replace the certificate", async () => {
  const dir = join(await mkdtemp(join(tmpdir(), "hamur-dev-cert-")), "cert")
  try {
    const names = devCertificateNames("localhost")
    await ensureDevCertificate({ dir, names })
    const made = await readFile(join(dir, "cert.pem"), "utf8")
    await chmod(join(dir, "key.pem"), 0o666)
    expect((await ensureDevCertificate({ dir, names, platform: "win32" })).created).toBe(false)
    expect(await readFile(join(dir, "cert.pem"), "utf8")).toBe(made)
    expect((await ensureDevCertificate({ dir, names, platform: "linux" })).created).toBe(true)
  } finally {
    await rm(dirname(dir), { recursive: true, force: true })
  }
})
