import { expect, test } from "bun:test"
import { join } from "node:path"
import { createApp } from "../../../../tests/utils/app.ts"
import { createContext } from "../build/context.ts"
import { workerUrl } from "../build/workers.ts"
import { createDevServiceWorker } from "./service-worker.ts"
import { createDevWorkers } from "./web-workers.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

/** Holds the first load of `helper.ts` after it was read, until `release`. */
function held() {
  const read = Promise.withResolvers<void>()
  const gate = Promise.withResolvers<void>()
  const plugin: Bun.BunPlugin = {
    name: "held-helper",
    setup(builder) {
      builder.onLoad({ filter: /helper\.ts$/ }, async ({ path }) => {
        const contents = await Bun.file(path).text()
        read.resolve()
        await gate.promise
        return { contents, loader: "ts" }
      })
    },
  }
  return { plugin, read: read.promise, release: gate.resolve }
}

for (const kind of ["worker", "service worker"] as const) {
  test(`a helper saved during the first build of a ${kind} is in what is served`, async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "shared/helper.ts": `export const word = "first-text";\n`,
        "app/work.ts": `import { word } from "../shared/helper.ts";\npostMessage(word);\n`,
        "app/sw.ts": `import { word } from "../shared/helper.ts";\nconsole.log(word);\n`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", serviceWorker: { dev: true } }));`,
    )
    try {
      const hamur = await createContext({ rootDir: app.root, dev: true })
      const { plugin, read, release } = held()
      const workers = kind === "worker" ? createDevWorkers(hamur, [plugin]) : createDevServiceWorker(hamur, [plugin])
      const url = kind === "worker" ? workerUrl(hamur, join(app.root, "app/work.ts")) : "/sw.js"
      const answer = workers.serve(new Request(`http://localhost${url}`))
      await read
      await app.write("shared/helper.ts", `export const word = "second-text";\n`)
      workers.changed([join(app.root, "shared/helper.ts")])
      release()
      const code = await (await answer)!.text()
      expect(code).toContain("second-text")
      expect(code).not.toContain("first-text")
    } finally {
      await app.cleanup()
    }
  }, 60_000)
}
