import { expect, test } from "bun:test"
import { DETECTION, getPreset, PRESETS, runtimeName, type Preset } from "./index.ts"

// The hand lists the preset traits replaced, frozen as the code had them; `runtime` lists were tested against `runtimeName`, `name` lists against the preset name.
const OLD = {
  /** build/modules/server-entry.ts: no `await handler.ready()` at load, by name. */
  SERVERLESS_PRESETS: {
    by: "name",
    names: [
      "cloudflare",
      "cloudflare-pages",
      "vercel",
      "netlify",
      "netlify-edge",
      "standard",
      "node-middleware",
      "aws-lambda",
      "lambda-edge",
      "azure-swa",
      "azure-functions",
      "edgeone-pages",
      "zeabur",
      "stormkit",
      "zephyr",
    ],
  },
  /** runtime/handler.ts: runtime config resolved at the first request. */
  DEFERRED_CONFIG: {
    by: "runtime",
    names: [
      "cloudflare",
      "vercel",
      "netlify",
      "netlify-edge",
      "aws-lambda",
      "lambda-edge",
      "azure",
      "edgeone-pages",
      "zeabur",
      "stormkit",
    ],
  },
  /** runtime/handler.ts: logs and spans flushed after each request. */
  FLUSH_EACH_REQUEST: {
    by: "runtime",
    names: [
      "cloudflare",
      "vercel",
      "netlify",
      "netlify-edge",
      "aws-lambda",
      "lambda-edge",
      "azure",
      "edgeone-pages",
      "zeabur",
      "stormkit",
    ],
  },
  /** build/modules/server-entry.ts: `tasks.runOnStart` written into the server entry. */
  START_PRESETS: { by: "runtime", names: ["bun", "node", "static", "aws-amplify"] },
  /** build/env.ts: a bad env at start exits 1. */
  EXIT_PRESETS: { by: "runtime", names: ["bun", "node", "vercel", "netlify", "aws-amplify"] },
  /** build/modules/server-entry.ts: the default log sink writes lines. */
  LINE_SINK_PRESETS: { by: "runtime", names: ["bun", "node", "vercel", "netlify", "aws-amplify"] },
  /** build/modules/server-entry.ts: `#hamur/asset-reader` imported. */
  FILE_READER_PRESETS: { by: "runtime", names: ["bun", "node", "static", "aws-amplify"] },
  /** presets/index.ts `checkPreset`: `tasks.runOnStart` refused because a function has no server start, by name. */
  RUN_ON_START_FUNCTION: {
    by: "name",
    names: [
      "vercel",
      "netlify",
      "netlify-edge",
      "standard",
      "aws-lambda",
      "lambda-edge",
      "azure-swa",
      "azure-functions",
      "edgeone-pages",
      "zeabur",
      "stormkit",
      "zephyr",
    ],
  },
} as const

/** `Preset.runtime` as the presets set it before it was required; every other preset's runtime was its name, every host alias's `node`. */
const OLD_RUNTIME: Record<string, string> = {
  "vercel-static": "static",
  "netlify-static": "static",
  "netlify-edge": "netlify-edge",
  "cloudflare-pages": "cloudflare",
  "cloudflare-pages-static": "static",
  "cloudflare-static": "static",
  "azure-swa": "azure",
  "azure-functions": "azure",
  "zeabur-static": "static",
  "firebase-app-hosting": "node",
  "iis-node": "node",
  "iis-handler": "node",
  "github-pages": "static",
  "gitlab-pages": "static",
  "bun-compile": "bun",
}

const TRAIT: Record<keyof typeof OLD, (preset: Preset) => boolean> = {
  SERVERLESS_PRESETS: (preset) => preset.startup === "request",
  DEFERRED_CONFIG: (preset) => preset.startup === "request" && preset.lifetime === "request",
  FLUSH_EACH_REQUEST: (preset) => preset.lifetime === "request",
  START_PRESETS: (preset) => preset.lifetime === "process" && preset.startup === "load",
  EXIT_PRESETS: (preset) => preset.ownsProcess,
  LINE_SINK_PRESETS: (preset) => preset.ownsProcess,
  FILE_READER_PRESETS: (preset) => preset.serveStatic || preset.prerender !== undefined,
  RUN_ON_START_FUNCTION: (preset) =>
    preset.startup === "request" && preset.name !== "node-middleware" && preset.runtime !== "cloudflare",
}

const ALIASES = DETECTION.slice(12).map((row) => row.preset)
const NAMES = [...PRESETS.map((preset) => preset.name), ...ALIASES]

test("for every preset and host alias, membership of each replaced list equals its trait test", () => {
  expect(ALIASES).toEqual([
    "render",
    "koyeb",
    "heroku",
    "cleavr",
    "flightcontrol",
    "upsun",
    "zerops",
    "alwaysdata",
    "digitalocean",
    "cloud-run",
  ])
  const mismatches: string[] = []
  for (const name of NAMES) {
    const preset = getPreset(name)
    const runtime = ALIASES.includes(name) ? "node" : (OLD_RUNTIME[name] ?? name)
    if (runtimeName(name) !== runtime) mismatches.push(`${name}: runtime ${runtimeName(name)}, was ${runtime}`)
    for (const [list, { by, names }] of Object.entries(OLD) as Array<
      [keyof typeof OLD, (typeof OLD)[keyof typeof OLD]]
    >) {
      const member = (names as readonly string[]).includes(by === "name" ? name : runtime)
      if (member !== TRAIT[list](preset))
        mismatches.push(`${name}: ${list} ${member ? "has it" : "lacks it"}, the trait test says ${!member}`)
    }
  }
  expect(mismatches).toEqual([])
})
