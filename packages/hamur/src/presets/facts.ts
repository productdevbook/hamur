import { join } from "node:path"
import type { ResolvedConfig } from "../config/types.ts"
import { FEATURES } from "./define.ts"
import type { PresetChecks, PresetDeploy, PresetFeatures, ServerSourcemap, StorageFact } from "./index.ts"

export const MIB = 1024 * 1024

export const DIR = import.meta.dir
/** `{ port, fetch }`: the static preset runs its server only in process, for prerender. */
export const FETCH_ENTRY = /* @__PURE__ */ join(DIR, "fetch.ts")

export const WRANGLER_WORKER: PresetDeploy = {
  cli: "wrangler",
  production: ["deploy", "--config", ".output/wrangler.json"],
  preview: ["versions", "upload", "--config", ".output/wrangler.json"],
}
export const WRANGLER_PAGES: PresetDeploy = {
  cli: "wrangler",
  production: ["pages", "deploy", ".output/public"],
  preview: ["pages", "deploy", ".output/public", "--branch", "preview"],
}
export const VERCEL_DEPLOY: PresetDeploy = {
  cli: "vercel",
  production: ["deploy", "--prebuilt", "--prod"],
  preview: ["deploy", "--prebuilt"],
}
export const NETLIFY_DEPLOY: PresetDeploy = {
  cli: "netlify",
  production: ["deploy", "--no-build", "--dir", "dist", "--prod"],
  preview: ["deploy", "--no-build", "--dir", "dist"],
}
export const SWA_DEPLOY: PresetDeploy = {
  cli: "swa",
  production: ["deploy", ".output/public", "--api-location", ".output/server", "--env", "production"],
  preview: ["deploy", ".output/public", "--api-location", ".output/server", "--env", "preview"],
}

export const USE_OTHER_PRESET = "Build for another preset, or run hamur generate for a site with no server"
/** For a host that also runs a container: the image brings its own Node. */
export const USE_NODE_IMAGE =
  "Deploy a Dockerfile of the node preset instead, which runs the same server on Node 26: hamur build --docker --preset node"

export const LEVEL = { S: "stable", E: "experimental", "-": "unsupported" } as const

/** A row of the features matrix, one of S, E or - per feature in `FEATURES` order. */
export function /* @__PURE__ */ row(cells: string, imageService?: PresetFeatures["imageService"]): PresetFeatures {
  const levels = cells.split(" ") as Array<keyof typeof LEVEL>
  return {
    ...(Object.fromEntries(FEATURES.map((feature, index) => [feature, LEVEL[levels[index]!]])) as Omit<
      PresetFeatures,
      "imageService"
    >),
    ...(imageService ? { imageService } : {}),
  }
}

export const BUN = /* @__PURE__ */ row("S S S S S S -")
// node and cloudflare keep the WebSockets they ran before the matrix, which lists them "-"
export const NODE = /* @__PURE__ */ row("S - S S - S -")
export const NODE_HOST = /* @__PURE__ */ row("- - S S - S -")
// one instance's /metrics counts only its own requests on an autoscaled host
export const AUTOSCALED = /* @__PURE__ */ row("- - S - - S -")
export const EMBEDDED = /* @__PURE__ */ row("- - S - - E -")
export const UNVERIFIED = /* @__PURE__ */ row("- - E - - E -")
export const STATIC = /* @__PURE__ */ row("- - - - - - -")
export const VERCEL = (options: ResolvedConfig) =>
  /* @__PURE__ */ row(options.vercel?.runtime === "edge" ? "- - S - - E -" : "- - S - - S -", "vercel")
export const AWS_LAMBDA = (options: ResolvedConfig) =>
  /* @__PURE__ */ row(options.awsLambda?.streaming ? "- - S - - S -" : "- - - - - S -")

/** What `build.sourcemap` writes for the server where it is unset: maps without sources where something reads them, none where nothing does. */
export const SERVER_MAPS_ON: ServerSourcemap = { default: "linked", ships: true }
export const SERVER_MAPS_OFF: ServerSourcemap = { default: "none", ships: true }
/** A preset whose deployed output holds no server maps: the platform's copy leaves them out, or no server is deployed. */
export const SERVER_MAPS_NONE: ServerSourcemap = { default: "none", ships: false }
/** The Edge Function bundle writes no map; the Node and Bun functions are copied with the maps the build wrote. */
export const VERCEL_MAPS = (options: ResolvedConfig): ServerSourcemap =>
  options.vercel?.runtime === "edge" ? SERVER_MAPS_NONE : SERVER_MAPS_OFF

/** The name a `vercel` build with Edge Functions goes by in the storage lists below; it is no preset. */
export const VERCEL_EDGE = "vercel-edge"

export const NO_CHECKS: PresetChecks = {}

export const drivers = (...names: string[]): StorageFact[] => names.map((driver) => ({ driver }))
