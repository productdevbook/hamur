import { lstat, mkdir, readdir } from "node:fs/promises"
import { basename, dirname, join, relative, resolve, sep } from "node:path"
import pkg from "../../../package.json" with { type: "json" }
import { realPath } from "../../build/paths.ts"
import { jsxOf } from "../../build/source-scan.ts"
import { detectFramework } from "../../config/detect.ts"
import { CONFIG_FILE_NAMES } from "../../config/file-names.ts"
import {
  ArchiveError,
  archiveDisplay,
  archiveSource,
  archiveToken,
  fetchArchive,
  isArchiveSpec,
  type ArchiveSource,
} from "../../shared/archive-fetch.ts"
import { resourceName } from "../../shared/platform-name.ts"
import { slashPath } from "../../shared/slash-path.ts"
import { writeAgents } from "../agents.ts"
import { FIRST_PARTY_MODULES, findFirstPartyModule } from "../modules.ts"
import { confirm, multiselect, PromptCancel, select } from "../prompt.ts"
import { fetchTheme, parseTheme, THEME_LIBRARIES, type ThemeApp } from "../theme.ts"
import { CliError, defineCommand, type CommandContext } from "../types.ts"
import type { Output } from "../output.ts"
import { registryURL } from "../upgrade.ts"
import { addDependencies, addToModules, assertSupports, resolveTarget, type Target } from "./module.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"

const TEMPLATES = join(import.meta.dir, "../../../templates")

interface Library {
  dependencies: string[]
  devDependencies: string[]
  /** The `templateVersions` key whose version `typescript` gets; `vue-tsc`, `svelte-check` and `ngc` need TypeScript 6. */
  typescript?: string
}

const LIBRARIES: Record<string, Library> = {
  react: { dependencies: ["react", "react-dom"], devDependencies: ["@types/react", "@types/react-dom"] },
  vue: { dependencies: ["vue"], devDependencies: ["vue-tsc"], typescript: "typescript6" },
  preact: { dependencies: ["preact", "preact-render-to-string"], devDependencies: [] },
  svelte: { dependencies: ["svelte"], devDependencies: ["svelte-check"], typescript: "typescript6" },
  solid: {
    dependencies: ["solid-js", "@solidjs/web", "@solidjs/babel-plugin", "@babel/core", "@babel/preset-typescript"],
    devDependencies: [],
  },
  html: { dependencies: [], devDependencies: [] },
  angular: {
    dependencies: [
      "@angular/common",
      "@angular/compiler",
      "@angular/compiler-cli",
      "@angular/core",
      "@angular/platform-browser",
      "@angular/platform-server",
      "rxjs",
    ],
    devDependencies: [],
    typescript: "typescript6",
  },
  qwik: { dependencies: ["@qwik.dev/core"], devDependencies: [] },
}

const versions: Record<string, string> = pkg.hamur.templateVersions

function versionOf(name: string): string {
  const version = versions[name]
  if (!version) throw new CliError("HAMUR_E0144", diagnostic("HAMUR_E0144", { name }))
  return version
}

function pick(names: string[], versionKeys: Record<string, string> = {}): Record<string, string> {
  return Object.fromEntries(names.sort().map((name) => [name, versionOf(versionKeys[name] ?? name)]))
}

function packageName(dir: string): string {
  const name = basename(resolve(dir))
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[-._]+|-+$/g, "")
  return name || "hamur-app"
}

const PACKAGE_MANAGERS = ["bun", "npm", "pnpm", "yarn"]

interface Starter {
  name: string
  description: string
  libraries: string[]
}

/** `basic` and the starters of `@hamur/starters`; a test keeps it equal to their `starter.json` files. */
const starters: Starter[] = pkg.hamur.starters

/** The tool that ran `npm create`, `pnpm create`, `yarn create` or `bun create`, else `bun`. */
function defaultPackageManager(env: Record<string, string | undefined> = process.env): string {
  const name = (env.npm_config_user_agent ?? "").split("/")[0] ?? ""
  return PACKAGE_MANAGERS.includes(name) ? name : "bun"
}

async function templateFiles(template: string): Promise<Map<string, Uint8Array>> {
  const files = new Map<string, Uint8Array>()
  for await (const path of new Bun.Glob("**/*").scan({ cwd: template, dot: true, onlyFiles: true }))
    // Bun.Glob names a nested file with `\` on Windows; the link check splits on `/`, and themes and modules add under it.
    files.set(slashPath(path), await Bun.file(join(template, path)).bytes())
  return files
}

/** How `init` words an archive refusal: `label` names the archive, `download` starts a failed download. */
function archiveMessage(error: unknown, label: string, what: string): unknown {
  if (!(error instanceof ArchiveError)) return error
  const { problem, value } = error
  if (problem === "download") return new CliError("HAMUR_E0145", diagnostic("HAMUR_E0145", { what, detail: value }))
  if (problem === "too-large") return new CliError("HAMUR_E0146", diagnostic("HAMUR_E0146", { label, value }))
  if (problem === "unpacked") return new CliError("HAMUR_E0147", diagnostic("HAMUR_E0147", { label, value }))
  if (problem === "files") return new CliError("HAMUR_E0148", diagnostic("HAMUR_E0148", { label, value }))
  if (problem === "unsafe")
    return new CliError("HAMUR_E0149", diagnostic("HAMUR_E0149", { label, value: JSON.stringify(value) }))
  if (problem === "link")
    return new CliError("HAMUR_E0150", diagnostic("HAMUR_E0150", { label, value: JSON.stringify(value) }))
  return new CliError("HAMUR_E0151", diagnostic("HAMUR_E0151", { label, value: JSON.stringify(value) }))
}

function templateSource(spec: string, display: string): ArchiveSource {
  try {
    return archiveSource(spec)
  } catch (error) {
    if (!(error instanceof ArchiveError)) throw error
    if (error.problem === "spec")
      throw new CliError("HAMUR_E0152", diagnostic("HAMUR_E0152", { spec: JSON.stringify(spec), value: error.value }))
    if (error.problem === "credentials")
      throw new CliError("HAMUR_E0153", diagnostic("HAMUR_E0153", { display: JSON.stringify(display) }))
    throw new CliError("HAMUR_E0154", diagnostic("HAMUR_E0154", { display: JSON.stringify(display) }))
  }
}

const hasRoot = (files: Map<string, Uint8Array>) =>
  files.has("package.json") || CONFIG_FILE_NAMES.some((name) => files.has(name))

/** A template's own `package.json` must be JSON, so a broken one fails here and not in the first install or build. */
function assertManifest(files: Map<string, Uint8Array>, label: string): void {
  const manifest = files.get("package.json")
  if (!manifest) return
  try {
    JSON.parse(new TextDecoder().decode(manifest))
  } catch (error) {
    throw new CliError(
      "HAMUR_E0155",
      diagnostic("HAMUR_E0155", { label, error: error instanceof Error ? error.message : String(error) }),
    )
  }
}

async function starterFiles(starter: Starter, framework: string): Promise<Map<string, Uint8Array>> {
  const registry = registryURL()
  const release = "@hamur/starters " + pkg.version
  const source: ArchiveSource = {
    url: registry.url + "/@hamur/starters/-/starters-" + pkg.version + ".tgz",
    strip: true,
    subdir: [starter.name, framework],
    name: starter.name,
  }
  let files: Map<string, Uint8Array>
  try {
    files = await fetchArchive(source, undefined)
  } catch (error) {
    if (error instanceof ArchiveError && error.problem === "download")
      throw new CliError(
        "HAMUR_E0145",
        diagnostic("HAMUR_E0145", { what: release, detail: error.value.replaceAll(registry.url, registry.shown) }),
      )
    throw archiveMessage(error, "The " + release + " archive", release)
  }
  if (!hasRoot(files))
    throw new CliError("HAMUR_E0156", diagnostic("HAMUR_E0156", { release, starter: starter.name, framework }))
  assertManifest(files, "The " + release + " archive")
  return files
}

async function remoteTemplateFiles(source: ArchiveSource, display: string): Promise<Map<string, Uint8Array>> {
  const label = "Template archive " + JSON.stringify(display)
  let files: Map<string, Uint8Array>
  try {
    files = await fetchArchive(source, archiveToken(source.url, undefined, process.env.HAMUR_LAYER_AUTH))
  } catch (error) {
    throw archiveMessage(error, label, "the template " + JSON.stringify(display))
  }
  if (!hasRoot(files)) throw new CliError("HAMUR_E0157", diagnostic("HAMUR_E0157", { label }))
  assertManifest(files, label)
  return files
}

/**
 * Refuses before anything is written when a path init writes, or a directory on the way to it, is a symbolic link, when one file of the
 * template sits inside another, or when a file would land on a folder or below a file of the target.
 */
async function assertWritable(dir: string, paths: string[]): Promise<void> {
  const listed = new Set(paths)
  for (const path of paths) {
    const parts = path.split("/")
    for (let depth = 1; depth < parts.length; depth++) {
      const at = parts.slice(0, depth).join("/")
      if (listed.has(at))
        throw new CliError(
          "HAMUR_E0158",
          diagnostic("HAMUR_E0158", { at: JSON.stringify(at), path: JSON.stringify(path) }),
        )
    }
    for (let depth = 1; depth <= parts.length; depth++) {
      const at = parts.slice(0, depth).join("/")
      const stats = await lstat(join(dir, at)).catch(() => undefined)
      if (!stats) break
      if (stats.isSymbolicLink())
        throw new CliError("HAMUR_E0159", diagnostic("HAMUR_E0159", { path: `${at} in ${dir}`, command: "init" }))
      if (depth < parts.length && !stats.isDirectory())
        throw new CliError("HAMUR_E0160", diagnostic("HAMUR_E0160", { at, dir, path }))
      if (depth === parts.length && stats.isDirectory())
        throw new CliError("HAMUR_E0161", diagnostic("HAMUR_E0161", { path, dir }))
    }
  }
}

const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })

/** `{{name}}` becomes the package name, and `{{name:resource}}` the name of a Worker or a bucket, in every file that holds no NUL byte and is UTF-8. */
function named(bytes: Uint8Array, name: string): Uint8Array | string {
  if (bytes.includes(0)) return bytes
  try {
    return utf8.decode(bytes).replaceAll("{{name}}", name).replaceAll("{{name:resource}}", resourceName(name))
  } catch {
    return bytes
  }
}

/** Writes exactly `files` (the `--force` scope), after `assertWritable` checked every path. */
async function writeApp(dir: string, files: Map<string, Uint8Array>, name: string, also: string[] = []): Promise<void> {
  const written = new Map<string, Uint8Array>()
  for (const [path, bytes] of files) written.set(path === "_gitignore" ? ".gitignore" : path, bytes)
  await assertWritable(dir, [...new Set([...written.keys(), ...also])])
  const root = resolve(dir)
  for (const path of written.keys()) {
    if (!resolve(root, path).startsWith(root + sep))
      throw new CliError("HAMUR_E0162", diagnostic("HAMUR_E0162", { path, dir }))
  }
  for (const [path, bytes] of written) {
    const target = resolve(root, path)
    await mkdir(dirname(target), { recursive: true })
    await Bun.write(target, named(bytes, name))
  }
}

const NESTED_PAGE: Record<string, string> = {
  react: "*.tsx",
  preact: "*.tsx",
  solid: "*.tsx",
  qwik: "*.tsx",
  vue: "*.vue",
  svelte: "*.svelte",
  html: "*.ts",
  angular: "*.ts",
}
const EXTENSIONS: Record<string, string> = {
  vue: "Vue.volar",
  svelte: "svelte.svelte-vscode",
  angular: "Angular.ng-template",
}
const AGENT_FILES = ["AGENTS.md", ".vscode/settings.json", ".vscode/extensions.json"]

/** The files of `.vscode/` as text, by path. */
function vscodeFiles(framework: string): Record<string, string> {
  const settings = {
    "explorer.fileNesting.enabled": true,
    "explorer.fileNesting.patterns": { [NESTED_PAGE[framework] ?? "*.ts"]: "${capture}.load.ts" },
  }
  const extension = EXTENSIONS[framework]
  return {
    ".vscode/settings.json": JSON.stringify(settings, null, 2) + "\n",
    ".vscode/extensions.json": JSON.stringify({ recommendations: extension ? [extension] : [] }, null, 2) + "\n",
  }
}

/** `AGENTS.md` by `hamur agents`' function and the `.vscode/` files, which an existing one keeps. */
async function writeAgentFiles(
  dir: string,
  framework: string,
  manager: string,
  existed: Set<string>,
  out: Output,
): Promise<void> {
  out.line((await writeAgents(dir, { framework, manager })).line)
  for (const [path, text] of Object.entries(vscodeFiles(framework))) {
    if (await Bun.file(join(dir, path)).exists()) {
      if (existed.has(path)) out.line("Kept " + path)
      continue
    }
    await mkdir(dirname(join(dir, path)), { recursive: true })
    await Bun.write(join(dir, path), text)
  }
}

function basicManifest(name: string, framework: string, library: Library): Uint8Array {
  const manifest = {
    name,
    private: true,
    type: "module",
    imports: { "#app/*": "./app/*", "#shared/*": "./shared/*" },
    scripts: {
      dev: "hamur dev",
      build: "hamur build",
      preview: "hamur preview",
      typecheck: "hamur typecheck",
      test: "bun test",
      postinstall: "hamur typegen",
    },
    dependencies: pick(["hamur", "@hamur/adapter-" + framework, ...library.dependencies]),
    devDependencies: pick(
      ["@hamur/devtools", "@types/bun", "typescript", ...library.devDependencies],
      library.typescript ? { typescript: library.typescript } : {},
    ),
  }
  return new TextEncoder().encode(JSON.stringify(manifest, null, 2) + "\n")
}

/** The environment without the variables that point git at another repository than the new app's. */
function gitEnv(): Record<string, string | undefined> {
  const env: Record<string, string | undefined> = { ...process.env }
  for (const name of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"]) delete env[name]
  return env
}

/** `git init` in the new app unless git is missing or the app is inside a work tree; both are warnings. */
async function gitInit(dir: string, out: Output): Promise<void> {
  const git = Bun.which("git")
  if (!git) {
    out.line("git not found; skipped git init")
    return
  }
  const probe = Bun.spawn([git, "rev-parse", "--is-inside-work-tree"], {
    cwd: dir,
    env: gitEnv(),
    stdin: "ignore",
    stdout: "pipe",
    stderr: "ignore",
  })
  const [inside, probed] = await Promise.all([new Response(probe.stdout).text(), probe.exited])
  if (probed === 0 && inside.trim() === "true") {
    out.line("Already inside a git repository; skipped git init")
    return
  }
  const code = await Bun.spawn([git, "init", "--quiet"], {
    cwd: dir,
    env: gitEnv(),
    stdin: "ignore",
    stdout: out.childStdout,
    stderr: "inherit",
  }).exited
  if (code !== 0) throw new CliError("HAMUR_E0163", diagnostic("HAMUR_E0163", { code }))
}

async function installDependencies(dir: string, manager: string, out: Output): Promise<void> {
  const bin = Bun.which(manager)
  if (!bin)
    throw new CliError(
      "HAMUR_E0128",
      diagnostic("HAMUR_E0128", { manager, state: "the app was written, ", command: manager + " install" }),
    )
  const code = await Bun.spawn([bin, "install"], {
    cwd: dir,
    stdin: "inherit",
    stdout: out.childStdout,
    stderr: "inherit",
  }).exited
  if (code !== 0)
    throw new CliError(
      "HAMUR_E0129",
      diagnostic("HAMUR_E0129", {
        command: manager + " install",
        code,
        then: "; the app was written, run it yourself",
      }),
    )
}

function findStarter(template: string): Starter {
  const starter = starters.find((entry) => entry.name === template)
  if (!starter)
    throw new CliError(
      "HAMUR_E0164",
      diagnostic("HAMUR_E0164", {
        template: JSON.stringify(template),
        starters: starters.map((entry) => entry.name).join(", "),
      }),
    )
  return starter
}

/** `--modules a,b` as module targets; a first-party name or package, or a scoped package of someone else, else `Unknown module`. */
function moduleTargets(list: string): Target[] {
  const names = list
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
  if (!names.length) throw new CliError("HAMUR_E0165", diagnostic("HAMUR_E0165", {}))
  const targets: Target[] = []
  for (const name of names) {
    const first = findFirstPartyModule(name) ?? FIRST_PARTY_MODULES.find((item) => item.package === name)
    if (!first && (!name.startsWith("@") || name.startsWith("@hamur/"))) {
      throw new CliError(
        "HAMUR_E0166",
        diagnostic("HAMUR_E0166", {
          name: JSON.stringify(name),
          FIRST_PARTY_MODULES: FIRST_PARTY_MODULES.map((item) => item.name).join(", "),
        }),
      )
    }
    const target = resolveTarget(name)
    if (!targets.some((item) => item.package === target.package)) targets.push(target)
  }
  return targets
}

const encode = (text: string) => new TextEncoder().encode(text)

/** Adds the files and packages of `theme` to `files`. */
function addTheme(files: Map<string, Uint8Array>, theme: ThemeApp): void {
  for (const [path, text] of Object.entries(theme.files)) files.set(path, encode(text))
  const listed = (section: Record<string, string>, dev: boolean) =>
    Object.entries(section).map(([name, range]) => ({ package: name, range, dev }))
  const additions = [...listed(theme.dependencies, false), ...listed(theme.devDependencies, true)]
  const manifest = new TextDecoder().decode(files.get("package.json"))
  files.set("package.json", encode(addDependencies(manifest, additions)))
}

/** Adds `targets` to the manifest and the config in `files`, with the edit of `hamur module add`, and the files they start with; returns what it did. */
function addModules(files: Map<string, Uint8Array>, targets: Target[]): string[] {
  const lines: string[] = []
  const manifest = files.get("package.json")
  if (manifest) {
    files.set("package.json", encode(addDependencies(new TextDecoder().decode(manifest), targets)))
  } else
    lines.push(
      "No package.json; add " +
        targets.map((target) => JSON.stringify(target.package)).join(", ") +
        " to dependencies yourself",
    )
  const configName = CONFIG_FILE_NAMES.find((name) => files.has(name))
  const edit = addToModules(
    configName ? new TextDecoder().decode(files.get(configName)) : undefined,
    targets,
    configName ? jsxOf(configName) : false,
  )
  if (configName) files.set(configName, encode(edit.next))
  for (const { files: own = {} } of targets)
    if (!Object.keys(own).some((path) => files.has(path)))
      for (const [path, text] of Object.entries(own)) files.set(path, encode(text))
  return [...lines, ...edit.lines]
}

interface Settings {
  framework: string | undefined
  template: string
  manager: string
  install: boolean
  gitInit: boolean
  modules: Target[] | undefined
}

/** What the flags already answered: `template` and `manager` count only when `templateGiven` and `managerGiven` say they were passed. */
interface Known extends Settings {
  remote: boolean
  templateGiven: boolean
  managerGiven: boolean
}

/** The questions in their order; a value already known answers its question, and one that cannot be asked takes its default. */
async function askQuestions(out: Output, known: Known): Promise<Settings> {
  const ids = Object.keys(LIBRARIES)
  let { framework, template } = known
  if (!known.remote && framework === undefined) {
    const supported = ids.filter((id) => !known.templateGiven || findStarter(template).libraries.includes(id))
    framework = await select(out, {
      message: "Library",
      flag: "--framework",
      missing: "HAMUR_E0168",
      missingText: diagnostic("HAMUR_E0168", { ids: supported.join(", ") }),
      choices: supported.map((id) => ({ value: id })),
    })
  }
  if (!known.remote && !known.templateGiven) {
    const offered = starters.filter((entry) => entry.libraries.includes(framework!))
    template = await select(out, {
      message: "Starter",
      flag: "--template",
      default: "basic",
      choices: offered.map((entry) => ({ value: entry.name, hint: entry.description })),
    })
  }
  let { manager } = known
  if (!known.managerGiven)
    manager = await select(out, {
      message: "Package manager",
      flag: "--package-manager",
      default: manager,
      choices: [manager, ...PACKAGE_MANAGERS.filter((name) => name !== manager)].map((name) => ({ value: name })),
    })
  const install =
    known.install || (await confirm(out, { message: "Install dependencies now?", flag: "--install", default: false }))
  const gitInit =
    known.gitInit ||
    (await confirm(out, { message: "Initialize a git repository?", flag: "--git-init", default: false }))
  let { modules } = known
  if (modules === undefined && framework !== undefined) {
    const offered = FIRST_PARTY_MODULES.filter((item) => item.kind === "module" && item.libraries.includes(framework!))
    const picked = await multiselect(out, {
      message: "Modules",
      flag: "--modules",
      choices: offered.map((item) => ({ value: item.name, hint: item.description })),
    })
    modules = picked.map((name) => resolveTarget(name))
  }
  return { framework, template, manager, install, gitInit, modules }
}

const initOptions = {
  framework: { type: "string" },
  template: { type: "string" },
  "package-manager": { type: "string" },
  install: { type: "boolean" },
  "git-init": { type: "boolean" },
  modules: { type: "string" },
  theme: { type: "string" },
  force: { type: "boolean" },
  debug: { type: "boolean" },
} as const

export const init = defineCommand({
  name: "init",
  summary: "Write a starter app",
  usage:
    "hamur init [dir] --framework <id> [--template <name|list|spec>] [--package-manager <bun|npm|pnpm|yarn>] [--install] [--git-init] [--modules <a,b>] [--theme <code>] [--force] [--debug]",
  positional: "dir",
  options: initOptions,
  run: initWith,
})

/** `init`, asking what `--framework` and the other flags leave open only of a person at a terminal. */
export async function initWith({ root, values, out }: CommandContext<typeof initOptions>): Promise<number | void> {
  const template = typeof values.template === "string" ? values.template : "basic"
  if (template === "list") {
    for (const starter of starters)
      out.line(starter.name + "  " + starter.description + "  (" + starter.libraries.join(", ") + ")")
    return
  }
  const chosen = values["package-manager"]
  if (chosen !== undefined && (typeof chosen !== "string" || !PACKAGE_MANAGERS.includes(chosen))) {
    throw new CliError("HAMUR_E0167", diagnostic("HAMUR_E0167", { chosen: JSON.stringify(chosen) }))
  }
  let moduleList = typeof values.modules === "string" ? moduleTargets(values.modules) : undefined
  const theme = typeof values.theme === "string" ? parseTheme(values.theme) : undefined

  const remote = isArchiveSpec(template)
  const display = archiveDisplay(template)
  const source = remote ? templateSource(template, display) : undefined
  const ids = Object.keys(LIBRARIES)
  let framework = values.framework
  let manager = typeof chosen === "string" ? chosen : defaultPackageManager()
  let install = values.install === true
  let git = values["git-init"] === true
  let chosenTemplate = template
  if (typeof framework !== "string") {
    const templateGiven = typeof values.template === "string"
    if (templateGiven && !remote) findStarter(template)
    try {
      const answers = await askQuestions(out, {
        framework: undefined,
        template,
        manager,
        install,
        gitInit: git,
        modules: moduleList,
        remote,
        templateGiven,
        managerGiven: typeof chosen === "string",
      })
      ;({ framework, template: chosenTemplate, manager, install, gitInit: git, modules: moduleList } = answers)
    } catch (error) {
      if (error instanceof PromptCancel) return 130
      throw error
    }
  }

  let library: Library | undefined
  let starter: Starter | undefined
  if (!remote) {
    if (typeof framework !== "string")
      throw new CliError("HAMUR_E0168", diagnostic("HAMUR_E0168", { ids: ids.join(", ") }))
    library = LIBRARIES[framework]
    if (!library)
      throw new CliError(
        "HAMUR_E0169",
        diagnostic("HAMUR_E0169", { framework: JSON.stringify(framework), ids: ids.join(", ") }),
      )
    starter = findStarter(chosenTemplate)
    if (!starter.libraries.includes(framework))
      throw new CliError(
        "HAMUR_E0170",
        diagnostic("HAMUR_E0170", {
          chosenTemplate: JSON.stringify(chosenTemplate),
          framework,
          starter: starter.libraries.join(", "),
        }),
      )
  }
  if (theme) {
    if (remote || chosenTemplate !== "basic" || !THEME_LIBRARIES.includes(framework as string))
      throw new CliError(
        "HAMUR_E0268",
        diagnostic("HAMUR_E0268", {
          libraries: THEME_LIBRARIES.join(", "),
          got: remote ? display : [chosenTemplate, framework].join(", "),
        }),
      )
    moduleList = moduleTargets(["tailwind", ...(moduleList ?? []).map((target) => target.package)].join(","))
  }
  if (moduleList && typeof framework === "string") assertSupports(moduleList, framework)

  const dir = resolve(root)
  const existing = await readdir(dir).catch(() => undefined)
  if (existing?.length && values.force !== true) throw new CliError("HAMUR_E0171", diagnostic("HAMUR_E0171", { root }))
  const name = packageName(dir)

  const themeApp = theme && (await fetchTheme(theme, framework as string))
  let files: Map<string, Uint8Array>
  if (source) {
    out.line("Downloading " + archiveDisplay(source.url))
    files = await remoteTemplateFiles(source, display)
  } else if (chosenTemplate === "basic") {
    files = await templateFiles(join(TEMPLATES, framework as string))
    files.set("package.json", basicManifest(name, framework as string, library!))
  } else files = await starterFiles(starter!, framework as string)
  const moduleLines = moduleList?.length ? addModules(files, moduleList) : []
  if (themeApp) addTheme(files, themeApp)

  const existed = new Set<string>()
  for (const path of AGENT_FILES) if (await Bun.file(join(dir, path)).exists()) existed.add(path)
  await writeApp(dir, files, name, AGENT_FILES)

  const target = relative(realPath(process.cwd()), realPath(dir))
  const what = source
    ? "from " + display
    : chosenTemplate === "basic"
      ? "(" + framework + ")"
      : "(" + chosenTemplate + ", " + framework + ")"
  out.line("Created " + name + " " + what + " in " + (target || "."))
  for (const line of moduleLines) out.line(line)
  const agentFramework =
    typeof framework === "string" && !remote ? framework : await detectFramework(dir).catch(() => undefined)
  if (agentFramework) await writeAgentFiles(dir, agentFramework, manager, existed, out)
  if (git) await gitInit(dir, out)
  if (install) await installDependencies(dir, manager, out)
  out.line((target ? "cd " + target + " && " : "") + (install ? "" : manager + " install && ") + manager + " run dev")
}
