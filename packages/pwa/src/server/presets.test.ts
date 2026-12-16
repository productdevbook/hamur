import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { build } from "../../../hamur/src/build/build.ts"
import { createContext } from "../../../hamur/src/build/context.ts"
import { createApp, linkPackages, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { PUSH_ROUTES, pushRequest, readSent, RFC, type SentPush } from "../../test/push.ts"
import { generateVapidKeys } from "./index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../hamur/src/config/use.ts"))

const DRIVER = `const mod = await import(process.env.ENTRY);
const out = [];
for (const body of JSON.parse(process.env.BODIES)) {
  const response = await mod.default.fetch(new Request("http://localhost/push", { method: "POST", headers: { "content-type": "application/json" }, body }));
  out.push(await response.json());
}
console.log(JSON.stringify(out));
process.exit(0);`

describe("sendPush in a built app", () => {
  const apps: FakeApp[] = []
  const roots: Record<string, string> = {}
  let vapid: { subject: string; publicKey: string; privateKey: string }
  afterAll(() => Promise.all(apps.map((app) => app.cleanup())))

  beforeAll(async () => {
    vapid = { subject: "https://example.com/contact", ...(await generateVapidKeys()) }
    for (const preset of ["bun", "node"]) {
      const app = await createApp(
        PUSH_ROUTES,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)} }));`,
      )
      apps.push(app)
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      await writeFile(join(app.root, "driver.mjs"), DRIVER)
      roots[preset] = app.root
    }
  }, 180_000)

  async function drive(runtime: "bun" | "node", bodies: string[]): Promise<SentPush[]> {
    const root = roots[runtime]!
    const env = {
      ...process.env,
      ENTRY: pathToFileURL(join(root, ".output/server/index.mjs")).href,
      BODIES: JSON.stringify(bodies),
    }
    const child = track(
      Bun.spawn([runtime, join(root, "driver.mjs")], { cwd: root, env, stdout: "pipe", stderr: "pipe" }),
    )
    const [code, stdout, stderr] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ])
    if (code !== 0) throw new Error(`${runtime} driver exited ${code}:\n${stderr}`)
    return JSON.parse(stdout.trim().split("\n").at(-1)!)
  }

  for (const runtime of ["bun", "node"] as const) {
    test(`on ${runtime}: the push service gets the RFC 8291 body, the VAPID JWT and the headers; 410 is gone`, async () => {
      const [created, gone] = await drive(runtime, [pushRequest(vapid, 201), pushRequest(vapid, 410)])
      for (const [sent, result] of [
        [created!, { status: 201, gone: false }],
        [gone!, { status: 410, gone: true }],
      ] as const) {
        const read = await readSent(sent)
        expect(read).toMatchObject({
          result,
          url: RFC.endpoint,
          method: "POST",
          headers: { ttl: "60", urgency: "high", topic: "news", "content-encoding": "aes128gcm" },
          vapid: {
            k: vapid.publicKey,
            verified: true,
            header: { alg: "ES256" },
            claims: { aud: "https://push.example.net", sub: vapid.subject },
          },
          decrypted: RFC.plaintext,
          bytes: 144,
        })
      }
    }, 60_000)
  }
})
