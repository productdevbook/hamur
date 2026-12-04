import { beforeAll, describe, expect } from "bun:test"
import { createHash } from "node:crypto"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, editFileAtomically, previewChanged, SERVER_TIMEOUT } from "./runner.ts"

const HELPER = `export const double = (n: number): number => n * 2;\n`
const WORKER = `import { double } from "./helper.ts";\nonmessage = (event: MessageEvent<number>) => postMessage(double(event.data));\n`
const START = `import Doubler from "../workers/double.ts?worker";

const ask = (worker: Worker) =>
  new Promise((done) => {
    worker.onmessage = (event) => {
      done(event.data);
      worker.terminate();
    };
    worker.onerror = (event) => done(\`error: \${event.message}\`);
    worker.postMessage(2);
  });

if (typeof window !== "undefined") {
  Object.assign(window, {
    askWorker: () => ask(new Worker(new URL("../workers/double.ts", import.meta.url))),
    askWorkerQuery: () => ask(new Doubler()),
  });
}
`

const PAGES: Record<string, [string, string]> = {
  react: [
    "workers.tsx",
    `${START}\nexport default function Page() {\n  return (\n    <main>\n      <h1>Workers</h1>\n    </main>\n  );\n}\n`,
  ],
  html: [
    "workers.ts",
    `${START}\nexport default function WorkersPage(): string {\n  return "<main><h1>Workers</h1></main>";\n}\n`,
  ],
}

const ASK = (name: string) =>
  `Promise.race([window.${name} ? window.${name}() : Promise.resolve("not loaded"), new Promise((done) => setTimeout(() => done("timeout"), 5000))])`

async function addPage(library: string, root: string): Promise<void> {
  const [file, source] = PAGES[library]!
  await Bun.write(join(root, "app/workers/helper.ts"), HELPER)
  await Bun.write(join(root, "app/workers/double.ts"), WORKER)
  await Bun.write(join(root, "app/pages", file), source)
}

browserDescribe("web workers", () => {
  for (const library of Object.keys(PAGES)) {
    for (const mode of ["dev", "preview"] as const) {
      describe(`conformance-${library} · ${mode}`, () => {
        let server: Awaited<ReturnType<typeof dev>> | undefined
        beforeAll(async () => {
          const prepare = (root: string) => addPage(library, root)
          server = mode === "dev" ? await dev(library, prepare) : await previewChanged(library, "workers", prepare)
        }, SERVER_TIMEOUT)
        const target = {
          label: `${library}-${mode}-workers`,
          origin: () => server!.origin,
          output: () => server?.output() ?? "",
        }

        browserTest(
          "a page posts 2 to a worker that imports a helper and reads 4, through new Worker(new URL(…)) and ?worker",
          target,
          async (page) => {
            await page.goto("/workers")
            expect(await page.heading()).toBe("Workers")
            expect(await page.evaluate<unknown>(ASK("askWorker"))).toBe(4)
            expect(await page.evaluate<unknown>(ASK("askWorkerQuery"))).toBe(4)
            expect(page.problems()).toEqual([])
          },
        )

        if (mode === "preview") {
          browserTest(
            "the worker is one file under buildAssetsDir named after the SHA-256 of its text",
            target,
            async () => {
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
              expect(files).toHaveLength(1)
              const text = await Bun.file(join(dir, files[0]!)).text()
              expect(files[0]).toBe(`${createHash("sha256").update(`\0${text}`).digest("hex").slice(0, 16)}.js`)
              const answer = await fetch(`${server!.origin}/_hamur/${files[0]}`)
              expect(answer.status).toBe(200)
              expect(answer.headers.get("content-type")).toContain("javascript")
            },
          )
        } else {
          browserTest(
            "an edit of the worker's helper reloads the page, which then reads the new answer",
            target,
            async (page) => {
              await page.goto("/workers")
              expect(await page.evaluate<unknown>(ASK("askWorker"))).toBe(4)
              const documents = page.documents.length
              await editFileAtomically(server!.root, "app/workers/helper.ts", (source) =>
                source.replace("n * 2", "n * 3"),
              )
              await page.waitFor(
                async () => page.documents.length,
                (count) => count > documents,
                "a reload after the worker edit",
              )
              await page.waitFor(
                () => page.evaluate<unknown>(ASK("askWorker")),
                (value) => value === 6,
                "the worker answering 6",
              )
              expect(page.problems()).toEqual([])
            },
          )
        }
      })
    }
  }
})
