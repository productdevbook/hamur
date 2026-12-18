import {
  addServer,
  addTemplate,
  createResolver,
  DiagnosticError,
  driverLabel,
  runtimeName,
  type HamurContext,
} from "hamur/kit"
import { HAMUR_E7116 } from "../diagnostics/HAMUR_E7116.ts"
import { HAMUR_E7118 } from "../diagnostics/HAMUR_E7118.ts"
import { HAMUR_E7119 } from "../diagnostics/HAMUR_E7119.ts"
import type { ResolvedCmsOptions } from "../types.ts"
import { dbStorageDriver } from "./db.ts"

/** The presets whose instances share no memory. */
const SERVERLESS = ["vercel", "netlify", "cloudflare"]
const ONE_PROCESS = ["bun", "node"]
/** Drivers whose `increment` is atomic across instances. */
const SHARED = ["redis", "db", "planetscale"]

/** The mount that holds the tag index, as the build sees it: its driver's name, and whether `encrypt` is set. */
export interface TagIndexMount {
  driver: string
  encrypt: boolean
}

/** `storage["cache:tags"]`, else `storage.cache`, else the memory mount `useStorage` makes. */
export function tagIndexMount(hamur: HamurContext, dbDriver: string): TagIndexMount {
  const mount = hamur.options.storage["cache:tags"] ?? hamur.options.storage.cache
  if (!mount) return { driver: "memory", encrypt: false }
  const { encrypt } = (mount.options ?? {}) as { encrypt?: unknown }
  const driver = mount.driver === dbDriver ? "db" : driverLabel(mount, hamur.options.rootDir)
  return { driver, encrypt: encrypt !== undefined }
}

/** The build error of a tag index that instances on `runtime` cannot share, or `undefined`. */
export function tagIndexProblem(mount: TagIndexMount, runtime: string): DiagnosticError | undefined {
  if (!SERVERLESS.includes(runtime) || (SHARED.includes(mount.driver) && !mount.encrypt)) return undefined
  return new DiagnosticError(HAMUR_E7116, { driver: mount.encrypt ? `${mount.driver} with encrypt` : mount.driver })
}

/** The driver of a tag index that lives in the memory of one process of the bun or node preset, for the warning at start; `pubsub` carries a revalidation to the other processes. */
export function inProcessDriver(mount: TagIndexMount, runtime: string, pubsub: boolean): string | undefined {
  return ONE_PROCESS.includes(runtime) && mount.driver === "memory" && !pubsub ? mount.driver : undefined
}

type Rules = NonNullable<HamurContext["routeRules"]>

const hasIsr = (rule: { isr?: unknown }): boolean => rule.isr === true || (typeof rule.isr === "number" && rule.isr > 0)

/** The build error of the first rule that sets `isr` where `@hamur/cms` cannot purge it, or `undefined`. */
export function isrProblem(rules: Rules, preset: string, tenants: boolean): DiagnosticError | undefined {
  const runtime = runtimeName(preset)
  if (runtime !== "vercel" && !(runtime === "netlify" && tenants)) return undefined
  for (const [pattern, value] of Object.entries(rules)) {
    if (!(Array.isArray(value) ? value : [value]).some(hasIsr)) continue
    const values = { pattern: JSON.stringify(pattern) }
    return runtime === "vercel" ? new DiagnosticError(HAMUR_E7118, values) : new DiagnosticError(HAMUR_E7119, values)
  }
  return undefined
}

/** The build checks of the tag index and of `isr`, and what the start reads to warn of a tag index in one process. */
export function setupTagIndex(options: ResolvedCmsOptions, hamur: HamurContext): void {
  let inProcess: string | undefined
  addTemplate({
    filename: "cms/tag-index",
    getContents: () => `export const tagIndex = ${JSON.stringify(inProcess === undefined ? {} : { inProcess })};\n`,
  })
  addServer(createResolver(import.meta.url).resolve("../server/door.ts"))
  hamur.hooks.hook("build:before", async () => {
    inProcess = undefined
    if (hamur.options.dev) return
    const { preset } = hamur.options
    const runtime = runtimeName(preset)
    const mount = tagIndexMount(hamur, await dbStorageDriver(hamur))
    const problem =
      tagIndexProblem(mount, runtime) ??
      isrProblem(
        hamur.routeRules ?? {},
        preset,
        Boolean(hamur.options.site.tenants?.length) || options.tenancy !== false,
      )
    if (problem) throw problem
    inProcess = inProcessDriver(mount, runtime, hamur.options.server.pubsub !== false)
  })
}
