import { beforeAll, describe, expect } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, editFile, previewChanged, SERVER_TIMEOUT } from "./runner.ts"

const GLSL_PLUGIN = `build: {
    worker: {
      plugins: [
        {
          name: "glsl",
          setup(build) {
            build.onResolve({ filter: /\\.glsl$/ }, ({ path, resolveDir }) => ({ path: resolve(resolveDir, path), namespace: "glsl" }));
            build.onLoad({ filter: /.*/, namespace: "glsl" }, async ({ path }) => ({ contents: "export default " + JSON.stringify(await Bun.file(path).text()), loader: "js" }));
          },
        },
      ],
    },
  },
  `

const START = `import { side } from "../workers/side.ts";
import Plain from "../workers/info.ts?worker";
import Inline from "../workers/info.ts?worker&inline";
import url from "../workers/info.ts?worker&url";
import Boom from "../workers/boom.ts?worker";

const ask = (worker: Worker) =>
  new Promise((done) => {
    worker.onmessage = (event) => {
      done(event.data);
      worker.terminate();
    };
    worker.onerror = (event) => done(\`error: \${event.message}\`);
    worker.postMessage(0);
  });

if (typeof window !== "undefined") {
  Object.assign(window, {
    pageSide: side(),
    askPlain: () => ask(new Plain()),
    askInline: () => ask(new Inline()),
    askUrl: () => ask(new Worker(url, { type: "module" })),
    startBoom: () => new Boom().postMessage(0),
  });
}
`

const PAGES: Record<string, [string, string]> = {
  react: [
    "worker-options.tsx",
    `${START}\nexport default function Page() {\n  return (\n    <main>\n      <h1>Worker options</h1>\n    </main>\n  );\n}\n`,
  ],
  html: [
    "worker-options.ts",
    `${START}\nexport default function WorkerOptionsPage(): string {\n  return "<main><h1>Worker options</h1></main>";\n}\n`,
  ],
}

const ASK = (name: string) =>
  `Promise.race([window.${name} ? window.${name}() : Promise.resolve("not loaded"), new Promise((done) => setTimeout(() => done("timeout"), 5000))])`
const OVERLAY = `document.getElementById("__hamur_overlay")?.innerText ?? ""`

async function addPage(library: string, root: string): Promise<void> {
  const [file, source] = PAGES[library]!
  await editFile(
    root,
    "hamur.config.ts",
    (text) => `import { resolve } from "node:path";\n${text.replace("experimental:", `${GLSL_PLUGIN}experimental:`)}`,
  )
  await Bun.write(
    join(root, "app/workers/side.ts"),
    `export const side = (): string => (import.meta.worker ? "worker" : "page");\n`,
  )
  await Bun.write(join(root, "app/workers/shader.glsl"), `glsl-text`)
  await Bun.write(
    join(root, "app/workers/info.ts"),
    `import { side } from "./side.ts";\nimport shader from "./shader.glsl";\nonmessage = () => postMessage({ side: side(), shader });\n`,
  )
  await Bun.write(
    join(root, "app/workers/boom.ts"),
    `onmessage = () => {\n  throw new Error("worker-overlay-boom");\n};\n`,
  )
  await Bun.write(join(root, "app/pages", file), source)
}

browserDescribe("worker options", () => {
  for (const library of Object.keys(PAGES)) {
    for (const mode of ["dev", "preview"] as const) {
      describe(`conformance-${library} · ${mode}`, () => {
        let server: Awaited<ReturnType<typeof dev>> | undefined
        beforeAll(async () => {
          const prepare = (root: string) => addPage(library, root)
          server =
            mode === "dev" ? await dev(library, prepare) : await previewChanged(library, "worker-options", prepare)
        }, SERVER_TIMEOUT)
        const target = {
          label: `${library}-${mode}-worker-options`,
          origin: () => server!.origin,
          output: () => server?.output() ?? "",
        }

        browserTest(
          "import.meta.worker is true in the worker and false on the page, and the glsl plugin runs in the worker",
          target,
          async (page) => {
            await page.goto("/worker-options")
            expect(await page.heading()).toBe("Worker options")
            expect(await page.evaluate<unknown>(`window.pageSide`)).toBe("page")
            expect(await page.evaluate<unknown>(ASK("askPlain"))).toEqual({ side: "worker", shader: "glsl-text" })
            expect(page.problems()).toEqual([])
          },
        )

        browserTest("?worker&inline runs from a Blob URL and ?worker&url from the file URL", target, async (page) => {
          await page.goto("/worker-options")
          expect(await page.evaluate<unknown>(ASK("askInline"))).toEqual({ side: "worker", shader: "glsl-text" })
          expect(await page.evaluate<unknown>(ASK("askUrl"))).toEqual({ side: "worker", shader: "glsl-text" })
          expect(page.problems()).toEqual([])
        })

        if (mode === "preview") {
          browserTest("?worker and ?worker&url share one worker file, ?worker&inline writes none", target, async () => {
            const dir = join(server!.root, ".output/public/_hamur")
            const chunks = new Set(
              Object.values(
                (
                  JSON.parse(await Bun.file(join(server!.root, ".output/server/manifest.json")).text()) as {
                    importMap: Record<string, string>
                  }
                ).importMap,
              ).map((url) => url.split("/").at(-1)),
            )
            const files = (await readdir(dir)).filter((file) => /^[0-9a-f]{16}\.js$/.test(file) && !chunks.has(file))
            const texts = await Promise.all(files.map((file) => Bun.file(join(dir, file)).text()))
            expect(files).toHaveLength(2)
            expect(texts.filter((text) => text.includes("glsl-text"))).toHaveLength(1)
            expect(texts.filter((text) => text.includes("worker-overlay-boom"))).toHaveLength(1)
          })
        } else {
          browserTest(
            "an uncaught error in a worker opens the overlay with the worker's source line",
            target,
            async (page) => {
              await page.goto("/worker-options")
              await page.evaluate(`window.startBoom()`)
              const shown = await page.waitFor(
                () => page.evaluate<string>(OVERLAY),
                (text) => text.includes("worker-overlay-boom"),
                "the overlay",
              )
              expect(shown).toMatch(/app\/workers\/boom\.ts:\d+/)
            },
          )
        }
      })
    }
  }
})
