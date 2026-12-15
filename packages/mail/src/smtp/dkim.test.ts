import { expect, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import { dkimKeys, dkimTags, verifyDkim } from "../../test/dkim.ts"
import { outgoing } from "../../test/outgoing.ts"
import { startSmtpServer } from "../../test/smtp-server.ts"
import { writeMime } from "../mime.ts"
import openSmtp from "../transports/smtp.ts"
import type { EnvRef } from "../types.ts"
import { signDkim } from "./dkim.ts"

const { privateKey, record } = await dkimKeys()
const options = { domain: "acme.dev", selector: "mail", privateKey }
const records = { "mail._domainkey.acme.dev": record }
const KEY_ERROR = diagnostic(
  { code: "HAMUR_E6715", message: "mail.dkim.privateKey must be a PKCS #8 RSA private key in PEM" },
  {},
)

const failure = (promise: Promise<unknown>): Promise<string> =>
  promise.then(
    () => "signed",
    (error: Error) => error.message,
  )

const message = (body = "Hi.\r\n", headers = "") =>
  `From: Acme <hello@acme.dev>\r\nTo: ada@x.dev\r\nSubject: s\r\n${headers}\r\n${body}`

/** RFC 8463 appendix A, the message and the rsa record. */
const EXAMPLE = [
  "DKIM-Signature: v=1; a=ed25519-sha256; c=relaxed/relaxed;",
  " d=football.example.com; i=@football.example.com;",
  " q=dns/txt; s=brisbane; t=1528637909; h=from : to :",
  " subject : date : message-id : from : subject : date;",
  " bh=2jUSOH9NhtVGCQWNr9BrIAPreKQjO6Sn7XIkfJVOzv8=;",
  " b=/gCrinpcQOoIfuHNQIbq4pgh9kyIK3AQUdt9OdqQehSwhEIug4D11Bus",
  " Fa3bT3FY5OsU7ZbnKELq+eXdp1Q1Dw==",
  "DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed;",
  " d=football.example.com; i=@football.example.com;",
  " q=dns/txt; s=test; t=1528637909; h=from : to : subject :",
  " date : message-id : from : subject : date;",
  " bh=2jUSOH9NhtVGCQWNr9BrIAPreKQjO6Sn7XIkfJVOzv8=;",
  " b=F45dVWDfMbQDGHJFlXUNB2HKfbCeLRyhDXgFpEL8GwpsRe0IeIixNTe3",
  " DhCVlUrSjV4BwcVcOF6+FF3Zo9Rpo1tFOeS9mPYQTnGdaSGsgeefOsk2Jz",
  " dA+L10TeYt9BgDfQNZtKdN1WO//KgIqXP7OdEFE4LjFYNcUxZQ4FADY+8=",
  "From: Joe SixPack <joe@football.example.com>",
  "To: Suzie Q <suzie@shopping.example.net>",
  "Subject: Is dinner ready?",
  "Date: Fri, 11 Jul 2003 21:00:37 -0700 (PDT)",
  "Message-ID: <20030712040037.46341.5F8J@football.example.com>",
  "",
  "Hi.",
  "",
  "We lost the game.  Are you hungry yet?",
  "",
  "Joe.",
  "",
].join("\r\n")
const EXAMPLE_RECORDS = {
  "test._domainkey.football.example.com":
    "MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDkHlOQoBTzWRiGs5V6NpP3idY6Wk08a5qhdR6wy5bdOKb2jLQiY/J16JYi0Qvx/byYzCNb3W91y3FutACDfzwQ/BC/e/8uBsCR+yz1Lxj+PL6lHvqMKrM3rG4hstT5QjvHO9PzoxZyVYLzBfO2EeC3Ip3G+2kryOTIKT+l/K4w3QIDAQAB",
}

test("the verifier of these tests accepts the signed example of RFC 8463 and refuses it changed", () => {
  expect(verifyDkim(EXAMPLE, EXAMPLE_RECORDS)).toBe("pass")
  expect(verifyDkim(EXAMPLE.replace("hungry", "angry"), EXAMPLE_RECORDS)).toBe("the body hash does not match")
  expect(verifyDkim(EXAMPLE.replace("dinner", "supper"), EXAMPLE_RECORDS)).toBe("the signature does not match")
})

test("mail.dkim signs rsa-sha256, relaxed/relaxed, the headers it lists", async () => {
  const signed = await signDkim(message(), options)
  expect(verifyDkim(signed, records)).toBe("pass")
  const header = signed.slice(0, signed.indexOf("\r\nFrom: "))
  const { b, bh, t, ...tags } = dkimTags(header)
  expect(tags).toEqual({
    v: "1",
    a: "rsa-sha256",
    c: "relaxed/relaxed",
    d: "acme.dev",
    s: "mail",
    h: "from:to:subject:date:message-id:mime-version:content-type",
  })
  expect(header.split("\r\n").every((line) => line.length <= 78)).toBe(true)
  expect(verifyDkim(signed.replace("Subject: s", "Subject: t"), records)).toBe("the signature does not match")
  expect(verifyDkim(signed.replace("To: ada", "To: eve"), records)).toBe("the signature does not match")
  expect(verifyDkim(signed.replace("Hi.", "Ho."), records)).toBe("the body hash does not match")
  expect(verifyDkim(signed.replace("From:", "Date: now\r\nFrom:"), records)).toBe("the signature does not match")
})

test("the bodies and headers canonicalization changes verify", async () => {
  for (const body of ["", "\r\n\r\n", "a", "a \t b  \r\n \r\n\t\r\n", " a\nb\rc\r\n\n", "\r\n a\r\n", "ş \r\n"])
    expect([body, verifyDkim(await signDkim(message(body), options), records)]).toEqual([body, "pass"])
  const headers = "Date:\t a \t b \r\nMESSAGE-ID: <1@x>\r\nContent-Type: multipart/mixed;\r\n\t boundary=x\r\n"
  expect(verifyDkim(await signDkim(message("a", headers), options), records)).toBe("pass")
})

test("what the smtp transport puts on the wire verifies: dot-stuffing, folded headers, no Bcc, and a message that waited", async () => {
  const server = startSmtpServer({ extensions: ["SMTPUTF8"] })
  try {
    const { send } = openSmtp(
      {
        type: "smtp",
        host: "127.0.0.1",
        port: server.port,
        secure: false,
        dkim: { ...options, privateKey: privateKey as unknown as EnvRef },
      },
      { reuse: false },
    )
    const base = {
      from: { name: "Acme, Inc.", address: "hello@acme.dev" },
      subject: `Hoş geldin ${"uzun bir konu ".repeat(12)}`,
      date: new Date(0),
      messageId: "1@acme.dev",
      html: `<p>.${"a".repeat(74)}.b</p>\n.\n..c  \n\n`,
      text: ".\n..\n.d  \n\n\n",
    }
    const to = Array.from({ length: 9 }, (_, at) => ({ name: `Ada ${at}`, address: `ada${at}@example.com` }))
    const raws = [
      writeMime({ ...base, to }),
      writeMime({ ...base, to: [] }),
      writeMime({
        ...base,
        to: [{ address: "zoë@x.dev" }],
        attachments: [{ filename: "a.bin", content: new Uint8Array(5000).fill(7), contentType: "text/plain\n;a=b" }],
      }),
    ]
    const now = Math.floor(Date.now() / 1000)
    for (const raw of raws) await send({ ...outgoing("", "bcc@x.dev"), raw })
    expect(server.messages).toHaveLength(raws.length)
    for (const received of server.messages) {
      expect(verifyDkim(received, records)).toBe("pass")
      expect(received).not.toMatch(/^bcc:/im)
      expect(Number(dkimTags(received.slice(0, received.indexOf("\r\nFrom: "))).t)).toBeGreaterThanOrEqual(now)
    }
  } finally {
    server.stop()
  }
})

test("a key that is not PKCS #8 RSA in PEM fails word for word, without the key and before a connection", async () => {
  const ec = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair
  const der = Buffer.from(await crypto.subtle.exportKey("pkcs8", ec.privateKey)).toString("base64")
  const wrong = [
    "hunter2",
    privateKey.replaceAll("PRIVATE", "RSA PRIVATE"),
    privateKey.replace(/\n.{64}\n/, "\n"),
    `-----BEGIN PRIVATE KEY-----\n${der}\n-----END PRIVATE KEY-----`,
  ]
  for (const key of wrong) {
    const signing = signDkim(message(), { ...options, privateKey: key })
    expect(await failure(signing)).toBe(KEY_ERROR)
    expect(await signing.catch((error: Error) => error.cause)).toBeUndefined()
  }
  const { send } = openSmtp(
    {
      type: "smtp",
      host: "127.0.0.1",
      port: 1,
      secure: false,
      dkim: { ...options, privateKey: "hunter2" as unknown as EnvRef },
    },
    { reuse: false },
  )
  expect(await failure(send(outgoing("hi")))).toBe(KEY_ERROR)
})

test("a key in an env value of one line, its line breaks written \\n, signs", async () => {
  const oneLine = privateKey.replaceAll("\n", "\\n")
  expect(verifyDkim(await signDkim(message(), { ...options, privateKey: oneLine }), records)).toBe("pass")
})
