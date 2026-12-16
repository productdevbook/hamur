import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, serveOutput, type FakeApp } from "./utils/app.ts"
import { track } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const TIMEOUT = 120_000

const FILES = {
  "app/pages/index.ts": `export default () => "home";\n`,
  "server/feed.ts": `import { defineHandler, rewriteHTML } from "hamur/server";
export const feed = defineHandler({
  route: "/feed",
  method: "GET",
  raw: true,
  handler: () => rewriteHTML(new Response('<a href="/x">x</a>', { headers: { "content-type": "text/html" } }), { a: { element: (element) => void element.setAttribute("rel", "noopener") } }),
});
`,
  "server/index.ts": `import { defineServer } from "hamur/server";\nexport { feed } from "./feed.ts";\nexport default defineServer({});\n`,
}

const FILE_ONLY = {
  ...FILES,
  "server/helper.ts": `import { rewriteHTML } from "hamur/server";\nexport const rewrite = (response: Response) => rewriteHTML(response, {});\n`,
  "server/feed.ts": `import { defineHandler } from "hamur/server";\nimport { rewrite } from "./helper.ts";\nexport const feed = defineHandler({ route: "/feed", method: "GET", raw: true, handler: () => rewrite(new Response("x")) });\n`,
}

const RUNNER = `const worker = (await import(process.argv[2])).default;
const response = await worker.fetch(new Request("http://localhost/feed"), {});
console.log(JSON.stringify({ status: response.status, body: await response.text() }));
`

const config = (preset: string) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)} }));\n`

async function built(files: Record<string, string>, preset: string): Promise<FakeApp> {
  const app = await createApp({ ...files, "runner.mjs": RUNNER }, config(preset))
  const hamur = await createContext({ rootDir: app.root })
  try {
    await build(hamur)
  } catch (error) {
    await app.cleanup()
    throw error
  } finally {
    await hamur.hooks.callHook("close")
  }
  return app
}

async function failure(files: Record<string, string>, preset: string): Promise<string> {
  const app = await createApp(files, config(preset))
  const hamur = await createContext({ rootDir: app.root })
  try {
    await build(hamur)
    return ""
  } catch (error) {
    return (error as Error).message
  } finally {
    await hamur.hooks.callHook("close")
    await app.cleanup()
  }
}

describe("rewriteHTML", () => {
  for (const preset of ["bun", "cloudflare"]) {
    describe(preset, () => {
      let app: FakeApp
      beforeAll(async () => {
        app = await built(FILES, preset)
      }, TIMEOUT)
      afterAll(() => app.cleanup())

      test(
        "a route adds an attribute to an HTML response",
        async () => {
          if (preset === "bun") {
            const served = await serveOutput(app.root, "bun")
            try {
              const response = await fetch(`${served.origin}/feed`)
              expect({ status: response.status, body: await response.text() }).toEqual({
                status: 200,
                body: `<a href="/x" rel="noopener">x</a>`,
              })
            } finally {
              await served.stop()
            }
            return
          }
          const child = track(
            Bun.spawn(["bun", join(app.root, "runner.mjs"), join(app.root, ".output/server/index.mjs")], {
              cwd: app.root,
              stdout: "pipe",
              stderr: "pipe",
            }),
          )
          const [stdout, stderr] = await Promise.all([
            new Response(child.stdout).text(),
            new Response(child.stderr).text(),
          ])
          const code = await child.exited
          if (code !== 0 || !stdout.trim()) throw new Error(`runner exited with ${code}:\n${stderr}\n${stdout}`)
          expect(JSON.parse(stdout.trim().split("\n").at(-1)!)).toEqual({
            status: 200,
            body: `<a href="/x" rel="noopener">x</a>`,
          })
        },
        TIMEOUT,
      )
    })
  }

  for (const preset of ["node", "vercel", "netlify"]) {
    test(
      `a ${preset} build names the definition`,
      async () => {
        expect(await failure(FILES, preset)).toBe(
          "server/feed.ts#feed uses rewriteHTML, which needs HTMLRewriter (bun or cloudflare preset)",
        )
      },
      TIMEOUT,
    )
  }

  test(
    "a file with no definition is named alone",
    async () => {
      expect(await failure(FILE_ONLY, "node")).toBe(
        "server/helper.ts uses rewriteHTML, which needs HTMLRewriter (bun or cloudflare preset)",
      )
    },
    TIMEOUT,
  )
})
