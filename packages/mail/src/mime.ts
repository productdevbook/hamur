import { isAscii, quotedName } from "./address.ts"
import type { ParsedAddress } from "./types.ts"

const CRLF = "\r\n"
const FOLD_AT = 78
const LINE_LIMIT = 998
/** Each encoded word stays within 75 characters: `=?UTF-8?B?` and `?=` around 60 base64 characters, 45 bytes. */
const WORD_BYTES = 45
const ATTR_CHAR = /[A-Za-z0-9!#$&+\-.^_`|~]/
const encoder = new TextEncoder()

export interface MimeAttachment {
  filename: string
  content: Uint8Array
  contentType: string
  cid?: string
}

export interface MimeInput {
  from: ParsedAddress
  to: ParsedAddress[]
  cc?: ParsedAddress[]
  replyTo?: ParsedAddress
  subject: string
  date: Date
  /** Without `<>`. */
  messageId: string
  html?: string
  text?: string
  attachments?: MimeAttachment[]
  /** Headers of the app, checked by `sendMail`. */
  headers?: Record<string, string>
}

interface Part {
  headers: string[]
  body: string
}

function binary(bytes: Uint8Array): string {
  let out = ""
  for (let at = 0; at < bytes.length; at += 0x8000) out += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
  return out
}

/** Base64 in lines of 76 characters. */
export function base64Lines(bytes: Uint8Array): string {
  const text = btoa(binary(bytes))
  const lines: string[] = []
  for (let at = 0; at < text.length; at += 76) lines.push(text.slice(at, at + 76))
  return lines.join(CRLF)
}

const hex = (byte: number): string => `=${byte.toString(16).toUpperCase().padStart(2, "0")}`

/** RFC 2045 §6.7: UTF-8 quoted-printable, CRLF hard breaks, soft breaks keeping each line within 76 characters. */
export function quotedPrintable(text: string): string {
  const out: string[] = []
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    const bytes = encoder.encode(line)
    const pieces: string[] = []
    bytes.forEach((byte, at) => {
      const last = at === bytes.length - 1
      if ((byte === 0x20 || byte === 0x09) && !last) pieces.push(String.fromCharCode(byte))
      else if (byte >= 33 && byte <= 126 && byte !== 61) pieces.push(String.fromCharCode(byte))
      else pieces.push(hex(byte))
    })
    let current = ""
    pieces.forEach((piece, at) => {
      const fitsLast = at === pieces.length - 1 && current.length + piece.length <= 76
      if (current.length + piece.length > 75 && !fitsLast) {
        out.push(`${current}=`)
        current = ""
      }
      current += piece
    })
    out.push(current)
  }
  return out.join(CRLF)
}

/** RFC 2047 `B` encoded words of at most 45 bytes each, never splitting a character. */
export function encodedWords(text: string): string[] {
  const words: string[] = []
  let chunk: number[] = []
  for (const char of text) {
    const bytes = encoder.encode(char)
    if (chunk.length + bytes.length > WORD_BYTES) {
      words.push(`=?UTF-8?B?${btoa(String.fromCharCode(...chunk))}?=`)
      chunk = []
    }
    chunk.push(...bytes)
  }
  if (chunk.length || !words.length) words.push(`=?UTF-8?B?${btoa(String.fromCharCode(...chunk))}?=`)
  return words
}

/** `Name: tokens`, folded before a token where the line would pass 78 characters. */
function header(name: string, tokens: string[]): string {
  let out = `${name}:`
  let line = out.length
  tokens.forEach((token, at) => {
    if (at > 0 && token !== "" && line + 1 + token.length > FOLD_AT) {
      out += `${CRLF} ${token}`
      line = 1 + token.length
      return
    }
    out += ` ${token}`
    line += 1 + token.length
  })
  return out
}

const fits = (text: string): boolean => text.split(CRLF).every((line) => encoder.encode(line).length <= LINE_LIMIT)

/** Unstructured header text: its words as they are, or encoded words when it is not ASCII or a line would pass 998 octets. */
function textHeader(name: string, value: string): string {
  if (isAscii(value)) {
    const plain = header(name, value.split(" "))
    if (fits(plain)) return plain
  }
  return header(name, encodedWords(value))
}

function nameTokens(name: string): string[] {
  const quoted = quotedName(name)
  if (isAscii(name) && quoted.length <= LINE_LIMIT - 400) return [quoted]
  return encodedWords(name)
}

function addressTokens(addresses: ParsedAddress[]): string[] {
  return addresses.flatMap((address, at) => {
    const comma = at < addresses.length - 1 ? "," : ""
    return address.name ? [...nameTokens(address.name), `<${address.address}>${comma}`] : [`${address.address}${comma}`]
  })
}

/** RFC 5322 §3.3: `Thu, 03 Dec 2026 10:00:00 +0000`. */
export function mailDate(date: Date): string {
  return date.toUTCString().replace(/GMT$/, "+0000")
}

function boundary(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  return `=_hamur_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`
}

function textPart(subtype: "plain" | "html", body: string): Part {
  return {
    headers: [`Content-Type: text/${subtype}; charset=utf-8`, "Content-Transfer-Encoding: quoted-printable"],
    body: quotedPrintable(body),
  }
}

/** RFC 2231 `filename*` with continuations of at most 60 characters, never splitting a `%XX`. */
function filenameParams(filename: string): string[] {
  let encoded = "UTF-8''"
  for (const byte of encoder.encode(filename)) {
    const char = String.fromCharCode(byte)
    encoded += byte < 0x80 && ATTR_CHAR.test(char) ? char : `%${byte.toString(16).toUpperCase().padStart(2, "0")}`
  }
  if (encoded.length <= 60) return [`filename*=${encoded}`]
  const chunks: string[] = []
  let at = 0
  while (at < encoded.length) {
    let end = Math.min(at + 60, encoded.length)
    const percent = encoded.lastIndexOf("%", end - 1)
    if (percent >= at && percent > end - 3 && end < encoded.length) end = percent
    chunks.push(encoded.slice(at, end))
    at = end
  }
  return chunks.map((chunk, index) => `filename*${index}*=${chunk}`)
}

function attachmentPart(attachment: MimeAttachment): Part {
  const disposition = attachment.cid === undefined ? "attachment" : "inline"
  const params = filenameParams(attachment.filename)
  const headers = [
    `Content-Type: ${attachment.contentType}`,
    "Content-Transfer-Encoding: base64",
    `Content-Disposition: ${disposition};${params.map((param) => `${CRLF} ${param}`).join(";")}`,
  ]
  if (attachment.cid !== undefined) headers.push(`Content-ID: <${attachment.cid}>`)
  return { headers, body: base64Lines(attachment.content) }
}

function multipart(subtype: "alternative" | "related" | "mixed", parts: Part[]): Part {
  const mark = boundary()
  const body = parts
    .map((part) => `--${mark}${CRLF}${part.headers.join(CRLF)}${CRLF}${CRLF}${part.body}${CRLF}`)
    .join("")
  return { headers: [`Content-Type: multipart/${subtype};${CRLF} boundary="${mark}"`], body: `${body}--${mark}--` }
}

/** `multipart/alternative` of the text and the HTML, inside `multipart/related` for `cid` attachments, inside `multipart/mixed` for the others. */
export function writeMime(input: MimeInput): string {
  const bodies: Part[] = []
  if (input.text !== undefined) bodies.push(textPart("plain", input.text))
  if (input.html !== undefined) bodies.push(textPart("html", input.html))
  let root: Part = bodies.length === 1 ? bodies[0]! : multipart("alternative", bodies)
  const attachments = input.attachments ?? []
  const inline = attachments.filter((attachment) => attachment.cid !== undefined)
  const attached = attachments.filter((attachment) => attachment.cid === undefined)
  if (inline.length) root = multipart("related", [root, ...inline.map(attachmentPart)])
  if (attached.length) root = multipart("mixed", [root, ...attached.map(attachmentPart)])

  const lines = [header("From", addressTokens([input.from]))]
  if (input.replyTo) lines.push(header("Reply-To", addressTokens([input.replyTo])))
  if (input.to.length) lines.push(header("To", addressTokens(input.to)))
  if (input.cc?.length) lines.push(header("Cc", addressTokens(input.cc)))
  lines.push(
    textHeader("Subject", input.subject),
    `Date: ${mailDate(input.date)}`,
    `Message-ID: <${input.messageId}>`,
    "MIME-Version: 1.0",
  )
  for (const [name, value] of Object.entries(input.headers ?? {})) lines.push(textHeader(name, value))
  lines.push(...root.headers)
  return `${lines.join(CRLF)}${CRLF}${CRLF}${root.body}${CRLF}`
}
