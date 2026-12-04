import { createHash, createPublicKey, verify } from "node:crypto"

interface Field {
  name: string
  text: string
}

/** RFC 6376 §2.8: each run of SP and HTAB as one SP, none at the end of the line. */
function squeeze(line: string): string {
  let out = ""
  let gap = false
  for (const char of line) {
    if (char === " " || char === "\t") gap = true
    else {
      out += gap ? ` ${char}` : char
      gap = false
    }
  }
  return out
}

function canonicalField({ name, text }: Field): string {
  const value = squeeze(text.slice(text.indexOf(":") + 1).replaceAll("\r\n", ""))
  return `${name}:${value.startsWith(" ") ? value.slice(1) : value}`
}

function canonicalBody(lines: string[]): string {
  const kept = lines.map(squeeze)
  while (kept.length && kept.at(-1) === "") kept.pop()
  return kept.map((line) => `${line}\r\n`).join("")
}

const tagName = (part: string): string => part.slice(0, part.indexOf("=")).trim()

export function dkimTags(field: string): Record<string, string> {
  const parts = field
    .slice(field.indexOf(":") + 1)
    .split(";")
    .filter((part) => part.includes("="))
  return Object.fromEntries(
    parts.map((part) => [tagName(part), part.slice(part.indexOf("=") + 1).replace(/[ \t\r\n]+/g, "")]),
  )
}

/**
 * RFC 6376 §6.1 for `rsa-sha256` and relaxed/relaxed, as a receiving server does it: `pass`, or why not. `records` holds the `p=` of
 * each `<selector>._domainkey.<domain>`.
 */
export function verifyDkim(message: string, records: Record<string, string>): string {
  const octets = Buffer.from(message, "utf8").toString("latin1")
  const lines = octets.split("\r\n")
  if (lines.some((line) => line.includes("\r") || line.includes("\n"))) return "a bare CR or LF"
  const fields: Field[] = []
  let at = 0
  for (; lines[at] !== "" && at < lines.length; at++) {
    const line = lines[at]!
    if (line.startsWith(" ") || line.startsWith("\t")) fields.at(-1)!.text += `\r\n${line}`
    else fields.push({ name: line.slice(0, line.indexOf(":")).trim().toLowerCase(), text: line })
  }
  const signature = fields.find(
    (field) => field.name === "dkim-signature" && dkimTags(field.text).a?.toLowerCase() === "rsa-sha256",
  )
  if (!signature) return "no rsa-sha256 signature"
  const tags = dkimTags(signature.text)
  if (tags.v !== "1" || tags.c !== "relaxed/relaxed") return "an unknown version or canonicalization"
  const names = tags.h!.toLowerCase().split(":")
  if (!names.includes("from")) return "From is not signed"

  const bodyHash = createHash("sha256")
    .update(canonicalBody(lines.slice(at + 1)), "latin1")
    .digest("base64")
  if (bodyHash !== tags.bh) return "the body hash does not match"

  const left = [...fields]
  let signed = ""
  for (const name of names) {
    const index = left.findLastIndex((field) => field.name === name)
    if (index >= 0) signed += `${canonicalField(left.splice(index, 1)[0]!)}\r\n`
  }
  const colon = signature.text.indexOf(":") + 1
  const unsigned = signature.text
    .slice(colon)
    .split(";")
    .map((part) => (tagName(part) === "b" ? part.slice(0, part.indexOf("=") + 1) : part))
    .join(";")
  signed += canonicalField({ name: signature.name, text: signature.text.slice(0, colon) + unsigned })

  const record = records[`${tags.s}._domainkey.${tags.d}`]
  if (record === undefined) return "no key record"
  const key = createPublicKey({ key: Buffer.from(record, "base64"), format: "der", type: "spki" })
  return verify("sha256", Buffer.from(signed, "latin1"), key, Buffer.from(tags.b!, "base64"))
    ? "pass"
    : "the signature does not match"
}

const base64 = (bytes: ArrayBuffer): string => Buffer.from(bytes).toString("base64")

/** A key pair as an operator has it: the private key in PKCS #8 PEM and the `p=` of the DNS record. */
export async function dkimKeys(): Promise<{ privateKey: string; record: string }> {
  const pair = (await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair
  const der = base64(await crypto.subtle.exportKey("pkcs8", pair.privateKey))
  return {
    privateKey: `-----BEGIN PRIVATE KEY-----\n${der.match(/.{1,64}/g)!.join("\n")}\n-----END PRIVATE KEY-----\n`,
    record: base64(await crypto.subtle.exportKey("spki", pair.publicKey)),
  }
}
