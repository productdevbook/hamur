import { join } from "node:path"
import {
  addAppEvents,
  addDevtoolsTab,
  addServer,
  addTask,
  addTemplate,
  addTypeTemplate,
  createResolver,
  DiagnosticError,
  hasModule,
  runsScheduledTasks,
  useLogger,
  type HamurContext,
} from "hamur/kit"
import type { ResolvedPolarOptions } from "../options.ts"
import { setupCustomer } from "./customer.ts"
import { setupMigrations } from "./migrations.ts"
import { nameTypes } from "./names.ts"
import { redirectWarnings } from "./pages.ts"
import { checkBuild, chooseServer, requireSecrets, siteUrlOf } from "./server.ts"
import { HAMUR_E7203 } from "../diagnostics/HAMUR_E7203.ts"

const SERVER = "@hamur/polar/server"

const POLAR_ICON =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2.5" fill="currentColor" fill-opacity="0.16"></rect><path d="M3 10h18M7 14.5h3"></path></svg>'

const SYNC = "polar:sync"
const EVERY_5_MINUTES = "*/5 * * * *"

/** Adds the task that puts lost webhooks right, and its schedule beside the app's own tasks of that expression. */
function setupSync(file: string, hamur: HamurContext): void {
  addTask({ name: SYNC, file })
  if (!runsScheduledTasks(hamur.options.preset)) return
  const scheduled = hamur.options.scheduledTasks
  const own = scheduled[EVERY_5_MINUTES] ?? []
  const tasks = Array.isArray(own) ? own : [own]
  hamur.options.scheduledTasks = { ...scheduled, [EVERY_5_MINUTES]: [...tasks, SYNC] }
}

/** The module checks, the import guard, the tables, the server door, the events, `polar:sync`, `#hamur/polar/access`, `#hamur/polar/config` and `#hamur/polar/customer`, the types and the build checks. */
export function setupPolar(options: ResolvedPolarOptions, hamur: HamurContext): void {
  const { dev, preset, app } = hamur.options
  const testBuild = process.env.HAMUR_TEST_BUILD === "1"
  const server = chooseServer(options.server, { dev, testBuild })
  if (dev && server === "sandbox") requireSecrets(options, ["accessToken"])
  if (!hasModule("@hamur/db")) throw new DiagnosticError(HAMUR_E7203, {})
  setupCustomer(options.customer, hamur)

  const protection = hamur.options.build.importProtection
  const client = (protection.client ??= {})
  ;(client.deny ??= []).push(SERVER)

  setupMigrations(hamur)
  const { resolve } = createResolver(import.meta.url)
  addAppEvents(resolve("../events.ts"))
  setupSync(resolve("../server/sync-task.ts"), hamur)
  const fake = server === "fake"
  addServer(resolve(`../server/door${fake ? "-fake" : ""}${dev ? "-dev" : ""}.ts`))
  if (dev)
    addDevtoolsTab({
      name: "polar",
      title: "Polar",
      icon: POLAR_ICON,
      view: { type: "module", entry: resolve("../devtools.ts") },
    })
  addTemplate({
    filename: "polar/access",
    server: true,
    getContents: (_hamur, module) =>
      `export { polar, webhookSecret } from ${JSON.stringify(module.importPath(resolve(fake ? "../fake/runtime.ts" : "../server/polar.ts")))};\n`,
  })
  if (fake)
    addTemplate({
      filename: "polar/fake",
      server: true,
      getContents: () =>
        Object.entries({ file: join(hamur.options.buildDir, "polar/fake.json"), baseURL: app.baseURL })
          .map(([name, value]) => `export const ${name} = ${JSON.stringify(value)};\n`)
          .join(""),
    })
  addTemplate({
    filename: "polar/config",
    getContents: () =>
      Object.entries({
        server,
        accessToken: options.accessToken,
        webhookSecret: options.webhookSecret,
        products: options.products,
        meters: options.meters,
        redirect: options.redirect,
        baseURL: app.baseURL,
        siteUrl: siteUrlOf(hamur) ?? null,
      })
        .map(([name, value]) => `export const ${name} = ${JSON.stringify(value)};\n`)
        .join(""),
  })
  addTypeTemplate({ filename: "polar.d.ts", getContents: () => nameTypes(options) }, { context: ["app", "server"] })

  hamur.hooks.hook("build:before", () => {
    if (dev || testBuild) return
    const sandbox = checkBuild(options, server, preset, siteUrlOf(hamur))
    // `--routes` leaves pages out of the build, so a missing one says nothing
    const missing = hamur.routeFilter ? [] : redirectWarnings(options.redirect, hamur.routes, app.caseSensitive)
    for (const warning of [...(sandbox ? [sandbox] : []), ...missing]) useLogger("polar").warn(warning)
  })
}
