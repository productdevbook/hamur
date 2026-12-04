import { beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { addWasm } from "../utils/wasm.ts"
import { browserDescribe, browserTest, dev, previewChanged, SERVER_TIMEOUT } from "./runner.ts"

const START = `import { add } from "../add.wasm";
import init from "../add.wasm?init";

if (typeof window !== "undefined") {
  Object.assign(window, {
    wasmAdd: () => add(1, 2),
    wasmInit: async () => ((await init()).exports.add as (a: number, b: number) => number)(1, 2),
  });
}
`

const PAGES: Record<string, [string, string]> = {
  react: [
    "wasm.tsx",
    `${START}\nexport default function Page() {\n  return (\n    <main>\n      <h1>Wasm {add(1, 2)}</h1>\n    </main>\n  );\n}\n`,
  ],
  html: [
    "wasm.ts",
    `${START}\nexport default function WasmPage(): string {\n  return \`<main><h1>Wasm \${add(1, 2)}</h1></main>\`;\n}\n`,
  ],
}

const CALL = (name: string) =>
  `Promise.race([window.${name} ? Promise.resolve(window.${name}()) : Promise.resolve("not loaded"), new Promise((done) => setTimeout(() => done("timeout"), 5000))])`

async function addPage(library: string, root: string): Promise<void> {
  const [file, source] = PAGES[library]!
  await Bun.write(join(root, "app/add.wasm"), addWasm())
  await Bun.write(join(root, "app/pages", file), source)
}

browserDescribe("WebAssembly", () => {
  for (const library of Object.keys(PAGES)) {
    for (const mode of ["dev", "preview"] as const) {
      describe(`conformance-${library} · ${mode}`, () => {
        let server: Awaited<ReturnType<typeof dev>> | undefined
        beforeAll(async () => {
          const prepare = (root: string) => addPage(library, root)
          server = mode === "dev" ? await dev(library, prepare) : await previewChanged(library, "wasm", prepare)
        }, SERVER_TIMEOUT)
        const target = {
          label: `${library}-${mode}-wasm`,
          origin: () => server!.origin,
          output: () => server?.output() ?? "",
        }

        browserTest(
          "import { add } renders 3 on the server and after hydration, and (await init()).exports.add(1, 2) is 3 in the browser",
          target,
          async (page) => {
            await page.goto("/wasm")
            expect(await page.heading()).toBe("Wasm 3")
            expect(await page.evaluate<unknown>(CALL("wasmAdd"))).toBe(3)
            expect(await page.evaluate<unknown>(CALL("wasmInit"))).toBe(3)
            expect(page.problems()).toEqual([])
          },
        )
      })
    }
  }
})
