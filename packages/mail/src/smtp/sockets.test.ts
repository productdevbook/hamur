import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createDevCertificate } from "../../../hamur/src/dev/cert.ts"
import { track } from "../../../../tests/utils/processes.ts"
import type { DriverInput } from "../../test/smtp-driver.ts"
import { startSmtpServer, type SmtpServer, type SmtpServerOptions } from "../../test/smtp-server.ts"
import { workersConnect } from "./sockets.ts"

const TIMEOUT = 30_000
const DRIVER = join(import.meta.dir, "../../test/smtp-driver.ts")
const credentials = { user: "ada", password: "s3cret" }
let dir: string
let certificate: { key: string; cert: string }
let other: { key: string; cert: string }
const servers: SmtpServer[] = []

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-smtp-"))
  certificate = await createDevCertificate(["127.0.0.1"], new Date())
  other = await createDevCertificate(["smtp.example.com"], new Date())
  await Bun.write(join(dir, "trusted.pem"), certificate.cert)
  await Bun.write(join(dir, "other.pem"), other.cert)
  const built = await Bun.build({
    entrypoints: [DRIVER],
    outdir: dir,
    target: "node",
    naming: "driver.mjs",
  })
  expect(built.success).toBe(true)
})

afterEach(() => {
  for (const server of servers.splice(0)) server.stop()
})

afterAll(() => rm(dir, { recursive: true, force: true }))

function serve(options: SmtpServerOptions): SmtpServer {
  const server = startSmtpServer(options)
  servers.push(server)
  return server
}

for (const runtime of ["bun", "node"] as const) {
  describe(`smtp on ${runtime}`, () => {
    async function drive(
      server: SmtpServer,
      secure: "tls" | "starttls",
      input: Pick<DriverInput, "bodies" | "credentials">,
      trusted = "trusted.pem",
    ): Promise<string[]> {
      const driver: DriverInput = { options: { host: "127.0.0.1", port: server.port, secure, reuse: true }, ...input }
      const { NODE_EXTRA_CA_CERTS: _, ...env } = process.env
      const child = track(
        Bun.spawn([runtime, runtime === "bun" ? DRIVER : join(dir, "driver.mjs")], {
          env: {
            ...env,
            SMTP_DRIVER: JSON.stringify(driver),
            ...(trusted ? { NODE_EXTRA_CA_CERTS: join(dir, trusted) } : {}),
          },
          stdout: "pipe",
          stderr: "pipe",
        }),
      )
      const [out, err, code] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited,
      ])
      if (code !== 0) throw new Error(`${runtime} exited with ${code}:\n${err}`)
      return JSON.parse(out) as string[]
    }

    test(
      "STARTTLS with AUTH PLAIN: what came before the handshake is dropped, EHLO goes again, one connection is reused",
      async () => {
        const server = serve({ starttls: certificate, auth: "PLAIN", injected: "250 injected" })
        expect(await drive(server, "starttls", { credentials, bodies: [".dot\r\n.", "two"] })).toEqual(["sent", "sent"])
        expect(server.messages).toEqual(["Subject: s\r\n\r\n.dot\r\n.\r\n", "Subject: s\r\n\r\ntwo\r\n"])
        expect(server.sessions).toHaveLength(2)
        expect(server.sessions[0]).toEqual(["EHLO acme.dev", "STARTTLS"])
        expect(server.sessions[1]!.map((line) => line.split(" ", 1)[0])).toEqual([
          ...["EHLO", "AUTH", "MAIL", "RCPT", "DATA"],
          ...["RSET", "MAIL", "RCPT", "DATA"],
        ])
      },
      TIMEOUT,
    )

    test(
      "implicit TLS with AUTH LOGIN, and a 550 fails with the server's text",
      async () => {
        const server = serve({
          tls: certificate,
          auth: "LOGIN",
          answers: { RCPT: "550 5.1.1 Recipient address rejected" },
        })
        expect(await drive(server, "tls", { credentials, bodies: ["one", "two"] })).toEqual([
          "550 5.1.1 Recipient address rejected",
          "sent",
        ])
        expect(server.messages).toEqual(["Subject: s\r\n\r\ntwo\r\n"])
      },
      TIMEOUT,
    )

    test(
      "a certificate that is not trusted, or is another host's, gets no command after the handshake",
      async () => {
        for (const [cert, trusted] of [
          [certificate, ""],
          [other, "other.pem"],
        ] as const) {
          for (const secure of ["tls", "starttls"] as const) {
            const server = serve({ ...(secure === "tls" ? { tls: cert } : { starttls: cert }), auth: "PLAIN" })
            const [result] = await drive(server, secure, { credentials, bodies: ["one"] }, trusted)
            expect(result).not.toBe("sent")
            expect(server.sessions.flat()).toEqual(secure === "tls" ? [] : ["EHLO acme.dev", "STARTTLS"])
          }
        }
      },
      TIMEOUT,
    )
  })
}

test("on Workers a connection that fails to open is closed and leaves no abort listener", async () => {
  let closed = 0
  const connect = workersConnect(() => ({
    readable: new ReadableStream<Uint8Array>(),
    writable: new WritableStream<Uint8Array>(),
    opened: Promise.reject(new Error("refused")),
    closed: Promise.resolve(),
    close: async () => void closed++,
    startTls: () => {
      throw new Error("not called")
    },
  }))
  const abort = new AbortController()
  await expect(connect({ host: "smtp.test", port: 587 }, abort.signal)).rejects.toThrow("refused")
  abort.abort()
  expect(closed).toBe(1)
})
