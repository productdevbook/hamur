import { HAMUR_E1510 } from "../shared/diagnostics/build/HAMUR_E1510.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { existsSync, statSync } from "node:fs"
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { basename, dirname, extname, join, resolve } from "node:path"
import { tokenize } from "../scan/tokens.ts"
import { packageDir } from "./peers.ts"
import { applyEdits, scriptBlocks } from "./source-scan.ts"
import { slashPath } from "../shared/slash-path.ts"

type Out = (line: string) => void
type Json = Record<string, any>

const COMPONENT = /\.(?:vue|svelte)$/
const TESTS = /\.(?:test|spec)\.[cm]?[jt]sx?$/
const DECLARATION = /\.d\.[cm]?ts$/
const KEPT_SCRIPT = /\.svelte\.[jt]s$/
const TRANSPILED = /\.(?:[cm]?ts|tsx|jsx)$/
const RESOLVE_ORDER = [".ts", ".tsx", ".jsx", ".js", ".mts", ".cts", ".mjs", ".cjs"]
const NO_DECLARATIONS = "typescript is not installed; dist/ has no .d.ts"

const isTranspiled = (file: string) => TRANSPILED.test(file) && !DECLARATION.test(file) && !KEPT_SCRIPT.test(file)
const isScript = (file: string) => /\.[cm]?[jt]sx?$/.test(file) && !DECLARATION.test(file)
const isFile = (file: string) => existsSync(file) && statSync(file).isFile()

function outputName(file: string): string {
  return file
    .replace(/\.mts$/, ".mjs")
    .replace(/\.cts$/, ".cjs")
    .replace(/\.(?:tsx|jsx|ts)$/, ".js")
}

async function readPackage(root: string): Promise<Json> {
  try {
    return JSON.parse(await readFile(join(root, "package.json"), "utf8")) as Json
  } catch {
    throw new DiagnosticError("HAMUR_E1445", diagnostic("HAMUR_E1445", { file: join(root, "package.json") }))
  }
}

async function sourceFiles(dir: string): Promise<string[]> {
  const files: string[] = []
  for await (const found of new Bun.Glob("**/*").scan({ cwd: dir, onlyFiles: true })) {
    const file = slashPath(found)
    if (!file.split("/").includes("node_modules") && !TESTS.test(file)) files.push(file)
  }
  return files.sort()
}

/** The output form of a relative import of a script this build transpiles, so `./a.ts` and `./a` both read `./a.js` in `dist`. */
function rewritten(specifier: string, from: string): string {
  const base = resolve(dirname(from), specifier)
  if (isFile(base))
    return isTranspiled(base)
      ? specifier.slice(0, specifier.length - basename(base).length) + outputName(basename(base))
      : specifier
  for (const extension of RESOLVE_ORDER) {
    if (isFile(base + extension))
      return isTranspiled(base + extension) ? specifier + extname(outputName(base + extension)) : specifier
  }
  for (const extension of RESOLVE_ORDER) {
    if (isFile(join(base, `index${extension}`)))
      return isTranspiled(join(base, `index${extension}`))
        ? `${specifier.replace(/\/$/, "")}/index${extname(outputName(`index${extension}`))}`
        : specifier
  }
  return specifier
}

/** `code`, a file at `from` in the source tree, with the relative specifier of each `import`, `export … from` and `import()` rewritten. */
export function rewriteSpecifiers(code: string, from: string): string {
  const tokens = tokenize(code)
  let out = ""
  let at = 0
  tokens.forEach((token, index) => {
    if (token.type !== "string" || !token.value.startsWith(".")) return
    const previous = tokens[index - 1]
    const imported =
      previous !== undefined &&
      (previous.value === "from" ||
        previous.value === "import" ||
        (previous.value === "(" && tokens[index - 2]?.value === "import"))
    if (!imported) return
    out += code.slice(at, token.start + 1) + rewritten(token.value, from)
    at = token.start + 1 + token.value.length
  })
  return out + code.slice(at)
}

/** The strings `./runtime/<file>` of a module's bundle name the transpiled output of the file they were written for. */
function rewriteRuntimePaths(code: string, runtime: string): string {
  let out = ""
  let at = 0
  for (const token of tokenize(code)) {
    if (
      token.type !== "string" ||
      !token.value.startsWith("./runtime/") ||
      !isTranspiled(token.value) ||
      !isFile(join(runtime, token.value.slice("./runtime/".length)))
    )
      continue
    out += code.slice(at, token.start + 1) + outputName(token.value)
    at = token.start + 1 + token.value.length
  }
  return out + code.slice(at)
}

function jsxImportSource(pkg: Json): string {
  const peers = Object.keys(pkg.peerDependencies ?? {})
  return peers.includes("preact") && !peers.includes("react") ? "preact" : "react"
}

interface OutputFile {
  file: string
  target: string
  key?: string
}

function outputFiles(files: string[], library: boolean): OutputFile[] {
  const claimed = new Map<string, string>()
  const claim = (output: string, file: string) => {
    const first = claimed.get(output)
    if (first !== undefined) throw new DiagnosticError(HAMUR_E1510, { first, second: file, output })
    claimed.set(output, file)
  }
  return files.map((file) => {
    const target = isTranspiled(file) ? outputName(file) : file
    claim(library ? `dist/${target}` : `dist/runtime/${target}`, file)
    if (!library || file.includes("/") || (!isScript(file) && !COMPONENT.test(file) && !file.endsWith(".css")))
      return { file, target }
    const bare = isScript(file) && !KEPT_SCRIPT.test(file)
    const stem = target.replace(/\.[cm]?js$/, "")
    const key = bare ? (stem === "index" ? "." : `./${stem}`) : `./${target}`
    claim(`exports[${JSON.stringify(key)}]`, file)
    return { file, target, key }
  })
}

/** Writes every file of `srcDir` to the same path in `outDir`: scripts transpiled, components and other files as they are. */
async function emitTree(srcDir: string, outDir: string, source: string, files: OutputFile[]): Promise<void> {
  const transpilers = new Map<string, Bun.Transpiler>()
  const transpile = (loader: "ts" | "tsx" | "jsx", code: string) => {
    let transpiler = transpilers.get(loader)
    if (!transpiler)
      transpilers.set(
        loader,
        (transpiler = new Bun.Transpiler({
          loader,
          autoImportJSX: true,
          tsconfig: { compilerOptions: { jsx: "react-jsx", jsxImportSource: source } },
        })),
      )
    return transpiler.transformSync(code)
  }
  for (const { file, target } of files) {
    const from = join(srcDir, file)
    let body: string | Bun.BunFile = Bun.file(from)
    if (isTranspiled(file)) {
      body = rewriteSpecifiers(
        transpile(file.endsWith("x") ? (file.endsWith("tsx") ? "tsx" : "jsx") : "ts", await Bun.file(from).text()),
        from,
      )
    } else if (COMPONENT.test(file)) {
      const source = await Bun.file(from).text()
      body = applyEdits(
        source,
        scriptBlocks(source).map(({ start, end }) => ({
          start,
          end,
          text: rewriteSpecifiers(source.slice(start, end), from),
        })),
      )
    } else if (isScript(file)) {
      body = rewriteSpecifiers(await Bun.file(from).text(), from)
    }
    const to = join(outDir, target)
    await mkdir(dirname(to), { recursive: true })
    await Bun.write(to, body)
  }
}

async function declarations(root: string, srcDir: string, outDir: string, out: Out): Promise<void> {
  const typescript = packageDir("typescript", root)
  if (!typescript) return out(`warning: ${NO_DECLARATIONS}`)
  const manifest = JSON.parse(await readFile(join(typescript, "package.json"), "utf8")) as Json
  const bin = typeof manifest.bin === "string" ? manifest.bin : manifest.bin?.tsc
  if (!bin) throw new DiagnosticError("HAMUR_E1446", diagnostic("HAMUR_E1446", { path: typescript }))
  const own = existsSync(join(root, "tsconfig.json"))
  const config = join(root, `tsconfig.hamur-library-${crypto.randomUUID()}.json`)
  await writeFile(
    config,
    JSON.stringify({
      ...(own ? { extends: "./tsconfig.json" } : {}),
      compilerOptions: {
        ...(own ? {} : { target: "esnext", module: "esnext", moduleResolution: "bundler", jsx: "react-jsx" }),
        noEmit: false,
        declaration: true,
        emitDeclarationOnly: true,
        composite: false,
        incremental: false,
        allowImportingTsExtensions: true,
        rewriteRelativeImportExtensions: true,
        skipLibCheck: true,
        outDir,
        rootDir: srcDir,
      },
      include: [join(srcDir, "**/*")],
      exclude: [
        "**/*.test.ts",
        "**/*.test.tsx",
        "**/*.spec.ts",
        "**/*.spec.tsx",
        "**/node_modules",
        join(root, "dist"),
      ],
    }),
    { flag: "wx" },
  )
  try {
    const proc = Bun.spawn([process.execPath, join(typescript, bin), "-p", config, "--pretty", "false"], {
      cwd: root,
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, NO_COLOR: "1" },
    })
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])
    if (code === 0) return
    out("warning: tsc reported errors; the .d.ts files it could write are in dist/")
    for (const line of (stdout + stderr).split("\n")) if (line.trim() !== "") out(line)
  } finally {
    await rm(config, { force: true })
  }
}

/** `src/module.ts` to `dist/module.mjs`, `src/runtime/**` to `dist/runtime/**`, and the `.d.ts` files. */
export async function buildModule(rootDir: string, out: Out): Promise<void> {
  const root = resolve(rootDir)
  const pkg = await readPackage(root)
  const entry = join(root, "src/module.ts")
  const notModule = new Error("src/module.ts must default-export defineModule({ … })")
  const source = await Bun.file(entry)
    .text()
    .catch(() => {
      throw notModule
    })
  if (!new Bun.Transpiler({ loader: "ts" }).scan(source).exports.includes("default")) throw notModule
  const name = typeof pkg.name === "string" ? pkg.name : basename(root)
  if (Object.keys(pkg.dependencies ?? {}).length > 0)
    out(`warning: ${name} has dependencies; first-party modules keep it empty`)

  const runtime = join(root, "src/runtime")
  const files = existsSync(runtime) ? outputFiles(await sourceFiles(runtime), false) : []
  const dist = join(root, "dist")
  await rm(dist, { recursive: true, force: true })
  const result = await Bun.build({
    entrypoints: [entry],
    outdir: dist,
    root: join(root, "src"),
    target: "bun",
    format: "esm",
    packages: "external",
    naming: "[name].mjs",
    throw: false,
  })
  if (!result.success) throw new Error(`Bun.build failed for src/module.ts:\n${result.logs.map(String).join("\n")}`)
  const bundle = join(dist, "module.mjs")
  await writeFile(bundle, rewriteRuntimePaths(await readFile(bundle, "utf8"), runtime))
  await emitTree(runtime, join(dist, "runtime"), jsxImportSource(pkg), files)
  await declarations(root, join(root, "src"), dist, out)
  out(`Built ${name}: dist/module.mjs and ${files.length} runtime ${files.length === 1 ? "file" : "files"}`)
}

function declarationOf(file: string): string {
  return file
    .replace(/\.mjs$/, ".d.mts")
    .replace(/\.cjs$/, ".d.cts")
    .replace(/\.[jt]s$/, ".d.ts")
}

/** `src/lib/**` to `dist/**`, the `.d.ts` files, and `exports` and `sideEffects` of `package.json`. */
export async function packageLibrary(dir: string, out: Out): Promise<void> {
  const root = resolve(dir)
  const pkg = await readPackage(root)
  const lib = join(root, "src/lib")
  if (!existsSync(lib)) throw new DiagnosticError("HAMUR_E1447", diagnostic("HAMUR_E1447", {}))
  const files = outputFiles(await sourceFiles(lib), true)
  if (files.length === 0) throw new DiagnosticError("HAMUR_E1448", diagnostic("HAMUR_E1448", {}))
  const libraries = (["vue", "svelte"] as const).filter((library) =>
    files.some(({ file }) => file.endsWith(`.${library}`)),
  )
  for (const library of libraries) {
    if (!pkg.peerDependencies?.[library])
      throw new DiagnosticError("HAMUR_E1449", diagnostic("HAMUR_E1449", { library }))
  }

  const dist = join(root, "dist")
  await rm(dist, { recursive: true, force: true })
  await emitTree(lib, dist, jsxImportSource(pkg), files)
  await declarations(root, lib, dist, out)

  const exportsMap: Record<string, unknown> = {}
  for (const { file, target: emitted, key } of files) {
    if (key === undefined) continue
    const types = isScript(file) ? declarationOf(emitted) : undefined
    exportsMap[key] = {
      ...(types && existsSync(join(dist, types)) ? { types: `./dist/${types}` } : {}),
      ...(libraries.includes("svelte") && (isScript(file) || COMPONENT.test(file))
        ? { svelte: `./dist/${emitted}` }
        : {}),
      default: `./dist/${emitted}`,
    }
  }
  pkg.exports = exportsMap
  pkg.sideEffects = ["**/*.css"]
  await writeFile(join(root, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`)
  out(
    `Built ${typeof pkg.name === "string" ? pkg.name : basename(root)}: ${files.length} ${files.length === 1 ? "file" : "files"} in dist/, ${Object.keys(exportsMap).length} exports in package.json`,
  )
}
