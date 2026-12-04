import { describe, expect, test } from "bun:test"
import { parseAddress } from "./address.ts"
import { encodedWords, mailDate, quotedPrintable, writeMime, type MimeInput } from "./mime.ts"

interface Entity {
  headers: Array<[string, string]>
  body: string
}

const decoder = new TextDecoder()

function bytesOfBinary(text: string): Uint8Array {
  return Uint8Array.from(text, (char) => char.charCodeAt(0))
}

/** RFC 2047: `B` words decoded, the white space between two adjacent words dropped. */
function decodeWords(value: string): string {
  return value
    .replace(/(\?=)\s+(=\?)/g, "$1$2")
    .replace(/=\?UTF-8\?B\?([^?]*)\?=/gi, (_, data: string) => decoder.decode(bytesOfBinary(atob(data))))
}

function parseEntity(text: string): Entity {
  const split = text.indexOf("\r\n\r\n")
  const head = text.slice(0, split)
  const headers: Array<[string, string]> = []
  for (const line of head.split("\r\n")) {
    if (/^[ \t]/.test(line)) headers[headers.length - 1]![1] += line
    else {
      const colon = line.indexOf(":")
      headers.push([line.slice(0, colon).toLowerCase(), line.slice(colon + 1).trim()])
    }
  }
  return { headers, body: text.slice(split + 4) }
}

const headerOf = (entity: Entity, name: string): string | undefined => entity.headers.find(([key]) => key === name)?.[1]

function params(value: string): Map<string, string> {
  const map = new Map<string, string>()
  for (const part of value.split(";").slice(1)) {
    const at = part.indexOf("=")
    map.set(
      part.slice(0, at).trim().toLowerCase(),
      part
        .slice(at + 1)
        .trim()
        .replace(/^"|"$/g, ""),
    )
  }
  return map
}

function children(entity: Entity): Entity[] {
  const mark = params(headerOf(entity, "content-type")!).get("boundary")!
  const sections = entity.body.split(`--${mark}`)
  expect(sections.at(-1)).toMatch(/^--(?:\r\n)?$/)
  return sections.slice(1, -1).map((section) => {
    expect(section.startsWith("\r\n")).toBe(true)
    expect(section.endsWith("\r\n")).toBe(true)
    return parseEntity(section.slice(2, -2))
  })
}

function decodeQuotedPrintable(body: string): string {
  const joined = body.replace(/=\r\n/g, "")
  const bytes: number[] = []
  for (let at = 0; at < joined.length; at++) {
    if (joined[at] === "=") {
      bytes.push(Number.parseInt(joined.slice(at + 1, at + 3), 16))
      at += 2
    } else bytes.push(joined.charCodeAt(at))
  }
  return decoder.decode(new Uint8Array(bytes)).replace(/\r\n/g, "\n")
}

const decodeBase64 = (body: string): Uint8Array => bytesOfBinary(atob(body.replace(/\r\n/g, "")))

function filenameOf(disposition: string): string {
  const map = params(disposition)
  const value =
    map.get("filename*") ??
    [...map.entries()]
      .filter(([key]) => /^filename\*\d+\*$/.test(key))
      .sort(([a], [b]) => Number(a.slice(9, -1)) - Number(b.slice(9, -1)))
      .map(([, part]) => part)
      .join("")
  expect(value.startsWith("UTF-8''")).toBe(true)
  return decodeURIComponent(value.slice(7))
}

const address = (text: string) => parseAddress(text)!

function input(overrides: Partial<MimeInput> = {}): MimeInput {
  return {
    from: address("Acme <hello@acme.dev>"),
    to: [address("ada@x.dev")],
    subject: "Welcome to Acme",
    date: new Date("2026-12-03T10:04:05Z"),
    messageId: "7f3c@acme.dev",
    html: "<p>Hello</p>",
    text: "Hello",
    ...overrides,
  }
}

function linesOf(raw: string): string[] {
  expect(raw.endsWith("\r\n")).toBe(true)
  expect(/[\r\n]/.test(raw.replace(/\r\n/g, ""))).toBe(false)
  return raw.slice(0, -2).split("\r\n")
}

describe("writeMime", () => {
  test("the top headers, CRLF ends, and no line over 998 octets", () => {
    const raw = writeMime(input({ cc: [address("Grace <grace@x.dev>")], replyTo: address("help@acme.dev") }))
    const lines = linesOf(raw)
    const encoder = new TextEncoder()
    expect(lines.every((line) => encoder.encode(line).length <= 998)).toBe(true)
    const top = parseEntity(raw)
    expect(top.headers.slice(0, 8).map(([name]) => name)).toEqual([
      "from",
      "reply-to",
      "to",
      "cc",
      "subject",
      "date",
      "message-id",
      "mime-version",
    ])
    expect(headerOf(top, "from")).toBe("Acme <hello@acme.dev>")
    expect(headerOf(top, "cc")).toBe("Grace <grace@x.dev>")
    expect(headerOf(top, "date")).toBe("Thu, 03 Dec 2026 10:04:05 +0000")
    expect(headerOf(top, "message-id")).toBe("<7f3c@acme.dev>")
    expect(headerOf(top, "mime-version")).toBe("1.0")
    expect(headerOf(top, "bcc")).toBeUndefined()
  })

  test("text and HTML make a multipart/alternative of two quoted-printable UTF-8 parts", () => {
    const top = parseEntity(writeMime(input({ text: "Merhaba Zoë", html: "<p>Merhaba Zoë</p>" })))
    expect(headerOf(top, "content-type")).toStartWith("multipart/alternative;")
    const [plain, html] = children(top)
    expect(headerOf(plain!, "content-type")).toBe("text/plain; charset=utf-8")
    expect(headerOf(html!, "content-type")).toBe("text/html; charset=utf-8")
    expect(headerOf(plain!, "content-transfer-encoding")).toBe("quoted-printable")
    expect(decodeQuotedPrintable(plain!.body)).toBe("Merhaba Zoë")
    expect(decodeQuotedPrintable(html!.body)).toBe("<p>Merhaba Zoë</p>")
  })

  test("HTML alone is one text/html part", () => {
    const top = parseEntity(writeMime(input({ text: undefined })))
    expect(headerOf(top, "content-type")).toBe("text/html; charset=utf-8")
    expect(top.body.endsWith("\r\n")).toBe(true)
    expect(decodeQuotedPrintable(top.body.slice(0, -2))).toBe("<p>Hello</p>")
  })

  test("a cid attachment nests the alternative in multipart/related, another in multipart/mixed", () => {
    const logo = new Uint8Array(300).map((_, at) => at % 256)
    const report = new TextEncoder().encode("a,b\n1,2\n".repeat(40))
    const raw = writeMime(
      input({
        attachments: [
          { filename: "report.csv", content: report, contentType: "text/csv" },
          { filename: "logo.png", content: logo, contentType: "image/png", cid: "logo" },
        ],
      }),
    )
    const top = parseEntity(raw)
    expect(headerOf(top, "content-type")).toStartWith("multipart/mixed;")
    const [related, attached] = children(top)
    expect(headerOf(related!, "content-type")).toStartWith("multipart/related;")
    const [alternative, inline] = children(related!)
    expect(headerOf(alternative!, "content-type")).toStartWith("multipart/alternative;")
    expect(children(alternative!).map((part) => headerOf(part, "content-type"))).toEqual([
      "text/plain; charset=utf-8",
      "text/html; charset=utf-8",
    ])
    expect(headerOf(inline!, "content-id")).toBe("<logo>")
    expect(headerOf(inline!, "content-disposition")!.split(";")[0]).toBe("inline")
    expect(decodeBase64(inline!.body)).toEqual(logo)
    expect(headerOf(attached!, "content-type")).toBe("text/csv")
    expect(headerOf(attached!, "content-transfer-encoding")).toBe("base64")
    expect(headerOf(attached!, "content-disposition")!.split(";")[0]).toBe("attachment")
    expect(filenameOf(headerOf(attached!, "content-disposition")!)).toBe("report.csv")
    expect(decodeBase64(attached!.body)).toEqual(report)
    for (const line of attached!.body.split("\r\n")) expect(line.length).toBeLessThanOrEqual(76)
    expect(attached!.body.split("\r\n")[0]!.length).toBe(76)

    const marks = [top, related!, alternative!].map((entity) =>
      params(headerOf(entity, "content-type")!).get("boundary")!,
    )
    expect(new Set(marks).size).toBe(3)
    for (const mark of marks) expect(raw.split(`--${mark}--`).length).toBe(2)
  })

  test("a non-ASCII filename is written as RFC 2231 filename*, with continuations when long", () => {
    const short = parseEntity(
      writeMime(
        input({
          attachments: [{ filename: "résumé.pdf", content: new Uint8Array(1), contentType: "application/pdf" }],
        }),
      ),
    )
    const [, part] = children(short)
    expect(headerOf(part!, "content-disposition")).toBe("attachment; filename*=UTF-8''r%C3%A9sum%C3%A9.pdf")
    const name = `${"çok uzun bir dosya adı ".repeat(8)}.txt`
    const long = parseEntity(
      writeMime(input({ attachments: [{ filename: name, content: new Uint8Array(1), contentType: "text/plain" }] })),
    )
    const [, longPart] = children(long)
    expect(headerOf(longPart!, "content-disposition")).toContain("filename*0*=UTF-8''")
    expect(filenameOf(headerOf(longPart!, "content-disposition")!)).toBe(name)
  })

  test("non-ASCII header text is written as encoded words of at most 75 characters", () => {
    const subject = "Hoş geldin Zoë — şifreni sıfırlamak için bağlantıya tıkla, bağlantı bir saat geçerli"
    const raw = writeMime(input({ subject, from: address('"Şükrü Ağaoğlu" <sukru@acme.dev>') }))
    const top = parseEntity(raw)
    const header = headerOf(top, "subject")!
    const words = header.split(/\s+/)
    expect(words.length).toBeGreaterThan(1)
    for (const word of words) {
      expect(word).toMatch(/^=\?UTF-8\?B\?[A-Za-z0-9+/=]*\?=$/)
      expect(word.length).toBeLessThanOrEqual(75)
    }
    expect(decodeWords(header)).toBe(subject)
    expect(decodeWords(headerOf(top, "from")!)).toBe("Şükrü Ağaoğlu <sukru@acme.dev>")
    expect(linesOf(raw).every((line) => /^[\x20-\x7e]*$/.test(line))).toBe(true)
  })

  test("encodedWords never splits a character", () => {
    const text = "🙂".repeat(30)
    const words = encodedWords(text)
    for (const word of words)
      expect(() =>
        new TextDecoder("utf-8", { fatal: true }).decode(bytesOfBinary(atob(word.slice(10, -2)))),
      ).not.toThrow()
    expect(decodeWords(words.join(" "))).toBe(text)
  })

  test("an IDNA domain is written in its ASCII form", () => {
    const top = parseEntity(writeMime(input({ to: [address("Ada <ada@bücher.example>")] })))
    expect(headerOf(top, "to")).toBe("Ada <ada@xn--bcher-kva.example>")
  })

  test("a long ASCII header folds at spaces, and a word over 998 octets becomes encoded words", () => {
    const subject = Array.from({ length: 40 }, (_, at) => `word${at}`).join(" ")
    const raw = writeMime(input({ subject, headers: { "X-Token": "t".repeat(2000) } }))
    const lines = linesOf(raw)
    expect(lines.every((line) => line.length <= 998)).toBe(true)
    const top = parseEntity(raw)
    expect(headerOf(top, "subject")).toBe(subject)
    expect(
      lines
        .filter((line) => line.startsWith("Subject:") || line.startsWith(" word"))
        .every((line) => line.length <= 78),
    ).toBe(true)
    expect(decodeWords(headerOf(top, "x-token")!)).toBe("t".repeat(2000))
  })

  test("a long recipient list folds between addresses", () => {
    const to = Array.from({ length: 30 }, (_, at) => address(`User ${at} <user${at}@example.com>`))
    const top = parseEntity(writeMime(input({ to })))
    expect(
      headerOf(top, "to")!
        .split(",")
        .map((item) => item.trim()),
    ).toEqual(to.map((item) => `${item.name} <${item.address}>`))
  })
})

describe("quotedPrintable", () => {
  test("lines stay within 76 characters and decode back, trailing white space and = included", () => {
    const text = `${"Ünïcödé = tëxt, ".repeat(30)} \nsecond line\t\n\nlast`
    const encoded = quotedPrintable(text)
    const lines = encoded.split("\r\n")
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(76)
    expect(lines.some((line) => line.endsWith("=20"))).toBe(true)
    expect(lines.some((line) => line.endsWith("=09"))).toBe(true)
    expect(encoded).not.toMatch(/=(?![0-9A-F]{2}|\r\n|$)/m)
    expect(decodeQuotedPrintable(encoded)).toBe(text)
  })

  test("CR, LF and CRLF all become CRLF", () => {
    expect(quotedPrintable("a\rb\nc\r\nd")).toBe("a\r\nb\r\nc\r\nd")
  })
})

test("mailDate writes RFC 5322's date with +0000", () => {
  expect(mailDate(new Date("2026-01-05T03:04:05Z"))).toBe("Mon, 05 Jan 2026 03:04:05 +0000")
})
