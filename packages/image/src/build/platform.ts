import { readdir } from "node:fs/promises"
import { join, sep } from "node:path"
import { DiagnosticError, diagnostic, presetFeatures, useLogger, type HamurContext } from "hamur/kit"
import { accessRuleOf } from "hamur/server/internal"
import { hostSource, parseDomain, pathSource } from "../domains.ts"
import type { ImageBuildOptions, ImageFormat } from "../types.ts"
import { providersUsed } from "./endpoint.ts"
import { usedQualities } from "./qualities.ts"
import { HAMUR_E6009 } from "../diagnostics/HAMUR_E6009.ts"
import { HAMUR_W6024 } from "../diagnostics/HAMUR_W6024.ts"

const MIME: Partial<Record<ImageFormat, string>> = { avif: "image/avif", webp: "image/webp" }
const IMAGE_FILE = /\.(?:png|jpe?g|gif|webp|avif|svg)$/i
const MINIMUM_CACHE_TTL = 14400
const DEFAULT_QUALITY = 75

export interface RemotePattern {
  protocol: "http" | "https"
  hostname: string
  port: string
  pathname: string
}

type Sources = Pick<ImageBuildOptions, "domains" | "alias">

/** `image.domains` and the `alias` targets as URL patterns. A target contributes its protocol, host, port and path (below which everything matches); `resolveOptions` has refused a query, a fragment and credentials. */
export function remotePatterns({ domains, alias }: Sources): RemotePattern[] {
  const patterns = domains.map((entry) => {
    const { protocol, host, port, path } = parseDomain(entry)
    return {
      protocol: protocol.slice(0, -1) as RemotePattern["protocol"],
      hostname: host,
      port,
      pathname: path ?? "/**",
    }
  })
  for (const target of Object.values(alias)) {
    const url = new URL(target)
    patterns.push({
      protocol: url.protocol.slice(0, -1) as RemotePattern["protocol"],
      hostname: url.hostname,
      port: url.port,
      pathname: `${url.pathname.replace(/\/+$/, "")}/**`,
    })
  }
  return patterns
}

/** One anchored expression per `image.domains` entry and alias target: the whole URL, an optional query string allowed. */
export function remoteImages(sources: Sources): string[] {
  return remotePatterns(sources).map(
    ({ protocol, hostname, port, pathname }) =>
      `^${protocol}://${hostSource(hostname)}${port === "" ? "" : `:${port}`}${pathSource(pathname)}(?:\\?.*)?$`,
  )
}

/** The qualities a `getImage` URL on Vercel can carry: the default, each preset's, the 75 sent when none is set and the literals `used` in the app's source. */
export function qualities(options: Pick<ImageBuildOptions, "quality" | "presets">, used: number[] = []): number[] {
  const found = [
    DEFAULT_QUALITY,
    options.quality,
    ...used,
    ...Object.values(options.presets).map((preset) => preset.modifiers.quality),
  ]
  return [...new Set(found.filter((quality): quality is number => typeof quality === "number"))].sort((a, b) => a - b)
}

/** The `images` of `.vercel/output/config.json`. */
export function vercelImages(options: ImageBuildOptions, used: number[] = []): Record<string, unknown> {
  return {
    sizes: options.widths,
    domains: [],
    remotePatterns: remotePatterns(options),
    formats: options.format.flatMap((format) => MIME[format] ?? []),
    qualities: qualities(options, used),
    minimumCacheTTL: MINIMUM_CACHE_TTL,
  }
}

/** The `images` of `.netlify/v1/config.json`. */
export function netlifyImages(options: ImageBuildOptions): Record<string, unknown> {
  return { remote_images: remoteImages(options) }
}

const plain = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The app's `images` with Hamur's over it: a plain object merges, an array is the union of both (the app's entries first), any other value is Hamur's. */
export function mergeImages(own: unknown, ours: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = plain(own) ? { ...own } : {}
  for (const [key, value] of Object.entries(ours)) {
    const current = result[key]
    if (plain(value) && plain(current)) result[key] = mergeImages(current, value)
    else if (Array.isArray(value) && Array.isArray(current))
      result[key] = [...new Map([...current, ...value].map((entry) => [JSON.stringify(entry), entry])).values()]
    else result[key] = value
  }
  return result
}

/** Puts the platform service's `images` into `vercel.config.images` or `netlify.config.images`, which the preset writes. */
export async function setupPlatform(options: ImageBuildOptions, hamur: HamurContext): Promise<void> {
  const service = presetFeatures(hamur.options.preset).imageService
  if (service === undefined || !providersUsed(options).has(service)) return
  const config = hamur.options[service].config
  if (service === "vercel") {
    const used = await usedQualities(
      [hamur.options.srcDir, ...hamur.options.layers.map((layer) => layer.srcDir)],
      hamur.options.rootDir,
    )
    for (const file of used.dynamic) useLogger("image").warn(diagnostic(HAMUR_W6024, { file }))
    config.images = mergeImages(config.images, vercelImages(options, used.qualities))
  } else config.images = mergeImages(config.images, netlifyImages(options))
  hamur.hooks.hook("prerender:done", async () => {
    const files = await readdir(join(hamur.options.outputDir, "public"), { recursive: true }).catch(() => [])
    const ruleOf = accessRuleOf(hamur.routeRules, hamur.options.app.caseSensitive)
    for (const file of files.filter((name) => IMAGE_FILE.test(name)).toSorted()) {
      const path = `/${file.split(sep).map(encodeURIComponent).join("/")}`
      const found = ruleOf(path)
      if (found)
        throw new DiagnosticError(HAMUR_E6009, {
          pattern: JSON.stringify(found.pattern),
          key: found.key,
          path,
          service,
        })
    }
  })
}
