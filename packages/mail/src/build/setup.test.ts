import { expect, test } from "bun:test"
import { diagnostic } from "hamur/kit"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { checkBuild, chooseTransport, declaredSendEmailBindings, dkimWarning } from "./setup.ts"

const run = { dev: false, test: false, rootDir: "/app", buildDir: "/app/.hamur" }

const thrown = (fn: () => unknown): string => {
  try {
    fn()
    return ""
  } catch (error) {
    return (error as Error).message
  }
}

test("hamur dev and tests default to the outbox in <buildDir>/mail; a build keeps what is set", () => {
  expect(chooseTransport(undefined, { ...run, dev: true })).toEqual({ type: "outbox", dir: join("/app/.hamur/mail") })
  expect(chooseTransport(undefined, { ...run, test: true })).toEqual({ type: "outbox", dir: join("/app/.hamur/mail") })
  expect(chooseTransport(undefined, run)).toBeUndefined()
  expect(chooseTransport({ type: "outbox", dir: ".data/mail" }, run)).toEqual({
    type: "outbox",
    dir: resolve("/app/.data/mail"),
  })
  const smtp = { type: "smtp" as const, host: "smtp.example.com" }
  expect(chooseTransport(smtp, { ...run, dev: true })).toBe(smtp)
})

test("a build by setup uses the outbox in <buildDir>/mail whatever the config says", () => {
  const run = {
    dev: false,
    test: true,
    setup: true,
    rootDir: "/app",
    buildDir: "/app/node_modules/.cache/hamur-test-app-x/.hamur",
  }
  const expected = { type: "outbox" as const, dir: join("/app/node_modules/.cache/hamur-test-app-x/.hamur/mail") }
  expect(chooseTransport({ type: "smtp", host: "smtp.example.com" }, run)).toEqual(expected)
  expect(chooseTransport({ type: "outbox", dir: ".data/mail" }, run)).toEqual(expected)
  expect(chooseTransport(undefined, run)).toEqual(expected)
})

test("the build errors and the warning, word for word", () => {
  expect(thrown(() => checkBuild(undefined, "node", "https://acme.dev"))).toBe(
    diagnostic(
      {
        code: "HAMUR_E6702",
        message: "@hamur/mail needs mail.transport on the node preset; outbox is for hamur dev and tests",
      },
      {},
    ),
  )
  expect(thrown(() => checkBuild({ type: "resend", apiKey: { "~env": "RESEND" } }, "node", undefined))).toBe(
    diagnostic({ code: "HAMUR_E6703", message: "@hamur/mail needs site.url: a mail holds absolute links" }, {}),
  )
  expect(checkBuild({ type: "outbox", dir: "/app/.hamur/mail" }, "bun", "https://acme.dev")).toBe(
    diagnostic(
      {
        code: "HAMUR_W6704",
        message: "mail.transport is outbox in a build: messages are written to /app/.hamur/mail and never sent",
      },
      {},
    ),
  )
  expect(checkBuild({ type: "resend", apiKey: { "~env": "RESEND" } }, "node", "https://acme.dev")).toBeUndefined()
})

test("the build checks for the cloudflare preset, word for word", () => {
  const smtp = { type: "smtp" as const, host: "smtp.example.com" }
  const site = "https://acme.dev"
  expect(thrown(() => checkBuild({ ...smtp, port: 25 }, "cloudflare", site))).toBe(
    diagnostic(
      {
        code: "HAMUR_E6705",
        message: "mail.transport smtp on the cloudflare preset uses ports 465 or 587; Workers refuse port 25 (got 25)",
      },
      {},
    ),
  )
  expect(thrown(() => checkBuild({ type: "outbox", dir: "/app/.hamur/mail" }, "cloudflare", site))).toBe(
    diagnostic(
      { code: "HAMUR_E6706", message: "mail.transport outbox writes files, which the cloudflare preset has none of" },
      {},
    ),
  )
  for (const port of [undefined, 465, 587]) expect(checkBuild({ ...smtp, port }, "cloudflare", site)).toBeUndefined()
  expect(checkBuild({ ...smtp, port: 25 }, "node", site)).toBeUndefined()
})

test("the build errors of the cloudflare transport, word for word", () => {
  const site = "https://acme.dev"
  const transport = { type: "cloudflare" as const, binding: "EMAIL" }
  expect(thrown(() => checkBuild(transport, "node", site, ["EMAIL"]))).toBe(
    diagnostic(
      { code: "HAMUR_E6708", message: 'mail.transport cloudflare runs on the cloudflare preset only (got "node")' },
      {},
    ),
  )
  expect(thrown(() => checkBuild(transport, "cloudflare", site, ["OTHER"]))).toBe(
    diagnostic(
      {
        code: "HAMUR_E6709",
        message:
          'mail.transport.binding "EMAIL" is not a send_email binding of the app\'s wrangler config; add send_email: [{{ name: "EMAIL" }}]',
      },
      {},
    ),
  )
  expect(thrown(() => checkBuild(transport, "cloudflare", site))).toContain("HAMUR_E6709")
  expect(checkBuild(transport, "cloudflare", site, ["EMAIL"])).toBeUndefined()
})

test("declaredSendEmailBindings reads send_email of the wrangler config, with the chosen environment over the top level", async () => {
  const dir = await mkdtemp(join(tmpdir(), "mail-wrangler-"))
  try {
    expect(await declaredSendEmailBindings(dir, undefined)).toEqual([])
    await writeFile(
      join(dir, "wrangler.jsonc"),
      `{ // top level\n "send_email": [{ "name": "EMAIL" }], "env": { "staging": { "send_email": [{ "name": "STAGING" }, { "destination_address": "x" }] } } }`,
    )
    expect(await declaredSendEmailBindings(dir, undefined)).toEqual(["EMAIL"])
    expect(await declaredSendEmailBindings(dir, "staging")).toEqual(["STAGING"])
    expect(await declaredSendEmailBindings(dir, "missing")).toEqual(["EMAIL"])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("mail.dkim with another transport than smtp warns, word for word", () => {
  const dkim = { domain: "acme.dev", selector: "mail", privateKey: { "~env": "DKIM" } }
  const warning = diagnostic({ code: "HAMUR_W6710", message: "mail.dkim is read by the smtp transport only" }, {})
  expect(dkimWarning(dkim, { type: "resend", apiKey: { "~env": "RESEND" } })).toBe(warning)
  expect(dkimWarning(dkim, { type: "cloudflare", binding: "EMAIL" })).toBe(warning)
  expect(dkimWarning(dkim, { type: "smtp", host: "smtp.example.com" })).toBeUndefined()
  expect(dkimWarning(undefined, { type: "cloudflare", binding: "EMAIL" })).toBeUndefined()
})
