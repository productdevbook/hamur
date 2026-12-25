import { join } from "node:path"
import { afterEach, expect, test } from "bun:test"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { createContext } from "./context.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const PAGE = { "app/pages/index.ts": `export default () => "home";` }
const REMOVED = "the app config was removed; move its keys under runtimeConfig.public in hamur.config.ts"

async function app(files: Record<string, string>, config?: string): Promise<FakeApp> {
  const made = await createApp({ ...PAGE, ...files }, config)
  apps.push(made)
  return made
}

test("app/app.config.ts fails the scan, naming the file", async () => {
  const made = await app({ "app/app.config.ts": "export default { theme: 'dark' };" })
  await expect(createContext({ rootDir: made.root })).rejects.toThrow(
    `app/app.config.ts: ${diagnostic("HAMUR_E1245", REMOVED)}`,
  )
})

test("a layer's app/app.config.js fails the scan with the layer's path", async () => {
  const made = await app(
    {
      "layers/base/hamur.config.ts":
        "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({ runtimeConfig: { public: { theme: 'layer' } } }));",
      "layers/base/app/app.config.js": "export default { theme: 'dark' };",
    },
    `import base from "./layers/base/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [base()] }));`,
  )
  await expect(createContext({ rootDir: made.root })).rejects.toThrow(
    `layers/base/app/app.config.js: ${diagnostic("HAMUR_E1245", REMOVED)}`,
  )
})

test("a middleware file name that says global, a side or an order fails the scan, in the app and in a layer", async () => {
  const MIDDLEWARE = "export default () => {};"
  const cases: Array<[string, string]> = [
    [
      "app/middleware/auth.global.ts",
      "a file name no longer makes a route middleware global; import it in app/pages/_meta.ts, whose middleware runs on every route",
    ],
    [
      "app/middleware/01.auth.global.client.ts",
      "a file name no longer makes a route middleware global; import it in app/pages/_meta.ts, whose middleware runs on every route",
    ],
    [
      "app/middleware/track.client.ts",
      "a file name no longer limits a route middleware to the browser; drop .client and start the middleware with if (import.meta.server) return",
    ],
    [
      "app/middleware/guard.server.js",
      "a file name no longer limits a route middleware to the server, and a route middleware runs in the browser on client navigations; drop .server and check the request in server middleware (server/index.ts) or in the handler",
    ],
    [
      "app/middleware/02.auth.ts",
      "a number prefix no longer orders route middleware; drop it and write the middleware in meta.middleware in the order it runs",
    ],
  ]
  for (const [file, text] of cases) {
    const made = await app({ [file]: MIDDLEWARE })
    await expect(createContext({ rootDir: made.root })).rejects.toThrow(`${file}: ${diagnostic("HAMUR_E1246", text)}`)
  }
  const layered = await app(
    {
      "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
      "layers/base/app/middleware/auth.global.ts": MIDDLEWARE,
    },
    `import base from "./layers/base/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [base()] }));`,
  )
  const layerText =
    "a file name no longer makes a route middleware global; import it in layers/base/app/pages/_meta.ts, whose middleware runs on every route"
  await expect(createContext({ rootDir: layered.root })).rejects.toThrow(
    `layers/base/app/middleware/auth.global.ts: ${diagnostic("HAMUR_E1246", layerText)}`,
  )
  const plain = await app({
    "app/middleware/admin-only.ts": MIDDLEWARE,
    "app/middleware/_01.draft.global.ts": MIDDLEWARE,
  })
  await createContext({ rootDir: plain.root })
})

test("without the file the app loads, and a layer's runtimeConfig.public merges under the app's by key", async () => {
  const made = await app(
    {
      "layers/base/hamur.config.ts":
        "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({ runtimeConfig: { public: { theme: { primary: 'layer', dark: true }, brand: 'layer' } } }));",
    },
    `import base from "./layers/base/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [base()], runtimeConfig: { public: { theme: { primary: "teal" } } } }));`,
  )
  const hamur = await createContext({ rootDir: made.root })
  expect(hamur.options.runtimeConfig.public).toEqual({ theme: { primary: "teal", dark: true }, brand: "layer" })
})

test("a number prefix in app/plugins fails the scan of the app and of a layer, naming the file", async () => {
  const PLUGIN = `export default () => {};`
  const text = (name: string) =>
    `a plugin is ordered by order or dependsOn in definePlugin, not by a number in its file name; rename it ${name}`
  const made = await app({ "app/plugins/01.auth.ts": PLUGIN })
  await expect(createContext({ rootDir: made.root })).rejects.toThrow(
    `app/plugins/01.auth.ts: ${diagnostic("HAMUR_E1247", text("auth.ts"))}`,
  )
  const layered = await app(
    {
      "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
      "layers/base/app/plugins/2.track.client.js": PLUGIN,
    },
    `import base from "./layers/base/hamur.config.ts";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [base()] }));`,
  )
  await expect(createContext({ rootDir: layered.root })).rejects.toThrow(
    `layers/base/app/plugins/2.track.client.js: ${diagnostic("HAMUR_E1247", text("track.client.js"))}`,
  )
})

test("a _not-found that .hamurignore leaves out does not answer, and the next layer's does", async () => {
  const made = await app(
    {
      ".hamurignore": "app/pages/_not-found.ts\n",
      "app/pages/_not-found.ts": `export default () => "app";`,
      "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
      "layers/base/app/pages/_not-found.ts": `export default () => "layer";`,
    },
    `import base from "./layers/base/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [base()] }));`,
  )
  const hamur = await createContext({ rootDir: made.root })
  expect(hamur.notFound).toEndWith(join("layers", "base", "app", "pages", "_not-found.ts"))
})
