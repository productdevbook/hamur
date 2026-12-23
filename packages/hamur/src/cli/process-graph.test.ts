import { expect, test } from "bun:test"
import { dirname, join, relative, resolve } from "node:path"
import { posix } from "../../../../tests/utils/paths.ts"

const SRC = resolve(import.meta.dir, "..")
const shown = (file: string) => posix(relative(dirname(SRC), file))

const transpiler = new Bun.Transpiler({ loader: "ts" })

type Kind = "import-statement" | "dynamic-import"

async function importsOf(file: string, kind: Kind): Promise<string[]> {
  const text = (await Bun.file(file).text()).replace(/^#!.*/, "")
  return transpiler
    .scanImports(text)
    .filter((found) => found.kind === kind && found.path.startsWith("."))
    .map((found) => resolve(dirname(file), found.path))
}

/** Each file that loads with `roots`, with the file that imports it. */
async function graph(roots: string[]): Promise<Map<string, string | undefined>> {
  const importers = new Map<string, string | undefined>(roots.map((root) => [root, undefined]))
  for (const file of importers.keys()) {
    if (!file.endsWith(".ts")) continue
    for (const imported of await importsOf(file, "import-statement"))
      if (!importers.has(imported)) importers.set(imported, file)
  }
  return importers
}

/** The import chain to each file of the graph that no pattern of `allowed` names; past the first one, the files it imports are not listed. */
async function outside(roots: string[], allowed: string[]): Promise<string[]> {
  const importers = await graph(roots)
  const globs = allowed.map((pattern) => new Bun.Glob(pattern))
  const isAllowed = (file: string) => globs.some((glob) => glob.match(shown(file)))
  const chains: string[] = []
  for (const [file, importer] of importers) {
    if (isAllowed(file) || (importer !== undefined && !isAllowed(importer))) continue
    const chain = [file]
    for (let at = importer; at !== undefined; at = importers.get(at)) chain.unshift(at)
    chains.push(chain.map(shown).join(" > "))
  }
  return chains
}

const BASE = ["package.json", "src/build/{paths,source-condition}.ts", "src/log/*.ts", "src/shared/**"]

const CONFIG = [
  ...BASE,
  "src/app/{client-log,error,error-store,view-transition-option}.ts",
  "src/cli/modules.ts",
  "src/config/*.ts",
  "src/markdown/highlight/themes.ts",
  "src/presets/{define,facts,index}.ts",
  "src/presets/*-preset.ts",
  "src/router/*.ts",
  "src/server/{cache-key,cache-profile,cache-tag}.ts",
  "src/server/storage/resp.ts",
  "src/storage/built-in.ts",
]

const DEV = [
  ...BASE,
  "src/build/{css-targets,peers}.ts",
  "src/cli/{cpu-prof,open,qr,reader,types}.ts",
  "src/config/{dotenv,errors,file-names}.ts",
  "src/dev/{bunfig,index,listen,lock,runner-protocol,shortcuts,stamps,stop,tls}.ts",
  "src/scan/ignore.ts",
  "src/server/crypto/{app-key,base64url}.ts",
]

const ALLOWED: Record<string, string[]> = {
  "cli/index.ts": [
    ...BASE,
    "bin/hamur.ts",
    "src/cli/{cpu-prof,diagnostic,exit,index,output,production,reader,registry,types}.ts",
    "src/config/{dotenv,errors}.ts",
  ],
  "cli/commands/dev.ts": [...DEV, "src/cli/commands/dev.ts"],
  "dev/index.ts": DEV,
  "dev/start.ts": [
    ...CONFIG,
    "src/adapter/{load,types}.ts",
    "src/app/{action,form}.ts",
    "src/build/{css-targets,defines,env,import-hooks,layers,source-scan,sourcemap}.ts",
    "src/cli/reader.ts",
    "src/dev/{bunfig,plan,runner-protocol,stamps,start,stop,tls}.ts",
    "src/hooks/index.ts",
    "src/kit/{context,module}.ts",
    "src/markdown/frontmatter.ts",
    "src/runtime/env.ts",
    "src/scan/*.ts",
  ],
  "index.ts": [...BASE, "src/config/{config-file,env,errors,imports,use}.ts", "src/index.ts"],
  "config/load.ts": CONFIG,
  "kit/index.ts": [
    ...CONFIG,
    "src/adapter/{load,types}.ts",
    "src/app/{action,form,island,island-keys,island-link,parts}.ts",
    "src/build/{analyze,app-key,asset-name,door,env,functions,gzip-sizes,image-size,import-hooks,imports,layers,report,session-driver,source-scan,treemap}.ts",
    "src/dev/{bindings,protocol}.ts",
    "src/hooks/index.ts",
    "src/kit/*.ts",
    "src/markdown/frontmatter.ts",
    "src/markdown/highlight/*.ts",
    "src/presets/{output,wrangler-config}.ts",
    "src/runtime/env.ts",
    "src/scan/*.ts",
    "src/server/crypto/{app-key,base64url}.ts",
    "src/server/mcp/rules.ts",
  ],
  "cli/commands/preview.ts": [
    ...CONFIG,
    "src/cli/{cpu-prof,open,types}.ts",
    "src/cli/commands/preview.ts",
    "src/dev/{cert,hosts,listen,tls}.ts",
    "src/presets/{built-paths,bun-error,output}.ts",
    "src/runtime/error-page.ts",
    "src/server/{answer-mask,context,event,handler,html,static-guard}.ts",
    "src/server/telemetry/{otlp,request-id,trace,traceparent}.ts",
  ],
}

test.each(Object.keys(ALLOWED))("src/%s loads only the files of its list", async (root) => {
  const roots = [join(SRC, root)]
  if (root === "cli/index.ts") {
    const bin = join(SRC, "../bin/hamur.ts")
    const own = await importsOf(bin, "dynamic-import")
    expect(own).toContain(roots[0]!)
    roots.push(bin, ...own.filter((file) => file !== roots[0]))
  }
  expect(await outside(roots, ALLOWED[root]!)).toEqual([])
})

test("a file outside the list is named with the imports that reach it", async () => {
  expect(await outside([join(SRC, "cli/output.ts")], ["src/cli/{diagnostic,output}.ts"])).toContain(
    "src/cli/output.ts > src/cli/diagnostic.ts > src/build/paths.ts",
  )
})
