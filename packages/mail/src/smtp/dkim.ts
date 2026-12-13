import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E6715 } from "hamur/diagnostics/mail/HAMUR_E6715"
import { base64Lines } from "../mime.ts"
import { messageText } from "./client.ts"

const SIGNED = ["from", "to", "subject", "date", "message-id", "mime-version", "content-type"]
const PEM = /^\s*-----BEGIN PRIVATE KEY-----([A-Za-z0-9+/=\s]+)-----END PRIVATE KEY-----\s*$/
const ALGORITHM = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }
const encoder = new TextEncoder()

export interface DkimOptions {
  domain: string
  selector: string
  /** PKCS #8 PEM; its line breaks may be written `\n`, as in an env value of one line. */
  privateKey: string
}

async function importKey(pem: string): Promise<CryptoKey> {
  try {
    const der = Uint8Array.from(atob(PEM.exec(pem.replace(/\\n/g, "\n"))![1]!.replace(/\s+/g, "")), (char) =>
      char.charCodeAt(0),
    )
    return await crypto.subtle.importKey("pkcs8", der, ALGORITHM, false, ["sign"])
  } catch {
    throw new DiagnosticError(HAMUR_E6715, {})
  }
}

/** RFC 6376 §3.4.2, without the line end. */
function relaxedHeader(field: string): string {
  const colon = field.indexOf(":")
  const value = field
    .slice(colon + 1)
    .replace(/\r\n/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/^ | $/g, "")
  return `${field.slice(0, colon).toLowerCase()}:${value}`
}

/** RFC 6376 §3.4.4. */
function relaxedBody(body: string): string {
  const text = body.replace(/[ \t]+/g, " ").replace(/ \r\n/g, "\r\n")
  let end = text.length
  while (text.endsWith("\r\n", end)) end -= 2
  return end === 0 ? "" : `${text.slice(0, end)}\r\n`
}

/** The message with its `DKIM-Signature` header (RFC 6376) first, every line end a CRLF as the SMTP client sends it. */
export async function signDkim(raw: string, options: DkimOptions): Promise<string> {
  const key = await importKey(options.privateKey)
  const text = messageText(raw)
  const split = text.indexOf("\r\n\r\n")
  const fields = text.slice(0, split).split(/\r\n(?![ \t])/)
  const bodyHash = await crypto.subtle.digest("SHA-256", encoder.encode(relaxedBody(text.slice(split + 4))))
  const unsigned = [
    "DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed;",
    `d=${options.domain};`,
    `s=${options.selector}; t=${Math.floor(Date.now() / 1000)};`,
    `h=${SIGNED.join(":")};`,
    `bh=${base64Lines(new Uint8Array(bodyHash))};`,
    "b=",
  ].join("\r\n ")
  const signed = SIGNED.flatMap((name) => {
    const field = fields.find((item) => item.toLowerCase().startsWith(`${name}:`))
    return field === undefined ? [] : [`${relaxedHeader(field)}\r\n`]
  })
  const signature = await crypto.subtle.sign(
    ALGORITHM,
    key,
    encoder.encode(`${signed.join("")}${relaxedHeader(unsigned)}`),
  )
  const value = base64Lines(new Uint8Array(signature)).replaceAll("\r\n", "\r\n ")
  return `${unsigned}\r\n ${value}\r\n${text}`
}
