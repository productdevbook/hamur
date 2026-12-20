import { existsSync, readFileSync, realpathSync, statSync } from "node:fs"
import { dirname, isAbsolute, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import {
  addDevServerHandler,
  addRouteRules,
  addWatchFile,
  DiagnosticError,
  emitPublicAsset,
  useLogger,
  type HamurContext,
} from "hamur/kit"
import type { CmsExtension, CmsExtensionRight } from "../client/index.ts"
import { HAMUR_E7136 } from "../diagnostics/HAMUR_E7136.ts"
import { HAMUR_E7137 } from "../diagnostics/HAMUR_E7137.ts"
import { HAMUR_E7138 } from "../diagnostics/HAMUR_E7138.ts"
import { HAMUR_E7139 } from "../diagnostics/HAMUR_E7139.ts"
import type { AdminConfig, AdminExtension } from "../server/admin/types.ts"
import { schemaProblem } from "../server/json-schema.ts"

/** Where the bundle of the extensions is served, below `app.baseURL`. */
export const EXTENSIONS_FOLDER = "/_hamur/cms/extensions/"
const DEV_FILE = "dev.js"

const BRAND = Symbol.for("hamur.cms.extension")
const NAME = /^[a-z][a-z0-9-]{0,63}$/
const RIGHTS = Object.keys({
  "Cms::read": true,
  "Cms::media": true,
  "Cms::menus": true,
  "Cms::redirects": true,
  "Cms::collections": true,
  "Cms::users": true,
  "Cms::settings": true,
} satisfies Record<CmsExtensionRight, true>) as CmsExtensionRight[]
/** The one segment with a hyphen below `cms.admin.path` that the CMS answers itself; a new one never has it. */
export const SIGN_IN = "sign-in"

/** A file of an extension, and how a message names it: `cms.extensions[0] "./x.ts"`. */
export interface ExtensionFile {
  subject: string
  file: string
}

const shown = (value: unknown): string => JSON.stringify(value) ?? String(value)
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

async function readExtension({ subject, file }: ExtensionFile): Promise<CmsExtension> {
  const time = statSync(file, { throwIfNoEntry: false })?.mtimeMs
  if (time === undefined) throw new DiagnosticError(HAMUR_E7137, { subject, problem: "there is no such file" })
  let loaded: { default?: unknown }
  try {
    loaded = (await import(`${pathToFileURL(file).href}?t=${time}`)) as typeof loaded
  } catch (error) {
    throw new DiagnosticError(HAMUR_E7137, { subject, problem: error instanceof Error ? error.message : String(error) })
  }
  const extension = loaded.default
  if (!isRecord(extension) || !(BRAND in extension)) throw new DiagnosticError(HAMUR_E7136, { subject })
  return extension as unknown as CmsExtension
}

/** What the admin reads of `extension`, or the first problem of it. */
function checked({ name, fields = {}, pages = [], panels = [] }: CmsExtension): AdminExtension | string {
  if (typeof name !== "string" || !NAME.test(name))
    return `name must be lower-case letters, digits and "-", such as "acme-shop" (got ${shown(name)})`
  if (!isRecord(fields)) return `fields must be an object of field types (got ${shown(fields)})`
  for (const [key, list] of Object.entries({ pages, panels }))
    if (!Array.isArray(list)) return `${key} must be an array (got ${shown(list)})`
  const incomplete = (at: string, one: unknown, title: string): string | undefined => {
    if (!isRecord(one)) return `${at} must be an object (got ${shown(one)})`
    if (typeof one[title] !== "string" || one[title] === "")
      return `${at}.${title} must be a text (got ${shown(one[title])})`
    if (typeof one.element !== "function")
      return `${at}.element must be a function that imports the element (got ${shown(one.element)})`
    if (one.can !== undefined && !RIGHTS.includes(one.can as CmsExtensionRight))
      return `${at}.can must be one of ${RIGHTS.join(", ")} (got ${shown(one.can)})`
    return undefined
  }
  const result: AdminExtension = { name, fields: [], pages: [], panels: [] }
  for (const [type, one] of Object.entries(fields)) {
    const at = `fields[${shown(type)}]`
    if (!NAME.test(type)) return `the name of ${at} must be lower-case letters, digits and "-", such as "acme-color"`
    if (!type.includes("-"))
      return `${at} needs a hyphen in its name, such as "acme-color"; a name without one is the CMS's own`
    const problem = incomplete(at, one, "label")
    if (problem !== undefined) return problem
    const { label, schema = { type: "string" } } = one
    const wrong = schemaProblem({ type: "object", properties: { value: schema } })
    if (wrong !== undefined) return wrong.replace(/^schema\.properties\.value/, () => `${at}.schema`)
    result.fields.push({ name: type, label, schema })
  }
  for (const [index, one] of pages.entries()) {
    const at = `pages[${index}]`
    const problem = incomplete(at, one, "title")
    if (problem !== undefined) return problem
    const { path, title, can = "Cms::read" } = one
    if (typeof path !== "string" || !NAME.test(path))
      return `${at}.path must be one segment of lower-case letters, digits and "-", such as "acme-stock" (got ${shown(path)})`
    if (!path.includes("-"))
      return `${at}.path ${shown(path)} needs a hyphen, such as "acme-stock"; a path without one is the CMS's own`
    if (path === SIGN_IN) return `${at}.path ${shown(path)} is a page of the CMS; choose another path`
    result.pages.push({ path, title, can })
  }
  for (const [index, one] of panels.entries()) {
    const at = `panels[${index}]`
    const problem = incomplete(at, one, "title")
    if (problem !== undefined) return problem
    const { title, can = "Cms::settings" } = one
    if (result.panels.some((other) => other.title === title))
      return `${at}.title ${shown(title)} is the title of two panels`
    result.panels.push({ title, can })
  }
  return result
}

/** The extensions of `files`, each checked; a name, a field type or a page that two claim fails naming both files. */
export async function readExtensions(files: readonly ExtensionFile[]): Promise<AdminExtension[]> {
  const owners = new Map<string, string>()
  const extensions: AdminExtension[] = []
  for (const one of files) {
    const { subject } = one
    const extension = checked(await readExtension(one))
    const fail = (problem: string) => new DiagnosticError(HAMUR_E7138, { subject, problem })
    if (typeof extension === "string") throw fail(extension)
    for (const claim of [
      `the name ${shown(extension.name)}`,
      ...extension.fields.map(({ name }) => `the field type ${shown(name)}`),
      ...extension.pages.map(({ path }) => `the page ${shown(path)}`),
    ]) {
      const owner = owners.get(claim)
      if (owner !== undefined) throw fail(`it claims ${claim}, which ${owner} claims too`)
      owners.set(claim, subject)
    }
    extensions.push(extension)
  }
  return extensions
}

/** The files that run with the definitions of `files`: what they import statically by a relative path, not the elements. */
function importedBy(files: readonly string[]): Set<string> {
  const found = new Set<string>()
  const visit = (file: string) => {
    if (!/\.[cm]?[jt]sx?$/.test(file)) return
    let imports: ReturnType<Bun.Transpiler["scanImports"]>
    try {
      imports = new Bun.Transpiler({ loader: file.endsWith("x") ? "tsx" : "ts" }).scanImports(
        readFileSync(file, "utf8"),
      )
    } catch {
      return
    }
    for (const { path, kind } of imports) {
      const target = kind === "import-statement" && path.startsWith(".") ? resolved(path, dirname(file)) : undefined
      if (target === undefined || found.has(target)) continue
      found.add(target)
      visit(target)
    }
  }
  files.forEach(visit)
  return new Set([...found].map(realOf))
}

function resolved(path: string, dir: string): string | undefined {
  try {
    return Bun.resolveSync(path, dir)
  } catch {
    return undefined
  }
}

const realOf = (file: string): string => (existsSync(file) ? realpathSync(file) : file)

/** The module the browser loads: the definitions of `files`, whose loaders hold the elements, and the CSS they import. */
export async function bundleExtensions(
  { options }: Pick<HamurContext, "options">,
  files: readonly string[],
): Promise<{ code: string; inputs: string[] }> {
  const { rootDir, dev } = options
  const result = await Bun.build({
    entrypoints: ["hamur-cms-extensions"],
    root: rootDir,
    target: "browser",
    format: "esm",
    minify: !dev,
    sourcemap: dev ? "inline" : "none",
    metafile: true,
    define: {
      "import.meta.dev": String(dev),
      "import.meta.client": "true",
      "import.meta.server": "false",
      "process.env.NODE_ENV": dev ? '"development"' : '"production"',
    },
    throw: false,
    plugins: [
      {
        name: "hamur-cms-extensions",
        setup(build) {
          build.onResolve({ filter: /^hamur-cms-extensions$/ }, () => ({ path: "entry", namespace: "hamur-cms" }))
          build.onLoad({ filter: /^entry$/, namespace: "hamur-cms" }, () => ({
            contents: `${files.map((file, index) => `import extension${index} from ${JSON.stringify(file)};\n`).join("")}export const extensions = [${files.map((_, index) => `extension${index}`).join(", ")}];\n`,
            loader: "js",
          }))
        },
      },
      ...options.build.plugins,
    ],
  })
  const fail = (text: string) => new DiagnosticError(HAMUR_E7139, { result: text })
  if (!result.success)
    throw fail(
      result.logs
        .filter(({ level }) => level === "error")
        .map(({ message, position }) => (position?.file ? `${position.file}:${position.line}: ${message}` : message))
        .join("\n"),
    )
  const script = result.outputs.find(({ kind, path }) => kind === "entry-point" && !path.endsWith(".css"))!
  const styles = result.outputs.filter(({ path }) => path.endsWith(".css"))
  const other = result.outputs.find(
    (output) => output !== script && output.kind !== "sourcemap" && !styles.includes(output),
  )
  if (other) throw fail(`an extension imports ${other.path}, which is neither script nor CSS`)
  const css = (await Promise.all(styles.map((output) => output.text()))).join("\n")
  const adopted = `{ const sheet = new CSSStyleSheet(); sheet.replaceSync(${JSON.stringify(css)}); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; } `
  const inputs = Object.keys(result.metafile?.inputs ?? {})
    .flatMap((input) => (isAbsolute(input) ? [input] : [resolve(rootDir, input), resolve(process.cwd(), input)]))
    .filter((input) => existsSync(input))
    .map(realOf)
  return {
    code: `${css === "" ? "" : adopted}${await script.text()}`,
    inputs: [...new Set([...inputs, ...files.map(realOf)])],
  }
}

/** Reloads the admin once the dev server has built a change; the first stamp is the one the page was served with. */
const RELOAD =
  '{ let first; new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/_hamur/reload?stamp=cms").onmessage = ({ data }) => { let message; try { message = JSON.parse(data) } catch { return } if (message?.type !== "reload") return; if (message.stamp === undefined || (first !== undefined && message.stamp !== first)) location.reload(); else first = message.stamp } } '

/**
 * The extensions of `cms.extensions`, then those the modules add in `cms:extensions`: read and checked once the modules are set up, and,
 * where this build serves the admin, bundled into one immutable file. `hamur dev` bundles them when the admin asks and reloads it after a
 * change. Returns what the admin's config holds of them; an app without one gets no file, no route rule and no key.
 */
export function setupExtensions(
  paths: readonly string[],
  hamur: HamurContext,
  served: boolean,
): () => Promise<AdminConfig["extensions"]> {
  const { rootDir, dev, app } = hamur.options
  const url = (file: string) => `${app.baseURL.replace(/\/+$/, "")}${EXTENSIONS_FOLDER}${file}`
  let files: ExtensionFile[] = []
  let script: string | undefined
  let inputs = new Set<string>()
  let bundled: ReturnType<typeof bundleExtensions> | undefined
  let hasFailed = false

  const bundle = () => {
    bundled ??= bundleExtensions(
      hamur,
      files.map(({ file }) => file),
    ).then(
      (built) => {
        inputs = new Set(built.inputs)
        hasFailed = false
        return built
      },
      (error: unknown) => {
        bundled = undefined
        hasFailed = true
        throw error
      },
    )
    return bundled
  }
  const answer = async (): Promise<Response> => {
    const body = await bundle().then(
      ({ code }) => code,
      (error: Error) => {
        useLogger("cms").error(error.message)
        return `throw new Error(${JSON.stringify(error.message)})`
      },
    )
    return new Response(RELOAD + body, {
      headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" },
    })
  }

  hamur.hooks.hook("modules:done", async () => {
    const added: string[] = []
    await hamur.hooks.callHook("cms:extensions", added)
    files = [
      ...paths.map((path, index) => ({
        subject: `cms.extensions[${index}] ${JSON.stringify(path)}`,
        file: resolve(rootDir, path),
      })),
      ...added.map((path, index) => ({
        subject: `cms:extensions[${index}] ${JSON.stringify(path)}`,
        file: resolve(rootDir, path),
      })),
    ]
    if (!files.length) return
    await readExtensions(files)
    if (!served) return
    if (dev) {
      script = url(DEV_FILE)
      addDevServerHandler({ route: `${EXTENSIONS_FOLDER}${DEV_FILE}`, handler: answer })
    } else
      addRouteRules({
        [`${EXTENSIONS_FOLDER}**`]: { headers: { "cache-control": "public, max-age=31536000, immutable" } },
      })
  })
  if (served && dev)
    hamur.hooks.hook("dev:change", async (change) => {
      if (!files.length) return
      const file = realOf(change.file)
      const definitions = files.map((one) => realOf(one.file))
      // This process imported the file with the definitions, and the module cache would give it again.
      if (!definitions.includes(file) && importedBy(definitions).has(file)) {
        await hamur.hooks.callHook("restart")
        return
      }
      if (!hasFailed && !inputs.has(file) && !definitions.includes(file)) return
      bundled = undefined
      change.rebuildServer = change.reload = true
    })
  else if (served)
    hamur.hooks.hook("build:before", async () => {
      if (!files.length) return
      const { code, inputs: read } = await bundle()
      const file = `${new Bun.CryptoHasher("sha256").update(code).digest("hex").slice(0, 16)}.js`
      for (const input of read) addWatchFile(input)
      emitPublicAsset(`${EXTENSIONS_FOLDER}${file}`, code)
      script = url(file)
    })
  return async () =>
    files.length && served
      ? { list: await readExtensions(files), ...(script === undefined ? {} : { script }) }
      : undefined
}
