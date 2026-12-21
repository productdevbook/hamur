import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { createPrivateKey, X509Certificate } from "node:crypto"
import { chmod, lstat, mkdir, open, readFile, rename, rm, stat, writeFile } from "node:fs/promises"
import { isIP } from "node:net"
import { join } from "node:path"
import { domainToASCII } from "node:url"
import { buildLogger } from "../log/index.ts"
import { isWildcardHost, networkAddresses } from "./listen.ts"

const HOUR = 3_600_000
const DAY = 24 * HOUR
const VALID_DAYS = 30
const COMMON_NAME = "localhost"
const BASE_NAMES = ["localhost", "127.0.0.1", "::1"]

const OID = {
  ecdsaWithSha256: "1.2.840.10045.4.3.2",
  commonName: "2.5.4.3",
  subjectAltName: "2.5.29.17",
  basicConstraints: "2.5.29.19",
  extKeyUsage: "2.5.29.37",
  serverAuth: "1.3.6.1.5.5.7.3.1",
}

const concat = (parts: Uint8Array[]): Uint8Array<ArrayBuffer> => {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

export function derLength(length: number): Uint8Array {
  if (length < 0x80) return Uint8Array.of(length)
  const bytes: number[] = []
  for (let rest = length; rest > 0; rest = Math.floor(rest / 256)) bytes.unshift(rest % 256)
  return Uint8Array.of(0x80 | bytes.length, ...bytes)
}

export const der = (tag: number, ...parts: Uint8Array[]): Uint8Array<ArrayBuffer> => {
  const body = concat(parts)
  return concat([Uint8Array.of(tag), derLength(body.length), body])
}

/** A non-negative INTEGER from big-endian bytes: leading zeros dropped, one 0x00 put back when the high bit is set. */
export function derInteger(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  let start = 0
  while (start < bytes.length - 1 && bytes[start] === 0) start++
  const value = bytes.length === 0 ? Uint8Array.of(0) : bytes.subarray(start)
  return der(0x02, (value[0]! & 0x80) !== 0 ? concat([Uint8Array.of(0), value]) : value)
}

const sequence = (...parts: Uint8Array[]) => der(0x30, ...parts)
const octetString = (bytes: Uint8Array) => der(0x04, bytes)
const bitString = (bytes: Uint8Array) => der(0x03, Uint8Array.of(0), bytes)
const ascii = (text: string) => new TextEncoder().encode(text)

export function derOid(dotted: string): Uint8Array {
  const [first = 0, second = 0, ...rest] = dotted.split(".").map(Number)
  const bytes: number[] = []
  for (const arc of [first * 40 + second, ...rest]) {
    const group = [arc & 0x7f]
    for (let value = Math.floor(arc / 128); value > 0; value = Math.floor(value / 128))
      group.unshift(0x80 | (value & 0x7f))
    bytes.push(...group)
  }
  return der(0x06, Uint8Array.from(bytes))
}

/** RFC 5280 §4.1.2.5: UTCTime for the years 1950 to 2049, GeneralizedTime otherwise. */
export function derTime(date: Date): Uint8Array {
  const pad = (value: number, width = 2) => String(value).padStart(width, "0")
  const year = date.getUTCFullYear()
  const rest =
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    "Z"
  return year >= 1950 && year < 2050 ? der(0x17, ascii(pad(year % 100) + rest)) : der(0x18, ascii(pad(year, 4) + rest))
}

/** `crypto.subtle.sign` gives ECDSA as raw `r || s`; X.509 wants `ECDSA-Sig-Value ::= SEQUENCE { r INTEGER, s INTEGER }`. */
export function ecdsaSignatureToDer(raw: Uint8Array): Uint8Array {
  const half = raw.length / 2
  return sequence(derInteger(raw.subarray(0, half)), derInteger(raw.subarray(half)))
}

function ipv4Bytes(text: string): number[] {
  return text.split(".").map(Number)
}

function ipv6Bytes(text: string): Uint8Array {
  const group16 = (group: string): number[] => {
    if (!group.includes(".")) return [parseInt(group, 16)]
    const [a = 0, b = 0, c = 0, d = 0] = ipv4Bytes(group)
    return [(a << 8) | b, (c << 8) | d]
  }
  const groups = (part: string) => (part === "" ? [] : part.split(":").flatMap(group16))
  const [head = "", tail] = text.split("::")
  const front = groups(head)
  const back = tail === undefined ? [] : groups(tail)
  const all =
    tail === undefined ? front : [...front, ...new Array<number>(8 - front.length - back.length).fill(0), ...back]
  return Uint8Array.from(all.flatMap((group) => [group >> 8, group & 0xff]))
}

type CertName = { ip: Uint8Array } | { dns: string }

function certName(name: string): CertName {
  const bare = name.replace(/^\[(.*)\]$/, "$1").replace(/%.*$/, "")
  const family = isIP(bare)
  if (family === 4) return { ip: Uint8Array.from(ipv4Bytes(bare)) }
  if (family === 6) return { ip: ipv6Bytes(bare) }
  return { dns: domainToASCII(bare) }
}

const nameKey = (name: CertName) => ("ip" in name ? "ip:" + Buffer.from(name.ip).toString("hex") : "dns:" + name.dns)

function uniqueNames(names: string[]): CertName[] {
  const seen = new Map<string, CertName>()
  for (const name of names) {
    const parsed = certName(name)
    if ("dns" in parsed && parsed.dns === "") continue
    if (!seen.has(nameKey(parsed))) seen.set(nameKey(parsed), parsed)
  }
  return [...seen.values()]
}

/** The subjectAltName extension, so a certificate on disk can be compared byte for byte with the wanted names. */
function subjectAltName(names: CertName[]): Uint8Array {
  const general = names.map((name) => ("ip" in name ? der(0x87, name.ip) : der(0x82, ascii(name.dns))))
  return sequence(derOid(OID.subjectAltName), octetString(sequence(...general)))
}

/**
 * `localhost`, `127.0.0.1`, `::1`, then the host, or under a wildcard host each address `Network:`
 * prints, sorted so the set compares the same across starts.
 */
export function devCertificateNames(host: string | undefined): string[] {
  const given = host === undefined || host === "" ? [] : isWildcardHost(host) ? networkAddresses() : [host]
  const extra = given.flatMap((name) => {
    if (isIP(name.replace(/^\[(.*)\]$/, "$1").replace(/%.*$/, "")) !== 0) return [name]
    const ascii = domainToASCII(name)
    if (ascii !== "") return [ascii]
    buildLogger("hamur").warn(diagnostic("HAMUR_W1231", diagnostic("HAMUR_W1231", { name: JSON.stringify(name) })))
    return []
  })
  return [...BASE_NAMES, ...extra.filter((name) => !BASE_NAMES.includes(name)).sort()]
}

export async function createDevCertificate(names: string[], now: Date): Promise<{ key: string; cert: string }> {
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair
  const spki = new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey))
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey))
  const serial = crypto.getRandomValues(new Uint8Array(16))
  serial[0] = (serial[0]! & 0x7f) | 0x40
  const algorithm = sequence(derOid(OID.ecdsaWithSha256))
  const subject = sequence(der(0x31, sequence(derOid(OID.commonName), der(0x0c, ascii(COMMON_NAME)))))
  const extensions = [
    subjectAltName(uniqueNames(names)),
    sequence(derOid(OID.basicConstraints), octetString(sequence())),
    // No keyUsage: BoringSSL takes a certificate as its own trust anchor only without one or with keyCertSign, which CA false forbids (RFC 5280 §4.2.1.3).
    sequence(derOid(OID.extKeyUsage), octetString(sequence(derOid(OID.serverAuth)))),
  ]
  const tbs = sequence(
    der(0xa0, derInteger(Uint8Array.of(2))),
    derInteger(serial),
    algorithm,
    subject,
    sequence(derTime(new Date(now.getTime() - HOUR)), derTime(new Date(now.getTime() + VALID_DAYS * DAY))),
    subject,
    spki,
    der(0xa3, sequence(...extensions)),
  )
  const signature = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, tbs))
  const cert = sequence(tbs, algorithm, bitString(ecdsaSignatureToDer(signature)))
  return { key: pem("PRIVATE KEY", pkcs8), cert: pem("CERTIFICATE", cert) }
}

function pem(label: string, bytes: Uint8Array): string {
  const lines =
    Buffer.from(bytes)
      .toString("base64")
      .match(/.{1,64}/g) ?? []
  return "-----BEGIN " + label + "-----\n" + lines.join("\n") + "\n-----END " + label + "-----\n"
}

async function reusable(
  keyFile: string,
  certFile: string,
  names: string[],
  now: Date,
  platform: NodeJS.Platform,
): Promise<boolean> {
  const [keyInfo, certInfo] = await Promise.all([lstat(keyFile), lstat(certFile)])
  if (keyInfo.isSymbolicLink() || certInfo.isSymbolicLink()) return false
  // Windows reports mode 0o666 for every writable file, whoever may read it.
  if (platform !== "win32" && (keyInfo.mode & 0o077) !== 0) return false
  const keyText = await readFile(keyFile, "utf8")
  const cert = new X509Certificate(await readFile(certFile, "utf8"))
  if (!cert.checkPrivateKey(createPrivateKey(keyText))) return false
  if (new Date(cert.validFrom).getTime() > now.getTime() || new Date(cert.validTo).getTime() - now.getTime() < DAY)
    return false
  return Buffer.from(cert.raw).includes(Buffer.from(subjectAltName(uniqueNames(names))))
}

async function writeAtomic(file: string, text: string, mode: number): Promise<void> {
  const temp = file + "." + Buffer.from(crypto.getRandomValues(new Uint8Array(6))).toString("hex") + ".tmp"
  try {
    await writeFile(temp, text, { mode, flag: "wx" })
    await rename(temp, file)
  } catch (error) {
    await rm(temp, { force: true })
    throw error
  }
}

export interface DevCertificate {
  key: string
  cert: string
  created: boolean
}

const LOCK_STALE_MS = 30_000
const LOCK_WAIT_MS = 10_000

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as { code?: unknown }).code === "EPERM"
  }
}

/** `dir/.lock`, so two `hamur dev` processes of one project never pair one's key with the other's certificate. */
async function lock(dir: string): Promise<() => Promise<void>> {
  const file = join(dir, ".lock")
  const end = Date.now() + LOCK_WAIT_MS
  while (true) {
    try {
      const handle = await open(file, "wx", 0o600)
      try {
        await handle.writeFile(String(process.pid))
      } finally {
        await handle.close()
      }
      return () => rm(file, { force: true })
    } catch (error) {
      if ((error as { code?: unknown }).code !== "EEXIST") throw error
    }
    const [info, text] = await Promise.all([stat(file).catch(() => undefined), readFile(file, "utf8").catch(() => "")])
    const pid = Number(text)
    if (
      info !== undefined &&
      (Date.now() - info.mtimeMs > LOCK_STALE_MS || (Number.isInteger(pid) && pid > 0 && !alive(pid)))
    ) {
      await rm(file, { force: true })
      continue
    }
    if (Date.now() > end) throw new DiagnosticError("HAMUR_E1310", diagnostic("HAMUR_E1310", { file }))
    await Bun.sleep(50)
  }
}

/** The dev certificate in `dir` (`key.pem`, `cert.pem`), written anew unless the pair on disk still fits `names` for a day past `now`. */
export async function ensureDevCertificate(options: {
  dir: string
  names: string[]
  now?: Date
  platform?: NodeJS.Platform
}): Promise<DevCertificate> {
  const { dir, names } = options
  const now = options.now ?? new Date()
  const platform = options.platform ?? process.platform
  const key = join(dir, "key.pem")
  const cert = join(dir, "cert.pem")
  await mkdir(dir, { recursive: true, mode: 0o700 })
  await chmod(dir, 0o700)
  const release = await lock(dir)
  try {
    try {
      if (await reusable(key, cert, names, now, platform)) return { key, cert, created: false }
    } catch {}
    const made = await createDevCertificate(names, now)
    await writeAtomic(key, made.key, 0o600)
    await writeAtomic(cert, made.cert, 0o644)
    return { key, cert, created: true }
  } finally {
    await release()
  }
}
