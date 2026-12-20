import { existsSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import {
  addAppPlugin,
  addPolicies,
  addPublicAssets,
  addTemplate,
  createResolver,
  diagnostic,
  DiagnosticError,
  hasModule,
  runtimeName,
  useInstalledModules,
  useLogger,
  type HamurContext,
} from "hamur/kit"
import type { StandardJSONSchemaV1 } from "hamur/server"
import { HAMUR_E7125 } from "../diagnostics/HAMUR_E7125.ts"
import { HAMUR_E7126 } from "../diagnostics/HAMUR_E7126.ts"
import { HAMUR_W7120 } from "../diagnostics/HAMUR_W7120.ts"
import type { MarkdownSyntax } from "../server/admin/markdown.ts"
import type { AdminCollection, AdminConfig } from "../server/admin/types.ts"
import type { ResolvedCmsOptions } from "../types.ts"
import { setupExtensions } from "./extensions.ts"

const isStaticBuild = ({ options }: HamurContext) => runtimeName(options.preset) === "static" && !options.dev

/** Whether this build is the admin deployment of a static site; `hamur dev` serves the site and its admin together. */
export const isSeparate = ({ admin }: ResolvedCmsOptions, hamur: HamurContext): boolean =>
  admin.deployment === "separate" && !hamur.options.dev && !isStaticBuild(hamur)

/** The prebuilt admin `scripts/build-admin.ts` writes, which the release ships. */
export const ADMIN_DIST = fileURLToPath(new URL("../../admin-dist", import.meta.url))
/** The policies of the roles, their schema and facts; `hamur cms init` copies `cms.cedar`, which the app's copy replaces. */
export const POLICIES_DIR = fileURLToPath(new URL("../server/policies", import.meta.url))
/** Where the admin's chunks are served, below `app.baseURL`. */
export const ADMIN_ASSETS = "/_hamur/cms/admin/"

/** `admin-dist/manifest.json`: the entry, its styles and the script of a page in the live preview, file names in `admin-dist/`. */
export interface AdminManifest {
  script: string
  live: string
  styles: string[]
}

export function readAdminManifest(dir: string = ADMIN_DIST): AdminManifest | undefined {
  const path = join(dir, "manifest.json")
  if (!existsSync(path)) return undefined
  return JSON.parse(readFileSync(path, "utf8")) as AdminManifest
}

type Collection = { type?: unknown; store?: unknown; schema?: unknown; read?: AdminCollection["read"] }

/** The JSON Schema the editor validates against, as content's typegen writes it: the schema's input, or `{}` without one. */
export function inputSchema(schema: unknown): Record<string, unknown> {
  const converter = (schema as Partial<StandardJSONSchemaV1> | undefined)?.["~standard"]?.jsonSchema
  if (typeof converter?.input !== "function") return {}
  try {
    const value = converter.input({ target: "draft-2020-12" })
    return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {}
  } catch {
    return {}
  }
}

/** The collections of the app's `content.config.ts` with `store: "db"`, each with its form's JSON Schema. */
export async function adminCollections(rootDir: string): Promise<AdminCollection[]> {
  const path = join(rootDir, "content.config.ts")
  if (!existsSync(path)) return []
  const config = (await import(pathToFileURL(path).href)) as { default?: { collections?: Record<string, Collection> } }
  return Object.entries(config.default?.collections ?? {})
    .filter(([, collection]) => collection.store === "db")
    .map(([name, collection]) => ({
      name,
      type: collection.type === "data" ? "data" : "page",
      schema: inputSchema(collection.schema),
      ...(collection.read === undefined ? {} : { read: collection.read }),
    }))
}

/** The URLs of the prebuilt files below `app.baseURL`; without `admin-dist/`, no script. */
export function adminAssets(baseURL: string, manifest: AdminManifest | undefined): AdminConfig["assets"] {
  if (!manifest) return { styles: [] }
  const url = (file: string) => `${baseURL.replace(/\/+$/, "")}${ADMIN_ASSETS}${file}`
  return { script: url(manifest.script), live: url(manifest.live), styles: manifest.styles.map(url) }
}

/**
 * `#hamur/cms/admin`: `config`, the connection, `cms.mixed.maxRows`, `auth.redirect.login`, whether the app has `auth.accessTokens`, and the Standard Schema
 * of each collection that has one, read from `content.config.ts` itself; `loadMail` of `mail`,
 * the `@hamur/mail/server`, of an app that has the module; `loadUsers` of `users`, the file of `cms.users`; `markdown`, what reads the source
 * of a document, in a build that runs on Bun.
 */
export function adminModule(
  config: AdminConfig,
  { connection, mixed }: Pick<ResolvedCmsOptions, "connection" | "mixed">,
  contentConfig: string,
  {
    mail,
    users,
    markdown,
  }: {
    mail?: string | undefined
    users?: string | undefined
    markdown?: { file: string; syntax: MarkdownSyntax } | undefined
  } = {},
): string {
  const names = JSON.stringify(config.collections.map(({ name }) => name))
  return [
    ...(config.collections.length ? [`import contentConfig from ${JSON.stringify(contentConfig)};`] : []),
    `import { accessTokens } from "#hamur/auth/access-tokens";`,
    `import { redirect } from "#hamur/auth/guards";`,
    "",
    `export const admin = ${JSON.stringify(config)};`,
    `export const connection = ${JSON.stringify(connection)};`,
    `export const maxRows = ${mixed.maxRows};`,
    "export const login = redirect.login;",
    "export const takesTokens = accessTokens !== undefined;",
    mail === undefined
      ? "export const loadMail = undefined;"
      : `export const loadMail = () => import(${JSON.stringify(mail)});`,
    users === undefined
      ? "export const loadUsers = undefined;"
      : `export const loadUsers = () => import(${JSON.stringify(users)});`,
    markdown === undefined
      ? "export const markdown = undefined;"
      : `export const markdown = { syntax: ${JSON.stringify(markdown.syntax)}, load: () => import(${JSON.stringify(markdown.file)}) };`,
    config.collections.length
      ? `export const schemas = Object.fromEntries(${names}.map((name) => [name, contentConfig.collections[name].schema]).filter(([, schema]) => schema));`
      : "export const schemas = {};",
    "",
  ].join("\n")
}

/** `#hamur/cms/locales`: the locales of the app and `localePath` of `i18n`, its `@hamur/i18n/server`. */
export const localesModule = (i18n: string | undefined): string =>
  i18n === undefined
    ? "export const locales = undefined;\n"
    : [
        'import { defaultLocale, locales as list, strategy } from "#hamur/i18n/options";',
        'import { copies } from "#hamur/i18n/routes";',
        `import { localePath } from ${JSON.stringify(i18n)};`,
        'export const locales = { list, defaultLocale, isPrefixed: strategy === "prefix" && copies.length > 0, localePath };',
        "",
      ].join("\n")

/**
 * The admin at `cms.admin.path`: its chunks from `admin-dist/` and what its answers read; the door's plugin keeps its answers out
 * of every frame. Where it renders the site too, a plugin gives a page in the live preview its script. A static build serves no admin: its admin is a deployment of its own on a server preset, and the policies of that
 * one app compile in both, as does what `cmsEntry` reads. Returns the path the door's handlers answer, or `undefined`.
 */
export function setupAdmin(
  options: ResolvedCmsOptions,
  hamur: HamurContext,
  manifest: AdminManifest | undefined = readAdminManifest(),
): string | undefined {
  const { admin, connection, mixed, users } = options
  addPolicies(POLICIES_DIR, { lists: [{ action: "Cms::readDrafts", type: "Cms::Entry" }] })
  const { rootDir } = hamur.options
  const usersFile = users === undefined ? undefined : resolve(rootDir, users)
  if (usersFile !== undefined && !existsSync(usersFile))
    throw new DiagnosticError(HAMUR_E7125, { file: JSON.stringify(users) })
  const isStatic = isStaticBuild(hamur)
  if (isStatic && admin.deployment === "same")
    hamur.hooks.hook("build:before", () => {
      throw new DiagnosticError(HAMUR_E7126, {})
    })
  const { baseURL, trailingSlash } = hamur.options.app
  if (!isStatic && manifest) addPublicAssets({ dir: ADMIN_DIST, baseURL: ADMIN_ASSETS, maxAge: 31536000 })
  else if (!isStatic) {
    const warn = () => useLogger("cms").warn(diagnostic(HAMUR_W7120, {}))
    hamur.hooks.hook("build:before", warn)
    hamur.hooks.hook("dev:ready", warn)
  }
  if (!isStatic && !isSeparate(options, hamur))
    addAppPlugin({ src: createResolver(import.meta.url).resolve("../runtime/live-preview.ts"), mode: "server" })
  let i18n: string | undefined
  let mail: string | undefined
  const serverOf = (name: string) => {
    if (!hasModule(`@hamur/${name}`)) return undefined
    const file = useInstalledModules().find((module) => module.name === name)?.file
    return Bun.resolveSync(`@hamur/${name}/server`, file ? dirname(file) : rootDir)
  }
  hamur.hooks.hook("modules:done", () => {
    i18n = serverOf("i18n")
    mail = serverOf("mail")
  })
  const extensions = setupExtensions(options.extensions, hamur, !isStatic)
  const runsOnBun = runtimeName(hamur.options.preset) === "bun" || hamur.options.dev
  const { autolinks, hardSoftBreaks, wikiLinks } = hamur.options.markdown
  addTemplate({
    filename: "cms/locales",
    server: true,
    getContents: async (_hamur, module) => localesModule(i18n && module.importPath(i18n)),
  })
  addTemplate({
    filename: "cms/admin",
    server: true,
    getContents: async (_hamur, module) => {
      const installed = await extensions()
      const config: AdminConfig = {
        path: admin.path,
        baseURL,
        trailingSlash,
        assets: adminAssets(baseURL, manifest),
        collections: await adminCollections(rootDir),
        ...(installed ? { extensions: installed } : {}),
        ...(options.themes.length ? { themes: options.themes } : {}),
        ...(isSeparate(options, hamur) ? { separate: true } : {}),
      }
      return adminModule(config, { connection, mixed }, module.importPath(join(rootDir, "content.config.ts")), {
        mail: mail && module.importPath(mail),
        users: usersFile && module.importPath(usersFile),
        markdown: runsOnBun
          ? {
              file: module.importPath(createResolver(import.meta.url).resolve("../server/admin/markdown.ts")),
              syntax: { autolinks, hardSoftBreaks, wikiLinks },
            }
          : undefined,
      })
    },
  })
  return isStatic ? undefined : admin.path
}
