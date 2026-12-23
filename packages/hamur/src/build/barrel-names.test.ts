import { afterAll, expect, test } from "bun:test"
import { mkdtempSync, realpathSync } from "node:fs"
import { rm, symlink, mkdir } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { barrelNames } from "./barrel-names.ts"

const PACKAGES = join(import.meta.dir, "../../..")
const root = realpathSync(mkdtempSync(join(tmpdir(), "hamur-barrel-names-")))
await mkdir(join(root, "node_modules/@hamur"), { recursive: true })
await symlink(join(PACKAGES, "hamur"), join(root, "node_modules/hamur"))
await symlink(join(PACKAGES, "adapter-html"), join(root, "node_modules/@hamur/adapter-html"))
afterAll(() => rm(root, { recursive: true, force: true }))

/** The files of Hamur a client build of `files` holds, from its `entry.ts`, and its code. */
async function built(
  files: Record<string, string>,
  plugins: Bun.BunPlugin[] = [],
): Promise<{ inputs: string[]; code: string }> {
  for (const [name, text] of Object.entries(files)) await Bun.write(join(root, name), text)
  const { imports, read } = barrelNames()
  const output = await Bun.build({
    entrypoints: [join(root, "entry.ts")],
    target: "browser",
    define: { "import.meta.dev": "false" },
    plugins: [...plugins.map(read), imports],
    metafile: true,
  })
  return {
    inputs: Object.keys(output.metafile!.inputs)
      .map((path) => path.replaceAll("\\", "/"))
      .flatMap((path) => /(?:hamur\/src|adapter-html\/src)\/.*$/.exec(path)?.[0] ?? []),
    code: await output.outputs[0]!.text(),
  }
}

test("a name brings the module that declares it and neither the barrel nor another name's module", async () => {
  const { inputs } = await built({
    "entry.ts": 'import { withBase } from "hamur/app"\nconsole.log(withBase("/a", "/b/"))',
  })
  expect(inputs).toContain("hamur/src/app/path-href.ts")
  expect(inputs).not.toContain("hamur/src/app/index.ts")
  expect(inputs).not.toContain("hamur/src/app/head.ts")
})

test("a renamed import and a renamed re-export of the app's own module keep their names", async () => {
  const { inputs, code } = await built({
    "own.ts": 'export { withBase as based } from "hamur/app"',
    "entry.ts": [
      'import { based } from "./own.ts"',
      'import { withBase as base } from "hamur/app"',
      "export const same = based === base",
    ].join("\n"),
  })
  expect(inputs).not.toContain("hamur/src/app/index.ts")
  await Bun.write(join(root, "out.mjs"), code)
  expect(((await import(join(root, "out.mjs"))) as { same: boolean }).same).toBe(true)
})

test("a namespace import takes the whole module", async () => {
  const { inputs } = await built({
    "entry.ts": 'import * as app from "hamur/app"\nconsole.log(app[location.hash as "withBase"])',
  })
  expect(inputs).toContain("hamur/src/app/index.ts")
})

test("an export * of the app's own takes the whole module", async () => {
  const { inputs } = await built({
    "own.ts": 'export * from "hamur/app"',
    "entry.ts": 'import * as own from "./own.ts"\nconsole.log(own[location.hash as "withBase"])',
  })
  expect(inputs).toContain("hamur/src/app/index.ts")
})

test("a type beside a value and an import of types alone bring no module", async () => {
  const mixed = await built({
    "entry.ts":
      'import { type AppContext, withBase } from "hamur/app"\nexport const at = (app: AppContext) => withBase("/", app.toString())',
  })
  expect(mixed.inputs).toContain("hamur/src/app/path-href.ts")
  expect(mixed.inputs).not.toContain("hamur/src/app/app.ts")
  const types = await built({
    "entry.ts": 'import type { AppContext } from "hamur/app"\nexport const at = (app: AppContext) => app',
  })
  expect(types.inputs).toEqual([])
})

test("a name an adapter passes on from the core is the core's own module", async () => {
  const { inputs } = await built({
    "entry.ts": 'import { navigateTo } from "@hamur/adapter-html"\nconsole.log(navigateTo)',
  })
  expect(inputs).not.toContain("hamur/src/app/index.ts")
  expect(inputs).not.toContain("adapter-html/src/index.ts")
  expect(inputs).toContain("hamur/src/app/redirect.ts")
})

test("a package without a copy of its own takes the names from the file another plugin resolves it to", async () => {
  const linked = realpathSync(mkdtempSync(join(tmpdir(), "hamur-barrel-linked-")))
  try {
    await Bun.write(join(linked, "index.ts"), 'export { withBase } from "hamur/app"')
    const { inputs } = await built(
      { "entry.ts": `export { withBase } from ${JSON.stringify(join(linked, "index.ts"))}` },
      [
        {
          name: "dedupe",
          setup(build) {
            build.onResolve({ filter: /^hamur\/app$/ }, async ({ path }) => ({ path: Bun.resolveSync(path, root) }))
          },
        },
      ],
    )
    expect(inputs).toContain("hamur/src/app/path-href.ts")
    expect(inputs).not.toContain("hamur/src/app/index.ts")
  } finally {
    await rm(linked, { recursive: true, force: true })
  }
})

test("a barrel that resolves nowhere is the build's own error", async () => {
  const linked = realpathSync(mkdtempSync(join(tmpdir(), "hamur-barrel-linked-")))
  try {
    await Bun.write(join(linked, "index.ts"), 'export { withBase } from "hamur/app"')
    const failure = await built({
      "entry.ts": `export { withBase } from ${JSON.stringify(join(linked, "index.ts"))}`,
    }).then(
      () => undefined,
      (error: unknown) => (error as AggregateError).errors.map(String).join("\n"),
    )
    expect(failure).toContain('Could not resolve: "hamur/app"')
  } finally {
    await rm(linked, { recursive: true, force: true })
  }
})

test("a name that a plugin adds in the bytes it returns is taken", async () => {
  const { inputs } = await built(
    { "entry.ts": 'import { withBase } from "hamur/app"\nconsole.log(withBase("/a", "/"))' },
    [
      {
        name: "adds",
        setup(build) {
          build.onLoad({ filter: /entry\.ts$/ }, async ({ path }) => ({
            contents: new TextEncoder().encode(
              `import { navigateTo } from "hamur/app"\nconsole.log(navigateTo)\n${await Bun.file(path).text()}`,
            ),
            loader: "ts",
          }))
        },
      },
    ],
  )
  expect(inputs).toContain("hamur/src/app/path-href.ts")
  expect(inputs).toContain("hamur/src/app/redirect.ts")
  expect(inputs).not.toContain("hamur/src/app/index.ts")
})
