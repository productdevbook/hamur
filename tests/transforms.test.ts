import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, dirname, join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { addTransform, defineModule, type TransformOptions } from "../packages/hamur/src/kit/index.ts"
import { linkPackages } from "./utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const roots: string[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

async function buildApp(
  framework: string,
  files: Record<string, string>,
  transforms: TransformOptions[],
): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-transforms-"))
  roots.push(root)
  for (const [file, content] of Object.entries({
    "package.json": JSON.stringify({ name: "transforms", type: "module" }),
    ...files,
  })) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), content)
  }
  await linkPackages(root)
  const module = defineModule({ meta: { name: "transforms-test" }, setup: () => transforms.forEach(addTransform) })
  await build(await createContext({ rootDir: root, overrides: { framework, use: [module()] } }))
  return root
}

async function outputText(dir: string): Promise<string> {
  const files = (await readdir(dir, { recursive: true })).filter((file) => /\.m?js$/.test(file))
  return (await Promise.all(files.map((file) => readFile(join(dir, file), "utf8")))).join("\n")
}

interface Call {
  name: string
  file: string
  target: string
  loader: string
  code: string
}

const PAGE = /app[\\/]pages[\\/]index\.(?:vue|tsx)$/

/** Registered normal first, so the order seen comes from `enforce`, not from the calls. */
function ordered(calls: Call[]): TransformOptions[] {
  const record = (name: string) => (code: string, ctx: { id: string; target: string; loader: string }) =>
    void calls.push({ name, file: basename(ctx.id), target: ctx.target, loader: ctx.loader, code })
  return [
    {
      name: "normal",
      filter: { id: PAGE },
      transform(code, ctx) {
        record("normal")(code, ctx)
        return `${code}\n// normal saw ${code.includes("__A_PRE__")}`
      },
    },
    {
      name: "pre",
      enforce: "pre",
      filter: { id: PAGE, code: /__A__/ },
      transform(code, ctx) {
        record("pre")(code, ctx)
        return code.replaceAll("__A__", "__A_PRE__")
      },
    },
    { name: "last", enforce: "post", filter: { id: PAGE }, transform: (code, ctx) => record("last")(code, ctx) },
  ]
}

const cases = [
  [
    "vue",
    "index.vue",
    `<template><p>{{ label }}</p></template>\n<script setup lang="ts">\nconst label = "__A__";\n</script>\n`,
  ],
  ["react", "index.tsx", `export default function Page() {\n  return <p>{"__A__"}</p>;\n}\n`],
] as const

test.each(cases)(
  "with %s, a pre transform and a normal one apply in that order to %s in the client and server builds",
  async (framework, page, source) => {
    const calls: Call[] = []
    const root = await buildApp(
      framework,
      {
        "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "${framework}" }));`,
        [`app/pages/${page}`]: source,
      },
      ordered(calls),
    )
    for (const target of ["client", "server"]) {
      const seen = calls.filter((call) => call.file === page && call.target === target)
      expect(seen.map((call) => call.name).slice(0, 3)).toEqual(["pre", "normal", "last"])
      const [pre, normal, last] = seen
      if (framework === "vue") {
        expect(pre!.code).toContain("_sfc_main")
        expect(["ts", "js"]).toContain(pre!.loader)
      } else expect(pre!.loader).toBe("tsx")
      expect(pre!.code).toContain("__A__")
      expect(normal!.code).toContain("__A_PRE__")
      expect(last!.code).toContain("__A_PRE__")
      expect(last!.code).toEndWith("// normal saw true")
      expect(last!.code).not.toContain("sourceMappingURL")
    }
    expect(await outputText(join(root, ".output/server"))).toContain("__A_PRE__")
    expect(await outputText(join(root, ".output/public"))).toContain("__A_PRE__")
  },
  120_000,
)

test("a transform with filter.id /\\.md$/ turns a Markdown file no plugin loads into a module", async () => {
  const markdown: TransformOptions = {
    name: "markdown",
    filter: { id: /\.md$/ },
    transform: (code) => ({ code: `export default ${JSON.stringify(`md-module:${code.trim()}`)};`, loader: "js" }),
  }
  const root = await buildApp(
    "react",
    {
      "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "react" }));`,
      "app/intro.md": "Hello from markdown\n",
      "app/pages/index.tsx": `import intro from "../intro.md";\nexport default function Page() {\n  return <p>{intro}</p>;\n}\n`,
    },
    [markdown],
  )
  expect(await outputText(join(root, ".output/server"))).toContain("md-module:Hello from markdown")
}, 120_000)

test("a transform that throws fails the build, naming the transform and the file", async () => {
  const boom: TransformOptions = {
    name: "boom",
    filter: { id: /app[\\/]pages[\\/]index\.tsx$/ },
    transform() {
      throw new Error("nope")
    },
  }
  const files = {
    "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "react" }));`,
    "app/pages/index.tsx": `export default function Page() {\n  return <p>x</p>;\n}\n`,
  }
  await expect(buildApp("react", files, [boom])).rejects.toThrow(
    'HAMUR_E1395 transform "boom" failed on app/pages/index.tsx: nope',
  )
}, 120_000)
