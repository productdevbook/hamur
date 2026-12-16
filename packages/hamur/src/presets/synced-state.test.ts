import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { createApp, linkPackages, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import {
  SYNCED_APP,
  SYNCED_CONFIG,
  syncedCases,
  syncedClient,
  syncedFullCase,
} from "../../../../tests/utils/synced-state.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const TIMEOUT = 60_000
const NO_HOOK = "server.syncedState has no syncedState:access hook: every client may read and write every room"
const apps: FakeApp[] = []

afterAll(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

async function built(files: Record<string, string>, config: string): Promise<FakeApp> {
  const app = await createApp(files, config)
  apps.push(app)
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  return app
}

const logged = (served: ServedOutput) =>
  served
    .output()
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => (JSON.parse(line) as { msg: string }).msg)

for (const runtime of ["bun", "node"] as const) {
  describe(`server.syncedState on ${runtime}`, () => {
    let app: FakeApp
    let served: ServedOutput | undefined
    const url = () => `${served!.origin.replace("http", "ws")}/_hamur/synced`

    beforeAll(async () => {
      app = await built(
        SYNCED_APP,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${runtime}", server: { syncedState: ${SYNCED_CONFIG} } }));`,
      )
      served = await serveOutput(app.root, runtime)
    }, TIMEOUT)

    afterAll(async () => {
      await served?.stop()
    })

    for (const [name, run] of [...syncedCases(url), syncedFullCase(url)]) test(name, run, 30_000)

    test("with an access hook nothing warns; a plain request gets 426", async () => {
      const plain = await fetch(`${served!.origin}/_hamur/synced`)
      expect(plain.status).toBe(426)
      await plain.body?.cancel()
      await Bun.sleep(50)
      expect(logged(served!)).not.toContain(diagnostic("HAMUR_W2036", NO_HOOK))
    })

    test(
      "with server.syncedState false the path answers 404",
      async () => {
        const off = await built(
          SYNCED_APP,
          `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${runtime}" }));`,
        )
        const offServed = await serveOutput(off.root, runtime)
        try {
          const answer = await fetch(`${offServed.origin}/_hamur/synced`)
          expect(answer.status).toBe(404)
          await answer.body?.cancel()
          await expect(syncedClient(`${offServed.origin.replace("http", "ws")}/_hamur/synced`).opened).rejects.toThrow(
            "no socket",
          )
        } finally {
          await offServed.stop()
        }
      },
      TIMEOUT,
    )
  })
}

test(
  "without a syncedState:access listener the first socket logs the warning once, on the route of path",
  async () => {
    const app = await built(
      { "app/pages/index.ts": `export default () => "home";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", server: { syncedState: { path: "/sync" } } }));`,
    )
    const served = await serveOutput(app.root, "bun")
    try {
      for (let i = 0; i < 2; i++) {
        const client = syncedClient(`${served.origin.replace("http", "ws")}/sync`)
        await client.opened
        client.send({ t: "sub", room: "r", key: "k" })
        expect(await client.next()).toEqual({ t: "val", room: "r", key: "k" })
        client.close()
      }
      await Bun.sleep(50)
      expect(logged(served).filter((message) => message === diagnostic("HAMUR_W2036", NO_HOOK))).toHaveLength(1)
      const moved = await fetch(`${served.origin}/_hamur/synced`)
      expect(moved.status).toBe(404)
      await moved.body?.cancel()
    } finally {
      await served.stop()
    }
  },
  TIMEOUT,
)

test(
  "the load errors of server.syncedState, and the build error of a preset without sockets",
  async () => {
    const failure = async (config: string) => {
      const app = await createApp({ "app/pages/index.ts": `export default () => "home";` }, config)
      apps.push(app)
      return createContext({ rootDir: app.root })
        .then(build)
        .then(
          () => "",
          (error: Error) => error.message,
        )
    }
    expect(
      await failure(
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", server: { syncedState: { path: "sync" } } }));`,
      ),
    ).toContain('server.syncedState.path must start with "/"')
    for (const key of ["maxKeys", "maxSubscriptions"]) {
      for (const value of ["0", "1.5", '"10"'])
        expect(
          await failure(
            `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", server: { syncedState: { ${key}: ${value} } } }));`,
          ),
        ).toContain(`server.syncedState.${key} must be a positive integer`)
    }
    expect(
      await failure(
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "netlify", server: { syncedState: true } }));`,
      ),
    ).toContain(
      'server.syncedState needs WebSockets, which the "netlify" preset cannot run (it runs on: bun, node, cloudflare)',
    )
    expect(
      await failure(
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", cloudflare: { websocket: "worker" }, server: { syncedState: true } }));`,
      ),
    ).toContain(
      'server.syncedState needs cloudflare.websocket: "durable": with "worker" each isolate would keep its own values',
    )
  },
  TIMEOUT,
)
