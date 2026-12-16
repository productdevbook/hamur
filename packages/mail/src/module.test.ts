import { afterEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../../hamur/src/build/build.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { createApp, linkPackages, serveOutput, type FakeApp } from "../../../tests/utils/app.ts"
import { createDevCertificate } from "../../hamur/src/dev/cert.ts"
import { verifyDkim } from "../test/dkim.ts"
import { SMTP_APP, SMTP_DKIM_RECORDS, SMTP_ENV, smtpConfig } from "../test/smtp-app.ts"
import { startSmtpServer } from "../test/smtp-server.ts"
import module from "./index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../hamur/src/config/use.ts"))

const TIMEOUT = 90_000
const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

const SERVER = {
  "server/index.ts": `export { send } from "./send.ts";\n`,
  "server/send.ts": `import { defineHandler } from "hamur/server";
import { sendMail } from "@hamur/mail/server";

export const send = defineHandler({
  route: "/send",
  method: "POST",
  raw: true,
  handler: () =>
    sendMail({ to: "Ada <ada@bücher.example>", subject: "Hoş geldin", html: "<p>Merhaba</p>", text: "Merhaba" }),
});
`,
}

async function appOf(mail: string, files: Record<string, string> = {}, preset = "bun"): Promise<FakeApp> {
  const config = `import mail from "@hamur/mail";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, use: [mail(${mail})], site: { url: "https://acme.dev" } }));`
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files }, config)
  apps.push(app)
  await linkPackages(app.root)
  return app
}

test("the module is named mail", () => {
  expect(module.meta).toEqual({ name: "mail" })
})

describe("built apps", () => {
  for (const runtime of ["bun", "node"] as const) {
    test(
      `on ${runtime}, a test build defaults to the outbox in <buildDir>/mail and sendMail writes the pair`,
      async () => {
        const app = await appOf(`{ from: "Acme <hello@acme.dev>" }`, SERVER, runtime)
        await build(await createContext({ rootDir: app.root }))
        const served = await serveOutput(app.root, runtime)
        try {
          const response = await fetch(`${served.origin}/send`, { method: "POST" })
          const result = (await response.json()) as { id: string; queued: boolean }
          expect(response.status).toBe(200)
          expect(result.queued).toBe(false)
          expect(result.id).toMatch(/@acme\.dev$/)
          const dir = join(app.root, ".hamur/mail")
          const names = await readdir(dir)
          expect(names.map((name) => name.replace(/^.*?Z-/, "")).sort()).toEqual([
            `${result.id}.eml`,
            `${result.id}.json`,
          ])
          const record = await Bun.file(
            join(
              dir,
              names.find((name) => name.endsWith(".json"))!,
            ),
          ).json()
          expect(record).toMatchObject({
            id: result.id,
            from: "Acme <hello@acme.dev>",
            to: ["Ada <ada@xn--bcher-kva.example>"],
            subject: "Hoş geldin",
            html: "<p>Merhaba</p>",
            text: "Merhaba",
          })
          const eml = await Bun.file(
            join(
              dir,
              names.find((name) => name.endsWith(".eml"))!,
            ),
          ).text()
          expect(eml).toContain("To: Ada <ada@xn--bcher-kva.example>\r\n")
          expect(eml).toContain(`Message-ID: <${result.id}>\r\n`)
        } finally {
          await served.stop()
        }
      },
      TIMEOUT,
    )
  }

  for (const runtime of ["bun", "node"] as const) {
    test(
      `on ${runtime}, sendMail goes through smtp with STARTTLS, its credentials and DKIM key read from the env and not built in`,
      async () => {
        const certificate = await createDevCertificate(["localhost"], new Date())
        const smtp = startSmtpServer({ starttls: certificate, auth: "PLAIN" })
        try {
          const app = await createApp(SMTP_APP, smtpConfig(runtime, smtp.port))
          apps.push(app)
          await linkPackages(app.root)
          await app.write("ca.pem", certificate.cert)
          process.env.DKIM_PRIVATE_KEY = SMTP_ENV.DKIM_PRIVATE_KEY
          try {
            await build(await createContext({ rootDir: app.root }))
          } finally {
            delete process.env.DKIM_PRIVATE_KEY
          }
          const keyLine = SMTP_ENV.DKIM_PRIVATE_KEY.split("\n")[5]!
          for (const dir of [".output", ".hamur"]) {
            for (const file of await readdir(join(app.root, dir), { recursive: true, withFileTypes: true })) {
              if (file.isFile())
                expect((await Bun.file(join(file.parentPath, file.name)).text()).includes(keyLine)).toBe(false)
            }
          }
          const served = await serveOutput(app.root, runtime, {
            ...SMTP_ENV,
            NODE_EXTRA_CA_CERTS: join(app.root, "ca.pem"),
          })
          try {
            for (let sent = 0; sent < 2; sent++)
              expect(await (await fetch(`${served.origin}/send`, { method: "POST" })).text()).toBe("sent")
          } finally {
            await served.stop()
          }
          expect(smtp.messages).toHaveLength(2)
          expect(smtp.messages[0]).toContain("Subject: Hi\r\n")
          for (const message of smtp.messages) expect(verifyDkim(message, SMTP_DKIM_RECORDS)).toBe("pass")
          expect(smtp.sessions).toHaveLength(2)
        } finally {
          smtp.stop()
        }
      },
      TIMEOUT,
    )
  }

  test(
    "a wrong option is a build error naming the key",
    async () => {
      const app = await appOf(`{ from: "Acme <hello@acme.dev>", transport: { type: "smtp2" } }`)
      const message = await createContext({ rootDir: app.root })
        .then(build)
        .then(
          () => "",
          (error: Error) => error.message,
        )
      expect(message).toContain(
        'mail.transport.type must be "smtp", "resend", "postmark", "sendgrid", "mailgun", "ses", "cloudflare" or "outbox" (got "smtp2")',
      )
    },
    TIMEOUT,
  )
})
