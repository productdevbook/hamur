import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import { dirname, join, relative, sep } from "node:path"
import { shownPath } from "../config/errors.ts"
import { resolveAsset, SCRIPT_KINDS } from "./assets.ts"
import { assetName, sha256Hex } from "./asset-name.ts"
import type { HamurContext } from "./context.ts"
import { isTyped } from "./import-attributes.ts"
import { namespaceFile, namespacePath, WASM_DIR } from "./paths.ts"
import { addQueryImporter } from "./query.ts"
import { jsxOf, mask, parseImports } from "./source-scan.ts"
import type { BuildTarget } from "./vfs.ts"

export const WASM_NAMESPACE = "hamur-wasm"
/** How a generated module names a copied file. Bun reports the namespace of a generated importer as `file`, so the specifier itself has to tell. */
const COPIED = "hamur-wasm-file:"
// The release build rewrites the literal source text of an import.meta.url read, so it is never written whole.
const META_URL = ["import", "meta", "url"].join(".")
const q = JSON.stringify

export type WasmValueType = "i32" | "i64" | "f32" | "f64" | "v128" | "funcref" | "externref" | "ref"
export type WasmExternKind = "function" | "table" | "memory" | "global" | "tag"

export interface WasmFunctionType {
  params: WasmValueType[]
  results: WasmValueType[]
}

export interface WasmImport {
  module: string
  name: string
  kind: WasmExternKind
  /** A function's signature; undefined for other kinds and for a type this reader does not know (GC proposal types). */
  type?: WasmFunctionType
}

export interface WasmExport {
  name: string
  kind: WasmExternKind
  type?: WasmFunctionType
}

export interface WasmInterface {
  imports: WasmImport[]
  exports: WasmExport[]
}

const KINDS: WasmExternKind[] = ["function", "table", "memory", "global", "tag"]
const VALUE_TYPES: Record<number, WasmValueType> = {
  0x7f: "i32",
  0x7e: "i64",
  0x7d: "f32",
  0x7c: "f64",
  0x7b: "v128",
  0x70: "funcref",
  0x6f: "externref",
}

const invalid = (reason: string) => new Error(`not a WebAssembly module (${reason})`)

class Reader {
  constructor(
    private readonly bytes: Uint8Array,
    public at: number,
    private readonly end: number,
  ) {}

  byte(): number {
    if (this.at >= this.end) throw invalid("truncated")
    return this.bytes[this.at++]!
  }

  /** An unsigned or signed LEB128 number; values past 2^53 lose precision, which only limits read here and skip. */
  leb(): number {
    let value = 0
    let scale = 1
    for (let count = 0; count < 10; count++) {
      const byte = this.byte()
      value += (byte & 0x7f) * scale
      if (!(byte & 0x80)) return value
      scale *= 128
    }
    throw invalid("bad LEB128 number")
  }

  name(): string {
    const length = this.leb()
    if (this.at + length > this.end) throw invalid("truncated")
    const text = new TextDecoder().decode(this.bytes.subarray(this.at, this.at + length))
    this.at += length
    return text
  }

  valueType(): WasmValueType {
    const code = this.byte()
    const known = VALUE_TYPES[code]
    if (known) return known
    if (code === 0x63 || code === 0x64) {
      this.leb()
      return "ref"
    }
    if (code >= 0x69 && code <= 0x74) return "ref"
    throw invalid(`unknown value type 0x${code.toString(16)}`)
  }

  limits(): void {
    const flags = this.byte()
    this.leb()
    if (flags & 0x01) this.leb()
    if (flags & 0x08) this.leb()
  }
}

/** The imports and exports of a WebAssembly binary with each function's signature, from its type, import, function and export sections. */
export function readWasmInterface(bytes: Uint8Array): WasmInterface {
  if (bytes.length < 8 || bytes[0] !== 0x00 || bytes[1] !== 0x61 || bytes[2] !== 0x73 || bytes[3] !== 0x6d)
    throw invalid("bad magic number")
  const version = bytes[4]! | (bytes[5]! << 8) | (bytes[6]! << 16) | (bytes[7]! << 24)
  if (version !== 1) throw invalid(`version ${version}`)
  const types: Array<WasmFunctionType | undefined> = []
  const imports: Array<WasmImport & { typeIndex?: number }> = []
  const functions: number[] = []
  const exports: Array<{ name: string; kind: WasmExternKind; index: number }> = []
  const top = new Reader(bytes, 8, bytes.length)
  while (top.at < bytes.length) {
    const id = top.byte()
    const size = top.leb()
    const end = top.at + size
    if (end > bytes.length) throw invalid("truncated")
    const section = new Reader(bytes, top.at, end)
    if (id === 1) {
      for (let count = section.leb(); count > 0; count--) {
        if (section.byte() !== 0x60) break
        const params = Array.from({ length: section.leb() }, () => section.valueType())
        const results = Array.from({ length: section.leb() }, () => section.valueType())
        types.push({ params, results })
      }
    } else if (id === 2) {
      for (let count = section.leb(); count > 0; count--) {
        const module = section.name()
        const name = section.name()
        const kind = KINDS[section.byte()]
        if (!kind) throw invalid("unknown import kind")
        if (kind === "function") imports.push({ module, name, kind, typeIndex: section.leb() })
        else {
          if (kind === "table") section.valueType()
          if (kind === "table" || kind === "memory") section.limits()
          if (kind === "global") {
            section.valueType()
            section.byte()
          }
          if (kind === "tag") {
            section.byte()
            section.leb()
          }
          imports.push({ module, name, kind })
        }
      }
    } else if (id === 3) {
      for (let count = section.leb(); count > 0; count--) functions.push(section.leb())
    } else if (id === 7) {
      for (let count = section.leb(); count > 0; count--) {
        const name = section.name()
        const kind = KINDS[section.byte()]
        if (!kind) throw invalid("unknown export kind")
        exports.push({ name, kind, index: section.leb() })
      }
    }
    top.at = end
  }
  const typeIndexes = [
    ...imports.filter((entry) => entry.kind === "function").map((entry) => entry.typeIndex!),
    ...functions,
  ]
  const typed = (typeIndex: number | undefined) => (typeIndex === undefined ? undefined : types[typeIndex])
  return {
    imports: imports.map(({ typeIndex, ...entry }) =>
      entry.kind === "function" && typed(typeIndex) ? { ...entry, type: typed(typeIndex) } : entry,
    ),
    exports: exports.map(({ name, kind, index }) =>
      kind === "function" && typed(typeIndexes[index])
        ? { name, kind, type: typed(typeIndexes[index]) }
        : { name, kind },
    ),
  }
}

const TS_TYPES: Record<WasmValueType, string> = {
  i32: "number",
  f32: "number",
  f64: "number",
  i64: "bigint",
  v128: "never",
  funcref: "Function | null",
  externref: "unknown",
  ref: "unknown",
}
const paramName = (index: number) => (index < 26 ? String.fromCharCode(97 + index) : `p${index}`)

function exportType({ kind, type }: WasmExport): string {
  if (kind === "memory") return "WebAssembly.Memory"
  if (kind === "table") return "WebAssembly.Table"
  if (kind === "global") return "WebAssembly.Global"
  if (kind === "tag") return "unknown"
  if (!type) return "(...args: unknown[]) => unknown"
  const params = type.params.map((value, index) => `${paramName(index)}: ${TS_TYPES[value]}`).join(", ")
  const results = type.results.map((value) => TS_TYPES[value])
  return `(${params}) => ${results.length === 0 ? "void" : results.length === 1 ? results[0] : `[${results.join(", ")}]`}`
}

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/
const exportName = (name: string) => (IDENTIFIER.test(name) ? name : q(name))

/** The `<name>.d.wasm.ts` text of a binary: one typed export per export of its export section. */
export function wasmDeclarations(face: WasmInterface): string {
  if (!face.exports.length) return "export {};\n"
  return `${face.exports.map((entry, index) => `declare const __wasm${index}: ${exportType(entry)};\nexport { __wasm${index} as ${exportName(entry.name)} };`).join("\n")}\n`
}

/** The `readWasmInterface` of `file`, its errors prefixed with the file as messages show it. */
export function readWasmFile(hamur: HamurContext, file: string, bytes: Uint8Array): WasmInterface {
  try {
    return readWasmInterface(bytes)
  } catch (error) {
    throw new Error(`${shownPath(hamur.options.rootDir, file)}: ${(error as Error).message}`)
  }
}

interface Compiled {
  head: string[]
  /** An expression of a `Promise<WebAssembly.Module>`. */
  module: string
}

async function writeOnce(target: string, bytes: Uint8Array): Promise<void> {
  if (await Bun.file(target).exists()) return
  await mkdir(dirname(target), { recursive: true })
  await writeFile(target, bytes)
}

function moduleText(
  hamur: HamurContext,
  file: string,
  form: string,
  face: WasmInterface,
  { head, module }: Compiled,
): string {
  if (form === "module") return [...head, `export default await ${module};`, ""].join("\n")
  if (form === "init")
    return [
      ...head,
      "let __wasmModule;",
      `export default (imports) => (__wasmModule ??= ${module}.catch((error) => {`,
      "  __wasmModule = undefined;",
      "  throw error;",
      "})).then((module) => WebAssembly.instantiate(module, imports));",
      "",
    ].join("\n")
  const { rootDir } = hamur.options
  const modules = [...new Set(face.imports.map((entry) => entry.module))]
  const lines = [...head]
  const object: string[] = []
  for (const [index, specifier] of modules.entries()) {
    const target = resolveAsset(hamur, specifier, dirname(file))
    if (!target)
      throw new DiagnosticError(
        "HAMUR_E1450",
        diagnostic("HAMUR_E1450", {
          file: shownPath(rootDir, file),
          specifier: q(specifier),
          dir: shownPath(rootDir, dirname(file)),
        }),
      )
    lines.push(`import * as __wasmImport${index} from ${q(target)};`)
    object.push(`${q(specifier)}: __wasmImport${index}`)
  }
  lines.push(`const __wasmInstance = await WebAssembly.instantiate(await ${module}, { ${object.join(", ")} });`)
  for (const [index, { name }] of face.exports.entries())
    lines.push(
      `const __wasmExport${index} = __wasmInstance.exports[${q(name)}];`,
      `export { __wasmExport${index} as ${exportName(name)} };`,
    )
  return `${lines.join("\n")}\n`
}

/**
 * `hamur-wasm` claims every `.wasm` import without a query (the ES module integration) and loads the `?init` and
 * `?module` forms `hamur-query` resolves into its namespace. The client compiles the asset URL (`url`) with `compileStreaming`;
 * a `bun` or `node` server build copies the file to `<outdir>/wasm/` and reads it from there, `hamur dev` reads the source, and a
 * `browser` server build imports the copied file natively, as a `WebAssembly.Module`. There a package's default import of the plain
 * form is that module, as Workers have it.
 */
export function wasmPlugin(
  hamur: HamurContext,
  url: (file: string) => Promise<string>,
  side: BuildTarget,
): Bun.BunPlugin {
  const { rootDir } = hamur.options
  return {
    name: WASM_NAMESPACE,
    setup(build) {
      const sources = new Map<string, { mtimeMs: number; text: string }>()
      const importsDefault = async (importer: string, specifier: string): Promise<boolean> => {
        const stat = await Bun.file(importer)
          .stat()
          .catch(() => undefined)
        if (!stat) return false
        let cached = sources.get(importer)
        if (!cached || cached.mtimeMs !== stat.mtimeMs)
          sources.set(importer, (cached = { mtimeMs: stat.mtimeMs, text: await readFile(importer, "utf8") }))
        return parseImports(cached.text, mask(cached.text, { jsx: jsxOf(importer) })).some(
          (statement) =>
            statement.specifier === specifier &&
            !statement.typeOnly &&
            statement.bindings.some((binding) => binding.imported === "default" && !binding.typeOnly),
        )
      }

      build.onResolve(
        { filter: /\.wasm$/i },
        async ({ path, importer, resolveDir, kind, namespace, with: attributes }) => {
          if (path.startsWith(COPIED)) return { path: `./${WASM_DIR}/${path.slice(COPIED.length)}`, external: true }
          if (!SCRIPT_KINDS.has(kind) || isTyped(attributes)) return undefined
          const file = resolveAsset(hamur, path, resolveDir)
          if (!file) return undefined
          const fromFile = !!importer && (!namespace || namespace === "file")
          if (fromFile && kind === "import-statement" && (await importsDefault(importer, path))) {
            if (side === "server" && build.config.target === "browser" && importer.split(sep).includes("node_modules"))
              return { path: namespacePath(rootDir, `${file}?module`), namespace: WASM_NAMESPACE }
            throw new DiagnosticError("HAMUR_E1451", diagnostic("HAMUR_E1451", { path: q(path) }), {
              at: shownPath(rootDir, importer),
            })
          }
          if (fromFile) addQueryImporter(hamur, file, importer)
          return { path: namespacePath(rootDir, file), namespace: WASM_NAMESPACE }
        },
      )

      const compiled = async (file: string, bytes: Uint8Array): Promise<Compiled> => {
        if (side === "client") return { head: [], module: `WebAssembly.compileStreaming(fetch(${q(await url(file))}))` }
        if (hamur.options.dev)
          return {
            head: [`import { readFile as __wasmRead } from "node:fs/promises";`],
            module: `__wasmRead(${q(file)}).then((bytes) => WebAssembly.compile(bytes))`,
          }
        const name = assetName(file, sha256Hex(bytes))
        if (hamur.options.preset === "bun-compile") {
          return {
            head: [],
            module: `WebAssembly.compile(Uint8Array.from(atob(${q(Buffer.from(bytes).toString("base64"))}), (char) => char.charCodeAt(0)))`,
          }
        }
        const outdir = build.config.outdir
        if (!outdir)
          throw new Error(`${shownPath(rootDir, file)}: the server build has no outdir to copy the WebAssembly file to`)
        await writeOnce(join(outdir, WASM_DIR, name), bytes)
        if (build.config.target === "browser")
          return {
            head: [`import __wasmCompiled from ${q(COPIED + name)};`],
            module: "Promise.resolve(__wasmCompiled)",
          }
        return {
          head: [
            `import { readFile as __wasmRead } from "node:fs/promises";`,
            `const __wasmRoot = new URL(${META_URL}.includes("/chunks/") ? "../" : "./", ${META_URL});`,
          ],
          module: `__wasmRead(new URL(${q(`${WASM_DIR}/${name}`)}, __wasmRoot)).then((bytes) => WebAssembly.compile(bytes))`,
        }
      }

      build.onLoad({ filter: /.*/, namespace: WASM_NAMESPACE }, async (args) => {
        const path = namespaceFile(rootDir, args.path)
        const at = path.lastIndexOf("?")
        const file = at === -1 ? path : path.slice(0, at)
        const form = at === -1 ? "esm" : path.slice(at + 1)
        const bytes = await Bun.file(file).bytes()
        const face = readWasmFile(hamur, file, bytes)
        return { contents: moduleText(hamur, file, form, face, await compiled(file, bytes)), loader: "js" }
      })
    },
  }
}

/**
 * A `browser` server build imports `./wasm/<file>` from the module that loads it; Bun keeps an external path as written, so a chunk
 * or branch entry below the output directory gets the path from its own folder.
 */
export async function relinkWasm(outdir: string): Promise<void> {
  const files = ((await readdir(outdir, { recursive: true }).catch(() => [])) as string[]).filter(
    (file) => file.endsWith(".mjs") && file.includes(sep),
  )
  for (const file of files) {
    const path = join(outdir, file)
    const text = await readFile(path, "utf8")
    const up = relative(dirname(path), outdir).split(sep).join("/")
    const next = text.replace(
      new RegExp(`(["'])\\./${WASM_DIR}/([^"'/]+\\.wasm)\\1`, "g"),
      (_, quote: string, name: string) => `${quote}${up}/${WASM_DIR}/${name}${quote}`,
    )
    if (next !== text) await writeFile(path, next)
  }
}

/** Every `.wasm` file below the app's and in-root layers' source directories and `shared/`; a missing directory, `node_modules`, dot directories and the build and output directories are skipped. */
export async function findWasmFiles(hamur: HamurContext): Promise<string[]> {
  const { rootDir, srcDir, serverDir, buildDir, outputDir, layers } = hamur.options
  const roots = [
    ...new Set([
      srcDir,
      serverDir,
      join(rootDir, "shared"),
      ...layers.flatMap((layer) => [layer.srcDir, layer.serverDir, join(layer.rootDir, "shared")]),
    ]),
  ]
  const skipped = new Set([buildDir, outputDir])
  const found = new Set<string>()
  const walk = async (dir: string): Promise<void> => {
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
    for (const entry of entries) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) {
        if (entry.name !== "node_modules" && !entry.name.startsWith(".") && !skipped.has(path)) await walk(path)
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".wasm")) found.add(path)
    }
  }
  for (const dir of roots) {
    if (relative(rootDir, dir).startsWith("..") || skipped.has(dir)) continue
    await walk(dir)
  }
  return [...found].sort()
}
