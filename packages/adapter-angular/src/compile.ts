import { existsSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs"
import { dirname, join, relative, sep } from "node:path"
import type * as AngularCli from "@angular/compiler-cli"
import type * as AngularLinker from "@angular/compiler-cli/linker"
import type * as AngularLinkerBabel from "@angular/compiler-cli/linker/babel"
import type ts from "typescript"
import type { AdapterBuildContext, AdapterTransform } from "hamur/adapter"
import { sourcePackages } from "hamur/adapter/build"
import { DiagnosticError, slashPath } from "hamur/kit"
import { HAMUR_E4604 } from "./diagnostics/HAMUR_E4604.ts"
import { HAMUR_E4605 } from "./diagnostics/HAMUR_E4605.ts"
import { HAMUR_E4606 } from "./diagnostics/HAMUR_E4606.ts"
import { HAMUR_E4607 } from "./diagnostics/HAMUR_E4607.ts"
import { HAMUR_E4608 } from "./diagnostics/HAMUR_E4608.ts"
import { HAMUR_E4612 } from "./diagnostics/HAMUR_E4612.ts"
import { commonRoot } from "./common-root.ts"
import { readDefinition, selectorOf } from "./definition.ts"

const COMPILE_ID = /^(?!.*[\\/]node_modules[\\/]).*\.[cm]?ts$/
/** Packages of the `@hamur` scope ship their partial-compiled components under the name of the source, `src/<name>.ts`. */
const LINK_ID = /[\\/]node_modules[\\/](?:.+\.m?js|(?:.+[\\/])?@hamur[\\/][^\\/]+[\\/]src[\\/].+\.ts)$/

/** The generated types reach the sources of installed packages, which are not the program's to emit. */
const INSTALLED = /[\\/]node_modules[\\/]/
const SCRIPT = /\.[cm]?ts$/
const DECORATED = /^\s*@(?:Component|Directive|Pipe|NgModule|Injectable)\s*\(/m
const ENTRY = /^(?:(pages|layouts)\/.+|(app|error))\.[cm]?ts$/
const DECLARATION = /\.d\.[cm]?ts$/
const ISLAND = /\/islands\/angular\/.+\.[cm]?ts$/
const KINDS: Record<string, string> = { pages: "page", layouts: "layout", app: "app root", error: "error page" }
const MAP_COMMENT = /\n\/\/# sourceMappingURL=\S+\s*$/
const STYLE_LANG = /\.(scss|sass|less|styl|stylus)$/
const PREPROCESSED: Record<string, string> = {
  scss: "sass",
  sass: "sass",
  less: "less",
  styl: "stylus",
  stylus: "stylus",
}

interface Babel {
  transformAsync(code: string, options: Record<string, unknown>): Promise<{ code?: string | null } | null>
}

interface Angular {
  cli: typeof AngularCli
  ts: typeof ts
  needsLinking: typeof AngularLinker.needsLinking
  linkerPlugin: ReturnType<typeof AngularLinkerBabel.createEs2015LinkerPlugin>
  babel: Babel
}

export interface AngularEmit {
  code: string
  map?: string
  /** The declarations, emitted by `compilePartial` only. */
  types?: string
}

/** One error line of the program, with the real path of the file it names. */
interface Problem {
  location?: Bun.PluginMessageLocation
  file?: string
  line: string
}

const real = (path: string): string => {
  try {
    return realpathSync(path)
  } catch {
    return path
  }
}

const angulars = new Map<string, Promise<Angular>>()

/** The app's own `@angular/compiler-cli`, and the `typescript` and `@babel/core` it resolves from its own directory. */
function loadAngular(rootDir: string): Promise<Angular> {
  const dir = dirname(Bun.resolveSync("@angular/compiler-cli/package.json", rootDir))
  let loaded = angulars.get(dir)
  if (!loaded) angulars.set(dir, (loaded = importAngular(rootDir, dir)))
  return loaded
}

async function importAngular(rootDir: string, dir: string): Promise<Angular> {
  const cli = (await import(Bun.resolveSync("@angular/compiler-cli", rootDir))) as typeof AngularCli
  const linker = (await import(Bun.resolveSync("@angular/compiler-cli/linker", rootDir))) as typeof AngularLinker
  const linkerBabel = (await import(
    Bun.resolveSync("@angular/compiler-cli/linker/babel", rootDir)
  )) as typeof AngularLinkerBabel
  const typescript = (await import(Bun.resolveSync("typescript", dir))) as { default: typeof ts }
  const babel = (await import(Bun.resolveSync("@babel/core", dir))) as Babel
  return {
    cli,
    ts: typescript.default,
    needsLinking: linker.needsLinking,
    linkerPlugin: linkerBabel.createEs2015LinkerPlugin({
      linkerJitMode: false,
      fileSystem: new cli.NodeJSFileSystem(),
      logger: new cli.ConsoleLogger(cli.LogLevel.warn),
    }),
    babel,
  }
}

function scripts(dir: string): string[] {
  const found: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) found.push(...scripts(path))
    else if (SCRIPT.test(entry.name)) found.push(path)
  }
  return found
}

/** In the workspace the package's own components are sources outside `node_modules`, compiled with the app; published, they are partial-compiled and linked. */
function ownComponents(): string[] {
  if (/[\\/]node_modules[\\/]/.test(import.meta.dir)) return []
  return scripts(import.meta.dir).filter(
    (file) => !file.endsWith(".test.ts") && DECORATED.test(readFileSync(file, "utf8")),
  )
}

/** The directories of the `@hamur/*` packages the app links from the workspace that have an `./angular` export. */
function modulePackages(rootDir: string): string[] {
  const scope = join(rootDir, "node_modules", "@hamur")
  if (!existsSync(scope)) return []
  return readdirSync(scope)
    .map((name) => real(join(scope, name)))
    .filter((dir) => {
      if (/[\\/]node_modules[\\/]/.test(dir)) return false
      try {
        const { exports } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { exports?: object }
        return typeof exports === "object" && exports !== null && "./angular" in exports
      } catch {
        return false
      }
    })
}

/**
 * In the workspace the components of a module's `./angular` entry (`@hamur/image`, `@hamur/icon`) are roots of the app's
 * program, like the adapter's own; published, they are partial-compiled and linked, the same as the adapter's.
 */
function moduleComponents(rootDir: string): string[] {
  return modulePackages(rootDir).flatMap((dir) =>
    scripts(join(dir, "src")).filter(
      (file) => !file.endsWith(".test.ts") && DECORATED.test(readFileSync(file, "utf8")),
    ),
  )
}

/** The adapter's own folder in a workspace, whose components are compiled with the app. */
const ownFolder = (): string[] => (ownComponents().length ? [real(dirname(import.meta.dir))] : [])

/** The Angular packages the app and its layers link in source, and the folder that holds them with the app, its library folders and the adapter. */
const angularSources = (ctx: AdapterBuildContext) =>
  sourcePackages(ctx.rootDir, [...(ctx.roots ?? []), ...ownFolder()], "@angular/core")

/** The Angular packages linked in source, each as a folder prefix. */
const sourceDirs = (ctx: AdapterBuildContext): string[] => angularSources(ctx).packages.map((dir) => `${dir}${sep}`)

/**
 * The real paths the program emits: the files of `rootDir` but `server/`, the files of `roots` (the library folders of the
 * layers), and the decorated files of the package's own components, of a module's `./angular` entry and of Angular packages
 * linked in source; never a file under `node_modules`.
 */
function emitScope(ctx: AdapterBuildContext): (path: string, text: string) => boolean {
  const dirs = [ctx.rootDir, ...(ctx.roots ?? [])].map((dir) => `${real(dir)}${sep}`)
  const packages = sourceDirs(ctx)
  const own = new Set([...ownComponents(), ...moduleComponents(ctx.rootDir)].map(real))
  const server = `${real(join(ctx.rootDir, "server"))}${sep}`
  return (path, text) =>
    !INSTALLED.test(path) &&
    !path.startsWith(server) &&
    (own.has(path) ||
      dirs.some((dir) => path.startsWith(dir)) ||
      (packages.some((dir) => path.startsWith(dir)) && DECORATED.test(text)))
}

/**
 * TypeScript takes a file it resolved through `node_modules` for an external library's and never emits it, also when the folder
 * there is a link to a workspace package: a file of an Angular package linked in source resolves as one of the app's.
 */
function resolveAsOwn(
  typescript: typeof ts,
  host: AngularCli.CompilerHost,
  options: ts.CompilerOptions,
  packages: readonly string[],
): void {
  if (!packages.length) return
  const folders = packages.map(slashPath)
  const cache = typescript.createModuleResolutionCache(
    host.getCurrentDirectory(),
    (file) => host.getCanonicalFileName(file),
    options,
  )
  host.resolveModuleNameLiterals = (
    literals,
    containingFile,
    redirectedReference,
    compilerOptions,
    containingSourceFile,
  ) =>
    literals.map((literal) => {
      const resolution = typescript.resolveModuleName(
        literal.text,
        containingFile,
        compilerOptions,
        host,
        cache,
        redirectedReference,
        typescript.getModeForUsageLocation(containingSourceFile, literal, compilerOptions),
      )
      const module = resolution.resolvedModule
      if (!module?.isExternalLibraryImport || !folders.some((dir) => module.resolvedFileName.startsWith(dir)))
        return resolution
      return { ...resolution, resolvedModule: { ...module, isExternalLibraryImport: false } }
    })
}

/**
 * The package's components in the workspace, the library folders of the layers and the Angular packages linked in source are
 * outside the app, and Angular emits a reference to a symbol only inside the compiler's `rootDir`, which defaults to the app's
 * directory (`NG3004`): one that holds them all is its logical project, also as the last of the `rootDirs` the generated tsconfig lists.
 * No folder holds two drives, so sources on two of them fail the build.
 */
function workspaceRoot(ctx: AdapterBuildContext, base: ts.CompilerOptions): ts.CompilerOptions {
  const { packages } = angularSources(ctx)
  const app = real(ctx.rootDir)
  const root = commonRoot([app, ...[...(ctx.roots ?? []), ...ownFolder()].map(real), ...packages])
  if (root === app) return {}
  return { rootDir: root, ...(base.rootDirs ? { rootDirs: [...base.rootDirs, root] } : {}) }
}

/** The generated file that references every other one, so `Route.Name` and the other registered types mean in a build what they mean in `hamur typecheck`. */
function generatedTypes(buildDir: string): string[] {
  const file = join(buildDir, "types/hamur.d.ts")
  return existsSync(file) ? [file] : []
}

/** Every `.ts` file of the folders the core gives (`app/`, or the `app/islands/angular/` folders of an island library) but the ones it leaves out, the package's own components, then the generated types; `server/` is never a root. */
function rootNames({ rootDir, buildDir, roots, excluded = [] }: AdapterBuildContext): string[] {
  const inside = (file: string, dir: string) => file.startsWith(`${dir}${sep}`)
  return [
    ...(roots ?? [join(rootDir, "app")])
      .filter((dir) => existsSync(dir))
      .flatMap((dir) => scripts(dir))
      .filter((file) => !excluded.some((dir) => inside(file, dir))),
    ...ownComponents(),
    ...moduleComponents(rootDir),
    ...generatedTypes(buildDir),
  ]
}

const shown = (rootDir: string, file: string): string => relative(rootDir, file).split(sep).join("/")

/** `app/pages/x.ts(12,5): error NG8002: …`, the uncolored line `formatDiagnostics` does not print. */
function diagnosticProblem(typescript: typeof ts, diagnostic: ts.Diagnostic, rootDir: string): Problem {
  const code = diagnostic.code < 0 ? `NG${String(-diagnostic.code).slice(2)}` : `TS${diagnostic.code}`
  const message = typescript.flattenDiagnosticMessageText(diagnostic.messageText, "\n")
  if (!diagnostic.file || diagnostic.start === undefined) return { line: `error ${code}: ${message}` }
  const { line, character } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start)
  return {
    file: real(diagnostic.file.fileName),
    location: {
      file: diagnostic.file.fileName,
      line: line + 1,
      column: character,
      lineText: diagnostic.file.text.split(/\r?\n/)[line],
      length: 1,
    },
    line: `${shown(rootDir, diagnostic.file.fileName)}(${line + 1},${character + 1}): error ${code}: ${message}`,
  }
}

function isComponent(typescript: typeof ts, node: ts.ClassDeclaration | ts.ClassExpression): boolean {
  return (typescript.getDecorators(node) ?? []).some(({ expression }) => {
    if (!typescript.isCallExpression(expression)) return false
    const callee = expression.expression
    if (typescript.isIdentifier(callee)) return callee.text === "Component"
    return typescript.isPropertyAccessExpression(callee) && callee.name.text === "Component"
  })
}

/** What a default export is when it is not a `@Component` class; `undefined` when it is one. */
function found(typescript: typeof ts, node: ts.Node): string | undefined {
  if (typescript.isExportAssignment(node)) return found(typescript, node.expression)
  if (typescript.isVariableDeclaration(node))
    return node.initializer ? found(typescript, node.initializer) : "undefined"
  if (
    typescript.isParenthesizedExpression(node) ||
    typescript.isAsExpression(node) ||
    typescript.isSatisfiesExpression(node)
  )
    return found(typescript, node.expression)
  if (typescript.isClassDeclaration(node) || typescript.isClassExpression(node))
    return isComponent(typescript, node) ? undefined : "class without @Component"
  if (typescript.isFunctionLike(node)) return "function"
  if (typescript.isObjectLiteralExpression(node)) return "object"
  if (typescript.isArrayLiteralExpression(node)) return "array"
  if (typescript.isStringLiteralLike(node) || typescript.isTemplateExpression(node)) return "string"
  if (typescript.isNumericLiteral(node)) return "number"
  return "other value"
}

/** A page, layout, app root or error page default-exports a `@Component` class. */
function defaultExportErrors(
  typescript: typeof ts,
  program: ts.Program,
  rootDir: string,
  roots: readonly string[],
): Problem[] {
  const checker = program.getTypeChecker()
  const app = join(rootDir, "app")
  const errors: Problem[] = []
  for (const file of roots) {
    const rel = shown(app, file)
    const island = ISLAND.test(file.split(sep).join("/")) && !DECLARATION.test(rel)
    const entry = ENTRY.exec(rel)
    if (!island && (!entry || DECLARATION.test(rel))) continue
    const source = program.getSourceFile(file)
    const module = source && checker.getSymbolAtLocation(source)
    const exported = module && checker.tryGetMemberInModuleExports("default", module)
    if (!exported) continue
    const symbol = exported.flags & typescript.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported
    const node = symbol.valueDeclaration ?? symbol.declarations?.[0]
    const kind = node ? found(typescript, node) : "undefined"
    if (kind !== undefined)
      errors.push({
        file: real(file),
        line: `${shown(rootDir, file)}: the default export of an Angular ${island ? "island" : KINDS[entry![1] ?? entry![2]!]} must be a class with @Component (found: ${kind})`,
      })
  }
  return errors
}

/** `./x.scss` as a component names it: the style file relative to the file that names it. */
function asWritten(containingFile: string, resourceFile: string): string {
  const path = relative(dirname(containingFile), resourceFile).split(sep).join("/")
  return path.startsWith("../") ? path : `./${path}`
}

interface HostOptions {
  rootDir: string
  preprocessStyle: AdapterBuildContext["preprocessStyle"]
  /** Receives each emitted `.js` and map under the real path of its source. */
  files: Map<string, AngularEmit>
  /** Each resource the program reads, and each file a preprocessed style file imported (`dependencies`) with that style file. */
  onResource?(file: string, from?: string): void
}

/**
 * The program's compiler host: the emit goes into `files`; resources are read through `readResource`, so Angular preloads
 * them and a `styleUrl` in a style language goes through `preprocessStyle`.
 */
function compilerHost(ng: Angular, options: AngularCli.CompilerOptions, setup: HostOptions): AngularCli.CompilerHost {
  const host = ng.cli.createCompilerHost({ options })
  host.writeFile = (fileName, text, _bom, _onError, sources) => {
    const source = sources?.[0]
    if (!source) return
    const key = real(source.fileName)
    const entry = setup.files.get(key) ?? { code: "" }
    if (fileName.endsWith(".map")) entry.map = text
    else if (fileName.endsWith(".d.ts")) entry.types = text
    else if (/\.[cm]?js$/.test(fileName)) entry.code = text.replace(MAP_COMMENT, "")
    else return
    setup.files.set(key, entry)
  }
  host.readResource = (file) => {
    const text = host.readFile(file)
    if (text === undefined) throw new Error(`${shown(setup.rootDir, file)}: cannot be read`)
    setup.onResource?.(file)
    return text
  }
  host.transformResource = async (data, context) => {
    const file = context.resourceFile
    const lang = file ? STYLE_LANG.exec(file)?.[1] : undefined
    if (!file || !lang) return null
    if (!setup.preprocessStyle)
      throw new DiagnosticError(HAMUR_E4604, {
        file: shown(setup.rootDir, context.containingFile),
        styleUrl: asWritten(context.containingFile, file),
        preprocessor: PREPROCESSED[lang]!,
      })
    const css = await setup.preprocessStyle({ lang, code: data, file })
    for (const dependency of css.dependencies) setup.onResource?.(dependency, file)
    return { content: css.code }
  }
  return host
}

/** The errors among `diagnostics`; warnings are not printed. */
const errorsOf = (ng: Angular, diagnostics: readonly ts.Diagnostic[], rootDir: string): Problem[] =>
  diagnostics
    .filter((diagnostic) => diagnostic.category === ng.ts.DiagnosticCategory.Error)
    .map((diagnostic) => diagnosticProblem(ng.ts, diagnostic, rootDir))

/** The lines of one message: an error that more than one check found is listed once. */
const linesOf = (problems: readonly Problem[]): string =>
  [...new Set(problems.map((problem) => problem.line))].join("\n")

function programFailure(problems: readonly Problem[]) {
  const error = new DiagnosticError(HAMUR_E4605, { problems: linesOf(problems) })
  const location = problems.find((problem) => problem.location)?.location
  return location ? Object.assign(error, { pluginLocation: location }) : error
}

/** The errors that belong to no file's own check. */
const programErrors = (ng: Angular, program: AngularCli.NgtscProgram, rootDir: string): Problem[] =>
  errorsOf(ng, [...program.getNgOptionDiagnostics(), ...program.getNgStructuralDiagnostics()], rootDir)

/**
 * Emits the source files whose real path `emits` keeps. TypeScript type-checks each file it emits in full, and in the
 * workspace the program also holds the core's sources that the package's own components import.
 */
function emitOnly(program: AngularCli.NgtscProgram, emits: (file: string, text: string) => boolean): void {
  program.emit({
    emitCallback: ({
      program: tsProgram,
      targetSourceFile,
      writeFile,
      cancellationToken,
      emitOnlyDtsFiles,
      customTransformers,
    }) =>
      targetSourceFile && !emits(real(targetSourceFile.fileName), targetSourceFile.text)
        ? { emitSkipped: true, diagnostics: [] }
        : tsProgram.emit(targetSourceFile, writeFile, cancellationToken, emitOnlyDtsFiles, customTransformers),
  })
}

interface ParsedFile {
  stamp: string
  file: ts.SourceFile
}

/**
 * Reads a source file from `parsed` while its stamp or its text stays the same; `stamp` is empty for a file that does not
 * change. A declaration file parsed again makes Angular compile and emit the whole program again, and `hamur dev` writes
 * its types again, often with the same text, whenever a file is added or removed.
 */
function reuseSourceFiles(
  host: AngularCli.CompilerHost,
  parsed: Map<string, ParsedFile>,
  stampOfFile: (file: string) => string,
): void {
  const read = host.getSourceFile.bind(host)
  host.getSourceFile = (fileName, language, onError, fresh) => {
    const stamp = stampOfFile(fileName)
    const hit = parsed.get(fileName)
    if (hit && hit.stamp === stamp && !fresh) return hit.file
    const file = read(fileName, language, onError, fresh)
    if (!file) return file
    const same = hit && !fresh && hit.file.text === file.text
    parsed.set(fileName, { stamp, file: same ? hit.file : file })
    return same ? hit.file : file
  }
}

/** One transform pass shares parsed files across the app, linked packages and generated modules. Only the emit crosses passes. */
const buildSources = new WeakMap<AdapterBuildContext, Map<string, ParsedFile>>()

export function sourcesOf(ctx: AdapterBuildContext): Map<string, ParsedFile> {
  let parsed = buildSources.get(ctx)
  if (!parsed) buildSources.set(ctx, (parsed = new Map()))
  return parsed
}

/**
 * One `NgtscProgram` over `roots`, emitted into memory for the files `emits` keeps: real source path to its JavaScript and, with `sourceMap`, its map.
 * With `diagnose` false the program's errors are not read, which a full check of a large program takes seconds to find.
 */
async function emitProgram(
  ng: Angular,
  rootDir: string,
  roots: readonly string[],
  options: AngularCli.CompilerOptions,
  preprocessStyle: AdapterBuildContext["preprocessStyle"],
  emits: (file: string, text: string) => boolean,
  parsed?: Map<string, ParsedFile>,
  check?: (program: ts.Program) => Problem[],
  sources: readonly string[] = [],
  diagnose = true,
): Promise<Map<string, AngularEmit>> {
  const files = new Map<string, AngularEmit>()
  const host = compilerHost(ng, options, { rootDir, preprocessStyle, files })
  resolveAsOwn(ng.ts, host, options, sources)
  if (parsed) reuseSourceFiles(host, parsed, parsedStampOf)
  const program = new ng.cli.NgtscProgram(roots, options, host)
  await program.loadNgStructureAsync()
  const problems = diagnose
    ? [
        ...programErrors(ng, program, rootDir),
        ...errorsOf(ng, program.getNgSemanticDiagnostics(), rootDir),
        ...(check?.(program.getTsProgram()) ?? []),
      ]
    : []
  if (problems.length) throw programFailure(problems)
  // A page's `#server` pulls `server/` into the program; its emit must not replace the server files in the client build.
  const server = `${real(join(rootDir, "server"))}${sep}`
  emitOnly(program, (file, text) => emits(file, text) && !file.startsWith(server))
  return files
}

function readConfig(typescript: typeof ts, file: string): Record<string, unknown> | undefined {
  if (!existsSync(file)) return undefined
  const read = typescript.readConfigFile(slashPath(file), typescript.sys.readFile)
  if (read.error)
    throw new DiagnosticError(HAMUR_E4606, {
      file,
      text: typescript.flattenDiagnosticMessageText(read.error.messageText, "\n"),
    })
  return read.config as Record<string, unknown>
}

/** `<buildDir>/tsconfig.app.json`, the app's `angularCompilerOptions`, then the options that win. */
function compilerOptions(typescript: typeof ts, ctx: AdapterBuildContext): AngularCli.CompilerOptions {
  const appFile = join(ctx.buildDir, "tsconfig.app.json")
  const app = readConfig(typescript, appFile)
  const base: ts.CompilerOptions = app
    ? typescript.parseJsonConfigFileContent(app, typescript.sys, dirname(appFile)).options
    : {
        moduleResolution: typescript.ModuleResolutionKind.Bundler,
        lib: ["lib.esnext.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
        types: [],
        strict: true,
        skipLibCheck: true,
        allowImportingTsExtensions: true,
      }
  const angular = (readConfig(typescript, join(ctx.rootDir, "tsconfig.json"))?.angularCompilerOptions ?? {}) as Record<
    string,
    unknown
  >
  return {
    ...base,
    ...angular,
    ...workspaceRoot(ctx, base),
    compilationMode: "full",
    strictTemplates: true,
    module: typescript.ModuleKind.ESNext,
    target: typescript.ScriptTarget.ES2022,
    declaration: false,
    noEmit: false,
    emitDeclarationOnly: false,
    noEmitOnError: false,
    sourceMap: ctx.dev,
    inlineSources: ctx.dev,
    ...(ctx.hmr ? { _enableHmr: true } : {}),
  }
}

/** The options of a `tsconfig.json` that change what the compiler emits, which a source package takes from its own file. */
const PACKAGE_EMIT_OPTIONS = [
  "useDefineForClassFields",
  "experimentalDecorators",
  "emitDecoratorMetadata",
  "importHelpers",
  "noEmitHelpers",
  "downlevelIteration",
  "verbatimModuleSyntax",
  "preserveConstEnums",
] as const

/** The emit options of the package's own `tsconfig.json`, with the `extends` it names; `undefined` for a package that has none. */
function packageEmitOptions(typescript: typeof ts, dir: string): ts.CompilerOptions | undefined {
  const file = join(dir, "tsconfig.json")
  const config = readConfig(typescript, file)
  if (!config) return undefined
  const { options } = typescript.parseJsonConfigFileContent(
    { ...config, files: [], include: [] },
    typescript.sys,
    dir,
    undefined,
    file,
  )
  return {
    ...Object.fromEntries(PACKAGE_EMIT_OPTIONS.map((name) => [name, options[name]])),
    ...(options.target === undefined ? {} : { target: options.target }),
  }
}

interface PackageEmit {
  stamp: string
  files: Map<string, AngularEmit>
}

/** Decorated sources with package-specific options need the app's checks but only their own program's emit. */
function packagePrograms(ng: Angular, ctx: AdapterBuildContext) {
  return sourceDirs(ctx).map((prefix) => ({
    prefix,
    options: packageEmitOptions(ng.ts, prefix.slice(0, -1)),
    roots: new Set<string>(),
  }))
}

/**
 * Emits the decorated files of each Angular package linked in source under the emit options of that package's own
 * `tsconfig.json`, in a program of its own: the options of a program apply to every file in it, and a class field set from a
 * base constructor is only kept when `useDefineForClassFields` is what the package was written for.
 * In dev a package whose files did not change keeps its last emit and these programs skip diagnostics.
 */
async function emitPackages(
  ng: Angular,
  ctx: AdapterBuildContext,
  options: AngularCli.CompilerOptions,
  files: Map<string, AngularEmit>,
  parsed: Map<string, ParsedFile> | undefined,
  linked: ReturnType<typeof packagePrograms>,
  dev?: { cache: Map<string, PackageEmit>; modified: boolean },
): Promise<void> {
  const packages = linked.map(({ prefix }) => prefix)
  for (const { prefix, options: own, roots: selected } of linked) {
    if (!own) continue
    for (const file of files.keys()) if (file.startsWith(prefix)) selected.add(file)
    const roots = [...selected]
    if (!roots.length) continue
    const stamp = roots
      .map((file) => `${file}:${stampOf(file)}`)
      .sort()
      .join("\n")
    let emitted = dev && !dev.modified ? dev.cache.get(prefix) : undefined
    if (emitted?.stamp !== stamp) {
      const packageOptions = { ...options, ...own }
      emitted = {
        stamp,
        files: await emitProgram(
          ng,
          ctx.rootDir,
          roots,
          packageOptions,
          ctx.preprocessStyle,
          (file, text) => file.startsWith(prefix) && DECORATED.test(text),
          packageOptions.target === options.target ? parsed : undefined,
          undefined,
          packages,
          !dev,
        ),
      }
      dev?.cache.set(prefix, emitted)
    }
    for (const [file, emit] of emitted.files) files.set(file, emit)
  }
}

const programs = new Map<string, { stamp: string; files: Promise<Map<string, AngularEmit>> }>()

/**
 * The app's program, shared by the client and server builds of one `hamur build`: the client and server steps
 * find the same roots unchanged and take the same emit; a later build in the process whose roots changed compiles again.
 */
export function angularProgram(ctx: AdapterBuildContext): Promise<Map<string, AngularEmit>> {
  const roots = rootNames(ctx)
  const stamp = roots
    .map((file) => {
      const stat = statSync(file)
      return `${file}:${stat.size}:${stat.mtimeMs}`
    })
    .join("\n")
  const key = `${ctx.rootDir}\0${ctx.buildDir}\0${ctx.dev}`
  const hit = programs.get(key)
  if (hit?.stamp === stamp) return hit.files
  const emits = emitScope(ctx)
  const files = loadAngular(ctx.rootDir).then(async (ng) => {
    const options = compilerOptions(ng.ts, ctx)
    const parsed = ctx.dev ? undefined : sourcesOf(ctx)
    const linked = packagePrograms(ng, ctx)
    const emitted = await emitProgram(
      ng,
      ctx.rootDir,
      roots,
      options,
      ctx.preprocessStyle,
      (file, text) => {
        if (!emits(file, text)) return false
        const pkg = linked.find(({ prefix, options }) => options && file.startsWith(prefix))
        if (!pkg || !DECORATED.test(text)) return true
        pkg.roots.add(file)
        return false
      },
      parsed,
      (program) => defaultExportErrors(ng.ts, program, ctx.rootDir, roots),
      linked.map(({ prefix }) => prefix),
    )
    // At 5,698 parsed files, collecting the finished app program before package emit freed 2.9 GiB in 0.7 s.
    if (parsed && parsed.size >= 5_000) Bun.gc(true)
    await emitPackages(ng, ctx, options, emitted, parsed, linked)
    return emitted
  })
  programs.set(key, { stamp, files })
  return files
}

const stampOf = (file: string): string => {
  const stat = statSync(file, { throwIfNoEntry: false })
  return stat ? `${stat.mtimeMs}:${stat.size}` : "missing"
}

/** The stamp a parsed file is reused under: an installed package does not change while the process runs. */
const parsedStampOf = (file: string): string => (INSTALLED.test(file) ? "" : stampOf(file))

const devPrograms = new Map<string, AngularDevProgram>()
const devBases = new Map<string, string>()

/** The one program of a `hamur dev` process for `rootDir` and `buildDir`, shared by every step that process makes. */
export function angularDevProgram(ctx: AdapterBuildContext): AngularDevProgram {
  const key = `${ctx.rootDir}\0${ctx.buildDir}`
  let program = devPrograms.get(key)
  if (!program) devPrograms.set(key, (program = new AngularDevProgram(ctx)))
  return program
}

/** The dev program of `rootDir` and `buildDir` once a load built it; the adapter's hooks read it. */
export const devProgramOf = (rootDir: string, buildDir: string): AngularDevProgram | undefined =>
  devPrograms.get(`${rootDir}\0${buildDir}`)

/** Drops the dev program and base URL of `rootDir` and `buildDir`: a closed `hamur dev` must not keep its whole `NgtscProgram`. */
export function releaseDevProgram(rootDir: string, buildDir: string): void {
  devPrograms.delete(`${rootDir}\0${buildDir}`)
  devBases.delete(`${rootDir}\0${buildDir}`)
}

/** `app.baseURL`, which the `modules:done` hook records for the `ɵɵgetReplaceMetadataURL` rewrite. */
export function setDevBaseURL(rootDir: string, buildDir: string, baseURL: string): void {
  devBases.set(`${rootDir}\0${buildDir}`, baseURL)
}

const HMR_URL = /(ɵɵgetReplaceMetadataURL\([^()]*?,\s*)import\.meta\.url\)/g
const HMR_LISTEN = /import\.meta\.hot\s*&&\s*import\.meta\.hot\.on\(\s*(["'])angular:component-update\1/g
const HMR_FIRST_LOAD = /\b([A-Za-z_$][\w$]*_HmrLoad)\(Date\.now\(\)\)/g
const HMR_FOOTER = `
import { onDevEvent as ɵhamurOnDevEvent } from "hamur/app";
function ɵhamurNgOn(event, handler) { queueMicrotask(() => ɵhamurOnDevEvent(event, handler)); }
`

/**
 * Angular's HMR initializer (`_enableHmr`) listens on `import.meta.hot` and resolves the update module
 * against `import.meta.url`. In the client its listener goes to `onDevEvent`, one microtask later since an app root runs before
 * the dev client entry makes the channel, and its base becomes `app.baseURL`; on the server its first load is dropped.
 */
export function rewriteHmrInitializer(code: string, target: "client" | "server", baseURL: string): string {
  if (target === "server") return code.replace(HMR_FIRST_LOAD, "void 0")
  const listened = code.replace(HMR_LISTEN, `ɵhamurNgOn("angular:component-update"`)
  if (listened === code) return code
  const base = `new URL(${JSON.stringify(baseURL)}, location.href).href`
  return `${listened.replace(HMR_URL, (_call, head: string) => `${head}${base})`)}${HMR_FOOTER}`
}

export interface AngularHotUpdate {
  /** Angular's id of the component, the URI-encoded `<file>@<ClassName>` its initializer compares. */
  id: string
  /** The update module `emitHmrUpdateModule` gave. */
  code: string
}

/**
 * Built on the first load, then built again with the last good `NgtscProgram` as `oldProgram` when a load finds a
 * root whose text, or a resource whose stamp, changed. Unchanged source files keep their `ts.SourceFile`, so Angular reuses
 * their analysis and emits only the files the change reaches. A file is type-checked when it is loaded: checking the whole
 * program takes over a second, and an error only shows on the file that has it.
 */
export class AngularDevProgram {
  /** The real paths the last build emitted. */
  emitted: string[] = []
  private readonly ctx: AdapterBuildContext
  private readonly root: string
  /** The folders whose new files the program takes: `app/` and the library folders of the layers. */
  private readonly sources: string[]
  private readonly emits: (path: string, text: string) => boolean
  private readonly files = new Map<string, AngularEmit>()
  /** The last emit of each Angular package linked in source, by folder. */
  private readonly packages = new Map<string, PackageEmit>()
  /** Real path of each source file of the program to the text it compiled. */
  private readonly texts = new Map<string, string>()
  /** Real path of each source file of the program to its name there. */
  private readonly fileNames = new Map<string, string>()
  /** Each resource the program read (templates, style files, a style file's imports) to its stamp when read. */
  private readonly resources = new Map<string, string>()
  /** A style file's import to the style files that import it: Angular tracks the style file, not its imports. */
  private readonly importers = new Map<string, Set<string>>()
  /** The files every program of this `hamur dev` parsed, also the ones of the generated modules: each reads the same thousands of declaration files. */
  readonly sourceFiles = new Map<string, ParsedFile>()
  /** Real path of each component file to the real paths of the resources it reads (`getResourceDependencies`). */
  private readonly resourcesOf = new Map<string, Set<string>>()
  /** Real path of each file checked since the last build to its errors. */
  private readonly checked = new Map<string, Problem[]>()
  /** Component files a hot update left with errors. */
  private readonly broken = new Set<string>()
  private options: AngularCli.CompilerOptions | undefined
  private program: AngularCli.NgtscProgram | undefined
  private problems: Problem[] = []
  private failure: Error | undefined
  private built = false
  private queue: Promise<void> = Promise.resolve()

  constructor(ctx: AdapterBuildContext) {
    this.ctx = ctx
    this.root = `${real(ctx.rootDir)}${sep}`
    this.sources = [join(ctx.rootDir, "app"), ...(ctx.roots ?? [])].map((dir) => `${real(dir)}${sep}`)
    this.emits = emitScope(ctx)
  }

  /** The emit of `path` (a real path) after any build its load calls for; throws the program's errors for that file. */
  async load(path: string): Promise<AngularEmit | undefined> {
    const text = existsSync(path) ? readFileSync(path, "utf8") : undefined
    if (!this.emits(path, text ?? "")) return undefined
    const next = this.queue.then(async () => {
      const modified = this.modifiedResources()
      if (this.built && modified.length === 0 && !this.stale(path, text)) return
      await this.build(modified)
    })
    this.queue = next.catch(() => {})
    await next
    if (this.failure) throw this.failure
    if (!this.texts.has(path)) return undefined
    const problems = await this.problemsOf(path)
    if (problems.length) throw programFailure(problems)
    return this.files.get(path)
  }

  private async problemsOf(path: string): Promise<Problem[]> {
    const { program } = this
    const fileName = this.fileNames.get(path)
    let own = this.checked.get(path)
    if (!own && program && fileName !== undefined) {
      const ng = await loadAngular(this.ctx.rootDir)
      own = errorsOf(ng, program.getNgSemanticDiagnostics(fileName), this.ctx.rootDir)
      if (program === this.program) this.checked.set(path, own)
    }
    return [...this.problems.filter((problem) => problem.file === undefined || problem.file === path), ...(own ?? [])]
  }

  private stale(path: string, text: string | undefined): boolean {
    const compiled = this.texts.get(path)
    if (compiled !== undefined) return compiled !== text
    return (
      text !== undefined &&
      this.sources.some((dir) => path.startsWith(dir)) &&
      SCRIPT.test(path) &&
      !/\.d\.[cm]?ts$/.test(path)
    )
  }

  /** The stamps of the resources the components of `path` read, so `hamur dev`'s cache misses after an edit of one. */
  version(path: string): string {
    const files = this.resourcesOf.get(path)
    if (!files) return ""
    return [...files, ...this.styleImportsOf(files)]
      .sort()
      .map((file) => `${file}:${stampOf(file)}`)
      .join("\n")
  }

  /** Real paths of the component files that read `file`, a resource or a file a style resource imports; none for any other file. */
  dependentsOf(file: string): string[] {
    const path = real(file)
    return [...this.resourcesOf.keys()].filter((component) => this.reads(component, path))
  }

  /**
   * Builds the program again for an edit of `file` and gives the update module of each component that
   * reads it. A component left with errors is in `reload` instead, so Bun loads it again and shows the error, and once more
   * after the fix; a file that is no resource gives neither.
   */
  async hotUpdate(file: string): Promise<{ updates: AngularHotUpdate[]; reload: string[] }> {
    const path = real(file)
    const resources = [...this.resources.keys()].filter((resource) => real(resource) === path)
    if (!resources.length) return { updates: [], reload: [] }
    const next = this.queue.then(async () => {
      const modified = this.modifiedResources()
      if (modified.length) await this.build(modified)
    })
    this.queue = next.catch(() => {})
    await next
    const components = this.dependentsOf(path)
    const program = this.program
    const failing: string[] = []
    for (const component of components)
      if (this.failure || !program || (await this.problemsOf(component)).length) failing.push(component)
    if (failing.length || !program) {
      for (const component of failing) this.broken.add(component)
      return { updates: [], reload: failing }
    }
    const reload = components.filter((component) => this.broken.delete(component))
    const ng = await loadAngular(this.ctx.rootDir)
    const styles = resources.flatMap((resource) => [...(this.importers.get(resource) ?? [])])
    const nodes = new Set<ts.Declaration>()
    for (const resource of [...resources, ...styles]) {
      for (const node of program.compiler.getComponentsWithTemplateFile(resource)) nodes.add(node)
      for (const node of program.compiler.getComponentsWithStyleFile(resource)) nodes.add(node)
    }
    const updates: AngularHotUpdate[] = []
    for (const node of nodes) {
      if (!ng.ts.isClassDeclaration(node) || !node.name) continue
      const code = program.compiler.emitHmrUpdateModule(node)
      const name = node.name.text.replace(/[$]/g, "\\$&")
      const emitted = this.files.get(real(node.getSourceFile().fileName))?.code ?? ""
      const id = new RegExp(`"([^"]*%40${name})"`).exec(emitted)?.[1]
      if (code !== null && id) updates.push({ id, code })
    }
    return { updates, reload }
  }

  /** Whether the component file `component` reads `file`: one of its resources, or a file one of its style resources imports. */
  private reads(component: string, file: string): boolean {
    const files = this.resourcesOf.get(component)
    return !!files && (files.has(file) || this.styleImportsOf(files).includes(file))
  }

  /** Real paths of the files the style resources among `files` imported (their preprocessor `dependencies`). */
  private styleImportsOf(files: ReadonlySet<string>): string[] {
    const found: string[] = []
    for (const [dependency, importers] of this.importers)
      if ([...importers].some((importer) => files.has(real(importer)))) found.push(real(dependency))
    return found
  }

  private modifiedResources(): string[] {
    const modified = new Set<string>()
    for (const [file, stamp] of this.resources) {
      if (stampOf(file) === stamp) continue
      modified.add(file)
      for (const importer of this.importers.get(file) ?? []) modified.add(importer)
    }
    return [...modified]
  }

  private async build(modified: string[]): Promise<void> {
    const ng = await loadAngular(this.ctx.rootDir)
    const options = (this.options ??= compilerOptions(ng.ts, this.ctx))
    const roots = rootNames(this.ctx)
    const written = new Map<string, AngularEmit>()
    const host = compilerHost(ng, options, {
      rootDir: this.ctx.rootDir,
      preprocessStyle: this.ctx.preprocessStyle,
      files: written,
      onResource: (file, from) => {
        this.resources.set(file, stampOf(file))
        if (from) {
          const importers = this.importers.get(file) ?? new Set()
          this.importers.set(file, importers.add(from))
        }
      },
    })
    host.getModifiedResourceFiles = () => new Set(modified)
    resolveAsOwn(ng.ts, host, options, sourceDirs(this.ctx))
    reuseSourceFiles(host, this.sourceFiles, parsedStampOf)
    for (const file of modified) this.resources.set(file, stampOf(file))
    const program = new ng.cli.NgtscProgram(roots, options, host, this.program)
    this.built = true
    this.record(program)
    try {
      await program.loadNgStructureAsync()
    } catch (error) {
      this.failure = error instanceof Error ? error : new Error(String(error))
      return
    }
    this.failure = undefined
    this.resourcesOf.clear()
    for (const source of program.getTsProgram().getSourceFiles()) {
      if (source.isDeclarationFile) continue
      const resources = program.compiler.getResourceDependencies(source)
      if (resources.length) this.resourcesOf.set(real(source.fileName), new Set(resources.map(real)))
    }
    this.checked.clear()
    this.problems = [
      ...programErrors(ng, program, this.ctx.rootDir),
      ...defaultExportErrors(ng.ts, program.getTsProgram(), this.ctx.rootDir, roots),
    ]
    emitOnly(program, (path, text) => this.emits(path, text))
    await emitPackages(ng, this.ctx, options, written, this.sourceFiles, packagePrograms(ng, this.ctx), {
      cache: this.packages,
      modified: modified.length > 0,
    })
    this.program = program
    this.emitted = [...written.keys()].filter((file) => this.texts.has(file))
    for (const file of this.emitted) this.files.set(file, written.get(file)!)
  }

  /** The texts the program compiled, so a load of an unchanged file does not build again, even when the build fails. */
  private record(program: AngularCli.NgtscProgram): void {
    this.texts.clear()
    this.fileNames.clear()
    for (const source of program.getTsProgram().getSourceFiles()) {
      if (source.isDeclarationFile) continue
      const path = real(source.fileName)
      if (!path.startsWith(this.root) && !this.emits(path, source.text)) continue
      this.texts.set(path, source.text)
      this.fileNames.set(path, source.fileName)
    }
  }
}

/** The directories of `<buildDir>` where the core writes the modules the adapter generates. */
const GENERATED = ["svg", "markdown", "client-components", "server-components"] as const
type Generated = (typeof GENERATED)[number]

function generatedKind(ctx: AdapterBuildContext, id: string): Generated | undefined {
  const path = real(id)
  return GENERATED.find((dir) => path.startsWith(`${real(join(ctx.buildDir, dir))}${sep}`))
}

const generatedEmits = new Map<string, { hash: string; emit: Promise<AngularEmit> }>()

/**
 * A module the adapter generated is not a root of the app's program, which is made before the core writes it. It is its own
 * program of one root, compiled with the app's options and kept for as long as its text stays the same.
 */
function compileGenerated(ctx: AdapterBuildContext, id: string, code: string): Promise<AngularEmit> {
  const path = real(id)
  const hash = `${ctx.dev}\0${Bun.hash(code)}`
  const hit = generatedEmits.get(path)
  if (hit?.hash === hash) return hit.emit
  const emit = loadAngular(ctx.rootDir).then(async (ng) => {
    const files = await emitProgram(
      ng,
      ctx.rootDir,
      [path, ...generatedTypes(ctx.buildDir)],
      { ...compilerOptions(ng.ts, ctx), _enableHmr: false },
      ctx.preprocessStyle,
      (file) => file === path,
      ctx.dev ? angularDevProgram(ctx).sourceFiles : sourcesOf(ctx),
    )
    const emitted = files.get(path)
    if (!emitted)
      throw new Error(`${shown(ctx.rootDir, id)}: the Angular program emitted nothing for the generated module`)
    return emitted
  })
  generatedEmits.set(path, { hash, emit })
  emit.catch(() => {
    if (generatedEmits.get(path)?.emit === emit) generatedEmits.delete(path)
  })
  return emit
}

const WRAPPER = /^\/\* hamur-angular-component (\{.*\}) \*\//
const pascal = (segment: string) =>
  segment
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((part) => part[0]!.toUpperCase() + part.slice(1))
    .join("")

/** `components/base/Button.ts` → `BaseButton`, as the core names a component file. */
function componentName(path: string): string {
  const segments = path.split("/")
  if (segments.length > 1 && segments[segments.length - 1] === "index") segments.pop()
  return segments.map(pascal).join("")
}

type Suffix = "client" | "server"

/** The `app/components/**\/<name>.client.ts` or `.server.ts` file the core named `name`, for the build that was not given its path. */
function componentFile(rootDir: string, suffix: Suffix, name: string): string | undefined {
  const dir = join(rootDir, "app", "components")
  if (!existsSync(dir)) return undefined
  const end = new RegExp(`\\.${suffix}\\.[cm]?ts$`)
  return scripts(dir).find((file) => {
    const rel = relative(dir, file).split(sep).join("/")
    return end.test(rel) && componentName(rel.replace(end, "")) === name
  })
}

const componentFiles = (rootDir: string): string[] => {
  const dir = join(rootDir, "app", "components")
  return existsSync(dir) ? scripts(dir).filter((file) => /\.(?:client|server)\.[cm]?ts$/.test(file)) : []
}

interface WrapperSpec {
  kind: Suffix
  name: string
  target: "client" | "server"
  file?: string
}

/** The decorator is written through a constant so this file is not taken for a component of the package. */
const COMPONENT = "@Component"

/**
 * The module of a client-only or server-only component for one build, as TypeScript: a component with the selector and the
 * inputs of the real one and no template, which the app's program compiles. Its behaviour is `runtime/<target>` or `runtime/component/<target>`.
 */
async function wrapperSource(ctx: AdapterBuildContext, spec: WrapperSpec): Promise<string> {
  const file = spec.file ?? componentFile(ctx.rootDir, spec.kind, spec.name)
  if (!file) throw new DiagnosticError(HAMUR_E4607, { name: spec.name, kind: spec.kind })
  const emitted = ctx.dev ? await angularDevProgram(ctx).load(real(file)) : (await angularProgram(ctx)).get(real(file))
  const definition = emitted && readDefinition(emitted.code, (await loadAngular(ctx.rootDir)).ts)
  if (!definition) throw new DiagnosticError(HAMUR_E4608, { file: shown(ctx.rootDir, file), kind: spec.kind })
  const q = JSON.stringify
  const fields = definition.inputs.map((_, index) => `i${index}`)
  const call =
    spec.kind === "client"
      ? `clientComponent(${spec.target === "client" ? `() => import(${q(file)})` : ""})`
      : `serverComponent(${[q(spec.name), ...(spec.target === "server" ? ["component"] : [])].join(", ")})`
  return `import { Component, type OnChanges, type OnInit, type SimpleChanges } from "@angular/core";
import { ${spec.kind === "client" ? "clientComponent" : "serverComponent"} } from ${q(`@hamur/adapter-angular/runtime/${spec.kind === "client" ? "" : "component/"}${spec.target}`)};
${spec.kind === "server" && spec.target === "server" ? `import component from ${q(file)};\n` : ""}
const names: Record<string, string> = ${q(Object.fromEntries(fields.map((field, index) => [field, definition.inputs[index]])))};

${COMPONENT}({
  selector: ${q(selectorOf(definition.selectors))},
  template: "",
  inputs: ${q(fields.map((field, index) => `${field}: ${definition.inputs[index]}`))},
})
export default class Wrapper implements OnChanges, OnInit {
${fields.map((field) => `  ${field}: unknown = undefined;`).join("\n")}
  private readonly controller = ${call};

  ngOnChanges(changes: SimpleChanges): void {
    for (const [key, change] of Object.entries(changes)) this.controller.set(names[key]!, change.currentValue);
  }

  ngOnInit(): void {
    this.controller.init();
  }
}
`
}

/** The emitted code of a file of the program, of a module the adapter generated, or the wrapper of a client-only or server-only component; any other `.ts` goes on through the chain. */
export function compileStep(ctx: AdapterBuildContext): AdapterTransform {
  const reported = new WeakSet<object>()
  let files: Promise<Map<string, AngularEmit>> | undefined
  const dev = ctx.dev ? angularDevProgram(ctx) : undefined
  const key = `${ctx.rootDir}\0${ctx.buildDir}`
  return {
    name: "hamur-angular-compile",
    filter: { id: COMPILE_ID },
    ...(dev
      ? {
          version: (id: string) =>
            [
              dev.version(real(id)),
              ...(/^(?:client|server)-components$/.test(generatedKind(ctx, id) ?? "")
                ? componentFiles(ctx.rootDir).map((file) => `${file}:${stampOf(file)}`)
                : []),
            ].join("\n"),
        }
      : {}),
    async transform(source, { id }) {
      const kind = generatedKind(ctx, id)
      if (kind === "client-components" || kind === "server-components") {
        const marker = WRAPPER.exec(source)
        if (!marker) return undefined
        const wrapper = id.replace(/\.ts$/, ".wrapper.ts")
        const text = await wrapperSource(ctx, JSON.parse(marker[1]!) as WrapperSpec)
        if (!existsSync(wrapper) || readFileSync(wrapper, "utf8") !== text) writeFileSync(wrapper, text)
        const emitted = await compileGenerated(ctx, wrapper, text)
        return { code: emitted.code, ...(emitted.map ? { map: emitted.map } : {}), loader: "js" }
      }
      if (kind) {
        const emitted = await compileGenerated(ctx, id, source)
        return { code: emitted.code, ...(emitted.map ? { map: emitted.map } : {}), loader: "js" }
      }
      let emitted: AngularEmit | undefined
      try {
        if (dev) emitted = await dev.load(real(id))
        else {
          files ??= angularProgram(ctx)
          emitted = (await files).get(real(id))
        }
      } catch (error) {
        // Every module of the build awaits the same failed program; the build reports its error once.
        if (reported.has(error as object)) return undefined
        reported.add(error as object)
        throw error
      }
      if (!emitted) {
        if (ctx.target === "client") uncompiledDecorators(ctx, real(id), source)
        return undefined
      }
      const code = ctx.hmr ? rewriteHmrInitializer(emitted.code, ctx.target, devBases.get(key) ?? "/") : emitted.code
      return { code, ...(emitted.map ? { map: emitted.map } : {}), loader: "js" }
    },
  }
}

const ANGULAR_CORE = /from\s*["']@angular\/core["']/

/** The `package.json` that holds `file`, the nearest one above it. */
function packageOf(file: string): { dir: string; name: string } | undefined {
  for (let dir = dirname(file); ; dir = dirname(dir)) {
    try {
      const { name } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { name?: string }
      return { dir, name: name ?? dir }
    } catch {
      if (dirname(dir) === dir) return undefined
    }
  }
}

/** A file with Angular decorators that the program did not compile would reach the browser as JIT code, which Angular's runtime cannot run. */
function uncompiledDecorators(ctx: AdapterBuildContext, file: string, source: string): void {
  if (/\.(?:d|test)\.[cm]?ts$/.test(file) || !DECORATED.test(source) || !ANGULAR_CORE.test(source)) return
  if (file.startsWith(`${real(join(ctx.rootDir, "server"))}${sep}`)) return
  const owner = packageOf(file)
  const root = real(ctx.rootDir)
  throw new DiagnosticError(HAMUR_E4612, {
    package: owner?.name ?? "A package",
    file: shown(root, file),
    manifest: owner ? shown(root, join(owner.dir, "package.json")) : "its package.json",
  })
}

/** The package may be reached through a symlink, so the client runtime is matched by its path's tail and the import is relative to it. */
const CLIENT_RUNTIME = /[\\/]adapter-angular[\\/]src[\\/]runtime[\\/]client\.ts$/

/** In `hamur dev` the client runtime imports `./hydration-dev.ts` first, which feeds the hydration mismatch report; a build adds nothing. */
export function hydrationStep(): AdapterTransform {
  return {
    name: "hamur-angular-hydration",
    filter: { id: CLIENT_RUNTIME },
    transform: (code) => `import "./hydration-dev.ts"; ${code}`,
  }
}

const linked = new Map<string, { source: string; code: string }>()

/** Angular's linker on a partial-compiled package file (`ɵɵngDeclare*`), kept per path and source for the life of the process. */
export function linkStep(ctx: AdapterBuildContext): AdapterTransform {
  return {
    name: "hamur-angular-link",
    filter: { id: LINK_ID },
    async transform(code, { id }) {
      const ng = await loadAngular(ctx.rootDir)
      if (!ng.needsLinking(id, code)) return undefined
      const hit = linked.get(id)
      if (hit?.source === code) return hit.code
      const result = await ng.babel.transformAsync(code, {
        filename: id,
        plugins: [ng.linkerPlugin],
        configFile: false,
        babelrc: false,
        compact: false,
        sourceMaps: false,
      })
      const out = result?.code ?? code
      linked.set(id, { source: code, code: out })
      return out
    },
  }
}

/**
 * The components of `packageDirs` in `compilationMode: "partial"`, as `scripts/release.ts` publishes them, compiled by one program
 * with the Angular `from` installs: real source path to JavaScript and declarations.
 */
export async function compilePartial(packageDirs: readonly string[], from: string): Promise<Map<string, AngularEmit>> {
  const ng = await loadAngular(from)
  const roots = packageDirs
    .flatMap((dir) => scripts(join(dir, "src")))
    .filter((file) => !file.endsWith(".test.ts") && DECORATED.test(readFileSync(file, "utf8")))
  const own = new Set(roots.map(real))
  const files = await emitProgram(
    ng,
    from,
    roots,
    {
      compilationMode: "partial",
      module: ng.ts.ModuleKind.ESNext,
      target: ng.ts.ScriptTarget.ES2022,
      moduleResolution: ng.ts.ModuleResolutionKind.Bundler,
      lib: ["lib.esnext.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
      types: [],
      strict: true,
      strictTemplates: true,
      skipLibCheck: true,
      allowImportingTsExtensions: true,
      declaration: true,
      noEmit: false,
    },
    undefined,
    (file) => own.has(file),
  )
  return new Map(
    roots.flatMap((file) => {
      const emitted = files.get(real(file))
      return emitted ? [[real(file), emitted] as const] : []
    }),
  )
}
