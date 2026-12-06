import { readFile } from "node:fs/promises"
import { isAbsolute, join, relative, resolve } from "node:path"
import {
  DiagnosticError,
  addServer,
  addTask,
  addTemplate,
  addTypeTemplate,
  createResolver,
  diagnostic,
  useLogger,
  type HamurContext,
  type VirtualModule,
} from "hamur/kit"
import type { ResolvedMailOptions } from "../options.ts"
import type { MailDkim, MailTransport, ResolvedMailTransport } from "../types.ts"
import { setupMailDevtools } from "./devtools.ts"
import { scanTemplates, styleWarnings, templatesModule, templateTypes, type MailTemplateFile } from "./templates.ts"

const SERVER = "@hamur/mail/server"
/** The transports this package has a file for under `src/transports/`. */
const BUILT = new Set(["outbox", "smtp", "resend", "postmark", "sendgrid", "mailgun", "ses", "cloudflare"])
/** The presets whose process keeps an SMTP connection between sends. */
const REUSES = new Set(["bun", "node"])
const WORKERS = new Set(["cloudflare", "cloudflare-pages"])
/** The ports smtp uses on Workers. */
const WORKERS_PORTS = [465, 587]

const WRANGLER_FILES = ["wrangler.json", "wrangler.jsonc"]

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The `send_email[].name` entries of the app's wrangler config, with `cloudflare.env`'s block over the top level as the preset writes it. */
export async function declaredSendEmailBindings(rootDir: string, env: string | undefined): Promise<string[]> {
  let config: Record<string, unknown> = {}
  for (const name of WRANGLER_FILES) {
    const text = await readFile(join(rootDir, name), "utf8").catch(() => undefined)
    if (text === undefined) continue
    const parsed: unknown = Bun.JSONC.parse(text)
    if (isObject(parsed)) config = parsed
    break
  }
  const envs = isObject(config.env) ? config.env : {}
  const chosen = env !== undefined && isObject(envs[env]) ? { ...config, ...envs[env] } : config
  const entries = Array.isArray(chosen.send_email) ? chosen.send_email : []
  return entries.flatMap((entry) => (isObject(entry) && typeof entry.name === "string" ? [entry.name] : []))
}

export interface TransportRun {
  dev: boolean
  /** `NODE_ENV` is `test`, as for the config's `$test` block: `hamur/test` and `bun test`. */
  test: boolean
  /** The build is made by `hamur/test`'s `setup` or the test preload (`HAMUR_TEST_BUILD`): no configured transport is used, so a test never sends. */
  setup?: boolean
  rootDir: string
  buildDir: string
}

/** The configured transport, `outbox` under `hamur dev` and tests when none is set, the outbox `dir` made absolute. */
export function chooseTransport(
  configured: ResolvedMailOptions["transport"],
  run: TransportRun,
): ResolvedMailTransport | undefined {
  const transport: MailTransport | undefined = run.setup
    ? { type: "outbox" }
    : (configured ?? (run.dev || run.test ? { type: "outbox" } : undefined))
  if (transport?.type !== "outbox") return transport
  const dir = transport.dir === undefined ? join(run.buildDir, "mail") : transport.dir
  return { type: "outbox", dir: isAbsolute(dir) ? dir : resolve(run.rootDir, dir) }
}

/** The build errors and warning of a build that is neither `hamur dev` nor a test. */
export function checkBuild(
  transport: ResolvedMailTransport | undefined,
  preset: string,
  siteUrl: string | undefined,
  sendEmailBindings: readonly string[] = [],
): string | undefined {
  if (!transport)
    throw new DiagnosticError(
      "HAMUR_E6702",
      `@hamur/mail needs mail.transport on the ${preset} preset; outbox is for hamur dev and tests`,
    )
  if (siteUrl === undefined)
    throw new DiagnosticError("HAMUR_E6703", "@hamur/mail needs site.url: a mail holds absolute links")
  if (transport.type === "cloudflare") {
    if (preset !== "cloudflare")
      throw new DiagnosticError(
        "HAMUR_E6708",
        `mail.transport cloudflare runs on the cloudflare preset only (got ${JSON.stringify(preset)})`,
      )
    if (!sendEmailBindings.includes(transport.binding))
      throw new DiagnosticError(
        "HAMUR_E6709",
        `mail.transport.binding ${JSON.stringify(transport.binding)} is not a send_email binding of the app's wrangler config; add send_email: [{ name: ${JSON.stringify(transport.binding)} }]`,
      )
  }
  if (WORKERS.has(preset)) {
    if (transport.type === "smtp" && transport.port !== undefined && !WORKERS_PORTS.includes(transport.port))
      throw new DiagnosticError(
        "HAMUR_E6705",
        `mail.transport smtp on the ${preset} preset uses ports 465 or 587; Workers refuse port 25 (got ${transport.port})`,
      )
    if (transport.type === "outbox")
      throw new DiagnosticError(
        "HAMUR_E6706",
        `mail.transport outbox writes files, which the ${preset} preset has none of`,
      )
  }
  if (transport.type === "outbox")
    return diagnostic(
      "HAMUR_W6704",
      `mail.transport is outbox in a build: messages are written to ${transport.dir} and never sent`,
    )
  return undefined
}

/** The warning of a build that sets `mail.dkim` and does not send through smtp. */
export function dkimWarning(
  dkim: MailDkim | undefined,
  transport: ResolvedMailTransport | undefined,
): string | undefined {
  return dkim && transport?.type !== "smtp"
    ? diagnostic("HAMUR_W6710", "mail.dkim is read by the smtp transport only")
    : undefined
}

/** The `lang` of a template's document. */
function language(hamur: HamurContext): string {
  const { i18n } = hamur.options as unknown as { i18n?: { defaultLocale?: unknown } }
  return typeof i18n?.defaultLocale === "string" ? i18n.defaultLocale : "en"
}

/** `#hamur/mail/templates`, `MailTemplates`, the style warnings and the dev rebuild. */
function setupTemplates(hamur: HamurContext, srcDirs: string[], scan: () => MailTemplateFile[]): void {
  const { rootDir, buildDir } = hamur.options
  addTemplate({
    filename: "mail/templates",
    getContents: (_hamur, module) =>
      templatesModule(scan(), () => Bun.resolveSync(hamur.adapter.serverEntry, rootDir), module),
  })
  addTypeTemplate(
    {
      filename: "mail.d.ts",
      getContents: () => templateTypes(scan(), join(buildDir, "types"), hamur.adapter.name),
    },
    { context: ["app", "server"] },
  )
  hamur.hooks.hook("build:before", () => {
    for (const warning of styleWarnings(rootDir, scan())) useLogger("mail").warn(warning)
  })
  hamur.hooks.hook("dev:change", (change) => {
    if (srcDirs.some((dir) => !relative(join(dir, "mail"), change.file).startsWith(".."))) change.rebuildServer = true
  })
}

/** The transport per run, the build checks, the import guard, the server door and `#hamur/mail/config`. */
export function setupMail(options: ResolvedMailOptions, hamur: HamurContext): void {
  const { dev, preset, rootDir, buildDir } = hamur.options
  const test = process.env.NODE_ENV === "test"
  const testBuild = process.env.HAMUR_TEST_BUILD === "1"
  const chosen = chooseTransport(options.transport, {
    dev,
    test,
    setup: testBuild,
    rootDir,
    buildDir,
  })
  const transport = chosen?.type === "smtp" && options.dkim ? { ...chosen, dkim: options.dkim } : chosen

  const protection = hamur.options.build.importProtection
  const client = (protection.client ??= {})
  ;(client.deny ??= []).push(SERVER)

  const srcDirs = [hamur.options.srcDir, ...hamur.options.layers.map((layer) => layer.srcDir)]
  // the adapter is not resolved while modules set up, so every read of it is lazy
  const scan = () => scanTemplates(srcDirs, hamur.adapter.extensions)

  const r = createResolver(import.meta.url)
  addServer(r.resolve(dev ? "../server/door-dev.ts" : "../server/door.ts"))
  addTask({ name: "mail:send", file: r.resolve("../server/task.ts") })
  addTemplate({
    filename: "mail/deliver",
    getContents: (_hamur, module) =>
      `export { deliverMail } from ${JSON.stringify(module.importPath(r.resolve("../server/deliver.ts")))};\n`,
  })
  const loaders = (module: VirtualModule) =>
    transport && BUILT.has(transport.type)
      ? `  ${JSON.stringify(transport.type)}: () => import(${JSON.stringify(module.importPath(r.resolve(`../transports/${transport.type}.ts`)))}),\n`
      : ""
  addTemplate({
    filename: "mail/config",
    getContents: (_hamur, module) =>
      [
        `export const from = ${JSON.stringify(options.from)};`,
        `export const replyTo = ${JSON.stringify(options.replyTo ?? null)};`,
        `export const queue = ${options.queue};`,
        `export const testBuild = ${testBuild};`,
        `export const transport = ${JSON.stringify(transport ?? null)};`,
        `export const reuse = ${dev || REUSES.has(preset)};`,
        `export const dev = ${JSON.stringify(dev)};`,
        `export const siteUrl = ${JSON.stringify(hamur.options.site.url ?? null)};`,
        `export const baseURL = ${JSON.stringify(hamur.options.app.baseURL)};`,
        `export const templates = ${JSON.stringify(scan().map(({ name }) => name))};`,
        `export const lang = ${JSON.stringify(language(hamur))};`,
        `export const transports = {\n${loaders(module)}};`,
        "",
      ].join("\n"),
  })

  setupTemplates(hamur, srcDirs, scan)
  setupMailDevtools(hamur, { transport, templates: () => scan().map(({ name }) => name) })

  hamur.hooks.hook("build:before", async () => {
    if (dev || test) return
    const bindings =
      transport?.type === "cloudflare" ? await declaredSendEmailBindings(rootDir, hamur.options.cloudflare.env) : []
    const warning = checkBuild(
      transport,
      preset,
      hamur.options.site.url ?? (process.env.HAMUR_SITE_URL || undefined),
      bindings,
    )
    if (warning) useLogger("mail").warn(warning)
    const unsigned = dkimWarning(options.dkim, transport)
    if (unsigned) useLogger("mail").warn(unsigned)
  })
}
