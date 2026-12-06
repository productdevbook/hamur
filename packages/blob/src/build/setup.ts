import { readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { DiagnosticError, addTemplate, createResolver, type HamurContext } from "hamur/kit"
import { DEFAULT_FS, DEFAULT_R2, DRIVERS, type ResolvedBlobOptions } from "../options.ts"
import type { ResolvedBlobDriver } from "../types.ts"

const SERVER = "@hamur/blob/server"
const WRANGLER_FILES = ["wrangler.json", "wrangler.jsonc"]
/** A Worker's request body limit on the Free and Pro plans. */
const CLOUDFLARE_BODY_LIMIT = 100_000_000

/** The preset's own store when `blob` names no driver; none on vercel and netlify, whose file systems keep nothing. */
export function presetDefault(preset: string): ResolvedBlobDriver | undefined {
  if (preset === "cloudflare") return { ...DEFAULT_R2 }
  if (DRIVERS.fs.presets.includes(preset)) return { ...DEFAULT_FS }
  return undefined
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The `r2_buckets[].binding` names of the app's wrangler config, with `cloudflare.env`'s block over the top level as the preset writes it. */
async function declaredR2Bindings(rootDir: string, env: string | undefined): Promise<string[]> {
  let config: Record<string, unknown> = {}
  for (const name of WRANGLER_FILES) {
    const file = Bun.file(join(rootDir, name))
    if (!(await file.exists())) continue
    const parsed: unknown = Bun.JSONC.parse(await file.text())
    if (isObject(parsed)) config = parsed
    break
  }
  const envs = isObject(config.env) ? config.env : {}
  const chosen = env !== undefined && isObject(envs[env]) ? { ...config, ...envs[env] } : config
  const buckets = Array.isArray(chosen.r2_buckets) ? chosen.r2_buckets : []
  return buckets.flatMap((bucket) => (isObject(bucket) && typeof bucket.binding === "string" ? [bucket.binding] : []))
}

const idVariable = (binding: string): string => `HAMUR_CF_${binding.toUpperCase().replace(/[^A-Z0-9_]/g, "_")}_ID`

/** `cloudflare.bindings.<NAME>.id`, else env `HAMUR_CF_<NAME>_ID` with the name upper-cased and each character outside `A-Z0-9_` turned into `_`. */
const cloudflareId = (hamur: HamurContext, binding: string): string | undefined =>
  hamur.options.cloudflare.bindings?.[binding]?.id || process.env[idVariable(binding)] || undefined

/** The top-level key of the finalized `.output/wrangler.json` that names `name` as a binding (`binding`, a durable object's `name`, a `vars` key), as `bindingKey` of the preset finds it. */
function bindingKey(config: Record<string, unknown>, name: string): string | undefined {
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value)
  const names = (value: unknown, inDurableObjects: boolean): boolean => {
    if (Array.isArray(value)) return value.some((item) => names(item, inDurableObjects))
    if (!isRecord(value)) return false
    if (value.binding === name || (inDurableObjects && value.name === name)) return true
    return Object.values(value).some((item) => names(item, inDurableObjects))
  }
  for (const [key, value] of Object.entries(config)) {
    if (key === "env") continue
    if (key === "vars" ? isRecord(value) && Object.hasOwn(value, name) : names(value, key === "durable_objects"))
      return key
  }
  return undefined
}

/** An `r2_buckets` entry in `.output/wrangler.json` for a binding the app's config does not declare, from its id (the bucket name). */
async function writeR2Bucket(hamur: HamurContext, binding: string): Promise<void> {
  const id = cloudflareId(hamur, binding)
  const file = join(hamur.options.outputDir, "wrangler.json")
  const wrangler = JSON.parse(await readFile(file, "utf8")) as { r2_buckets?: Array<Record<string, unknown>> }
  if (!id || wrangler.r2_buckets?.some((bucket) => bucket.binding === binding)) return
  const taken = bindingKey(wrangler as Record<string, unknown>, binding)
  if (taken)
    throw new DiagnosticError(
      "HAMUR_E5202",
      `blob.binding ${JSON.stringify(binding)} is already the ${taken} binding of the app's wrangler config; set blob.binding to another name`,
    )
  ;(wrangler.r2_buckets ??= []).push({ binding, bucket_name: id })
  await writeFile(file, `${JSON.stringify(wrangler, null, 2)}\n`)
}

/** The driver per run (`dev` under `hamur dev` and the prerender), the preset checks, the import guard and `#hamur/blob/config`. */
export function setupBlob(options: ResolvedBlobOptions, hamur: HamurContext): void {
  const { preset, dev } = hamur.options
  const main = dev ? (options.dev ?? options.driver ?? { ...DEFAULT_FS }) : (options.driver ?? presetDefault(preset))
  const prerender = dev ? main : (options.dev ?? main)

  const protection = hamur.options.build.importProtection
  const client = (protection.client ??= {})
  ;(client.deny ??= []).push(SERVER)

  const r = createResolver(import.meta.url)
  const used = [...new Set([main, prerender].flatMap((driver) => (driver ? [driver.driver] : [])))]
  addTemplate({
    filename: "blob/config",
    getContents: (_hamur, module) =>
      `export const config = ${JSON.stringify(main ?? null)};\nexport const prerender = ${JSON.stringify(prerender ?? null)};\nexport const preset = ${JSON.stringify(dev ? null : preset)};\nexport const bodyLimit = ${!dev && preset === "cloudflare" ? CLOUDFLARE_BODY_LIMIT : hamur.options.server.maxRequestBodySize};\nexport const drivers = {\n${used
        .map(
          (driver) =>
            `  ${JSON.stringify(driver)}: () => import(${JSON.stringify(module.importPath(r.resolve(`../drivers/${driver}.ts`)))}),`,
        )
        .join("\n")}\n};\n`,
  })

  hamur.hooks.hook("build:before", async () => {
    if (!main)
      throw new DiagnosticError(
        "HAMUR_E5203",
        `@hamur/blob needs blob.driver on the ${preset} preset: its file system does not keep files; use "s3"`,
      )
    if (dev) {
      if (main.driver === "cloudflare-r2")
        throw new DiagnosticError(
          "HAMUR_E5204",
          '@hamur/blob: the "cloudflare-r2" driver cannot run under hamur dev (it runs on: cloudflare); set blob.dev',
        )
      return
    }
    const { presets } = DRIVERS[main.driver]
    if (!presets.includes(preset))
      throw new DiagnosticError(
        "HAMUR_E5205",
        `@hamur/blob: the "${main.driver}" driver cannot run on the "${preset}" preset (it runs on: ${presets.join(", ")})`,
      )
    if (
      main.driver === "cloudflare-r2" &&
      !(await declaredR2Bindings(hamur.options.rootDir, hamur.options.cloudflare.env)).includes(main.binding) &&
      !cloudflareId(hamur, main.binding)
    ) {
      throw new DiagnosticError(
        "HAMUR_E5206",
        `blob uses the cloudflare-r2 binding "${main.binding}", which the app's wrangler config does not declare; add an r2_buckets entry with binding "${main.binding}"`,
      )
    }
  })

  if (!dev && main?.driver === "cloudflare-r2") {
    const { binding } = main
    hamur.hooks.hook("build:done", () => writeR2Bucket(hamur, binding))
  }
}
