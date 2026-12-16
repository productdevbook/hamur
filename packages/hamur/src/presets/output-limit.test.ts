import { afterEach, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { addBuildLogSink, type LogRecord } from "../log/index.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { outputLimitOf, PRESETS } from "./index.ts"
import { presetProblem } from "./define.ts"
import { formatMiB, limitText, outputLimitWarning } from "./output-limit.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const MIB = 1024 * 1024
const SOURCE = "https://example.com/limits"
const dirs: string[] = []
const apps: FakeApp[] = []

afterEach(async () => {
  await Promise.all([
    ...dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
    ...apps.splice(0).map((app) => app.cleanup()),
  ])
})

async function output(files: Record<string, string | Uint8Array>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-limit-"))
  dirs.push(dir)
  for (const [file, bytes] of Object.entries(files)) {
    await mkdir(join(dir, file, ".."), { recursive: true })
    await writeFile(join(dir, file), bytes)
  }
  return dir
}

const limits = (serverBytes: number, measure: "raw" | "gzip" = "raw", mapsCounted = false) => ({
  serverBytes,
  measure,
  mapsCounted,
  source: SOURCE,
})
const noise = (length: number) => crypto.getRandomValues(new Uint8Array(length))

describe("outputLimitWarning", () => {
  test("a raw output over the limit names its size, the limit, the page and the five largest files", async () => {
    const dir = await output({
      "server/index.mjs": new Uint8Array(6 * MIB),
      "server/a.mjs": new Uint8Array(5 * MIB),
      "server/b.mjs": new Uint8Array(4 * MIB),
      "server/c.mjs": new Uint8Array(3 * MIB),
      "server/d.mjs": new Uint8Array(2 * MIB),
      "server/e.mjs": new Uint8Array(MIB),
    })
    expect(await outputLimitWarning({ name: "small", limits: limits(10 * MIB), serveStatic: false }, dir)).toBe(
      diagnostic(
        "HAMUR_W2087",
        `The server output is 21 MiB; small takes at most 10 MiB (${SOURCE}). Largest files: server/index.mjs (6 MiB), server/a.mjs (5 MiB), server/b.mjs (4 MiB), server/c.mjs (3 MiB), server/d.mjs (2 MiB)`,
      ),
    )
  })

  test("an output at the limit, source maps the preset leaves out and a preset without limits do not warn", async () => {
    const dir = await output({
      "server/index.mjs": new Uint8Array(MIB),
      "server/index.mjs.map": new Uint8Array(5 * MIB),
    })
    expect(await outputLimitWarning({ name: "small", limits: limits(MIB), serveStatic: false }, dir)).toBeUndefined()
    expect(await outputLimitWarning({ name: "small", serveStatic: false }, dir)).toBeUndefined()
  })

  test("a preset that counts source maps warns for a map the same output passes without", async () => {
    const dir = await output({
      "server/index.mjs": new Uint8Array(MIB),
      "server/index.mjs.map": new Uint8Array(MIB),
    })
    const named = (name: string, mapsCounted: boolean) => ({
      name,
      limits: limits(MIB + 1024, "raw", mapsCounted),
      serveStatic: false,
    })
    expect(await outputLimitWarning(named("aws-lambda", true), dir)).toContain("The server output is 2 MiB")
    expect(await outputLimitWarning(named("cloudflare", false), dir)).toBeUndefined()
    const unset = {
      name: "custom",
      limits: { serverBytes: MIB + 1024, measure: "raw" as const, source: SOURCE },
      serveStatic: false,
    }
    expect(await outputLimitWarning(unset, dir)).toContain("The server output is 2 MiB")
    const lambda = PRESETS.find((preset) => preset.name === "aws-lambda")!
    const cloudflare = PRESETS.find((preset) => preset.name === "cloudflare")!
    expect(lambda.limits?.mapsCounted).toBe(true)
    expect(cloudflare.limits?.mapsCounted).toBe(false)
    for (const preset of PRESETS.filter((preset) => preset.limits && preset.name !== "cloudflare"))
      expect(preset.limits?.mapsCounted, preset.name).toBe(true)
  })

  test("a gzip limit counts the compressed size of each file, not the raw size", async () => {
    const dir = await output({ "server/index.mjs": "a".repeat(2 * MIB) })
    expect(
      await outputLimitWarning({ name: "gz", limits: limits(MIB, "gzip"), serveStatic: false }, dir),
    ).toBeUndefined()
    const random = await output({ "server/index.mjs": noise(2 * MIB) })
    expect(await outputLimitWarning({ name: "gz", limits: limits(MIB, "gzip"), serveStatic: false }, random)).toContain(
      "gz takes at most 1 MiB",
    )
  })

  test("public/ counts only where the server serves it", async () => {
    const dir = await output({ "server/index.mjs": new Uint8Array(MIB), "public/big.bin": new Uint8Array(2 * MIB) })
    expect(await outputLimitWarning({ name: "p", limits: limits(2 * MIB), serveStatic: false }, dir)).toBeUndefined()
    expect(await outputLimitWarning({ name: "p", limits: limits(2 * MIB), serveStatic: true }, dir)).toContain(
      "Largest files: public/big.bin (2 MiB), server/index.mjs (1 MiB)",
    )
  })
})

describe("limits on a preset", () => {
  test("a limits that is not { serverBytes, measure, mapsCounted?, source } breaks the preset contract", () => {
    const base = PRESETS.find((preset) => preset.name === "bun")!
    for (const bad of [
      null,
      {},
      limits(0),
      limits(-1),
      { ...limits(1), measure: "zip" },
      { ...limits(1), source: "" },
      { ...limits(1), mapsCounted: "yes" },
    ])
      expect(presetProblem({ ...base, limits: bad })).toContain(
        "limits must be { serverBytes, measure, mapsCounted?, source }",
      )
    expect(presetProblem({ ...base, limits: limits(1) })).toBeUndefined()
  })

  test("each preset page states its limit and its source as the field has them", async () => {
    const pages = join(import.meta.dir, "../../../../apps/web/content/11-deploy/presets")
    const files = await readdir(pages)
    const limited = PRESETS.filter((preset) => preset.limits)
    expect(limited.map((preset) => preset.name).sort()).toEqual([
      "aws-amplify",
      "aws-lambda",
      "cloudflare",
      "lambda-edge",
      "netlify-edge",
      "vercel",
    ])
    for (const preset of limited) {
      const page = (
        await Promise.all(files.map(async (file) => ({ file, text: await Bun.file(join(pages, file)).text() })))
      ).find(({ text }) => new RegExp(`\\| Preset +\\| \`${preset.name}\` +\\|`).test(text))
      expect(page, preset.name).toBeDefined()
      expect(page!.text, preset.name).toContain(
        `is at most ${limitText(preset.limits!)} ([source](${preset.limits!.source}))`,
      )
    }
  })

  test("formatMiB prints whole and fractional sizes", () => {
    expect(formatMiB(250 * MIB)).toBe("250 MiB")
    expect(formatMiB(1.5 * MIB)).toBe("1.5 MiB")
    expect(formatMiB(512 * 1024)).toBe("512 KiB")
    expect(formatMiB(1000)).toBe("1000 B")
  })
})

describe("the build", () => {
  test("a preset of a small limit warns once the output is written, and a roomy one does not", async () => {
    const preset = (name: string, serverBytes: number) => `import { fileURLToPath } from "node:url";
import { definePreset } from "hamur/kit";

export default definePreset({
  name: ${JSON.stringify(name)},
  runtime: "bun",
  serverTarget: "bun",
  lifetime: "process",
  startup: "load",
  ownsProcess: true,
  entry: fileURLToPath(new URL("../node_modules/hamur/src/presets/bun.ts", import.meta.url)),
  serveStatic: false,
  limits: { serverBytes: ${serverBytes}, measure: "raw", mapsCounted: true, source: ${JSON.stringify(SOURCE)} },
  features: { websockets: "unsupported", pubsub: "unsupported", streaming: "stable", metrics: "unsupported", imageTransforms: "unsupported", envSecrets: "stable", durableObjects: "unsupported" },
});
`
    const files = {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "presets/small.ts": preset("small", 1000),
      "presets/roomy.ts": preset("roomy", 1000 * MIB),
    }
    const run = async (file: string): Promise<string[]> => {
      const app = await createApp(
        files,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "./presets/${file}.ts" }));`,
      )
      apps.push(app)
      const records: LogRecord[] = []
      const remove = addBuildLogSink({ write: (record) => void records.push(record) })
      try {
        await build(await createContext({ rootDir: app.root }))
      } finally {
        remove()
      }
      return records.map((record) => String(record.msg)).filter((msg) => msg.startsWith("HAMUR_W2087"))
    }
    const [warning] = await run("small")
    expect(warning).toMatch(
      /^HAMUR_W2087 The server output is [\d.]+ (?:KiB|MiB); small takes at most 1000 B \(https:\/\/example\.com\/limits\)\. Largest files: server\/index\.mjs \(/,
    )
    expect(await run("roomy")).toEqual([])
  }, 60_000)
})

describe("the vercel runtime", () => {
  const vercelWarnings = async (runtime: "node" | "edge"): Promise<string[]> => {
    const big = Buffer.from(crypto.getRandomValues(new Uint8Array(2 * MIB))).toString("base64")
    const app = await createApp(
      {
        "app/pages/index.ts": `const big = ${JSON.stringify(big)};\nexport default () => "<pre>" + big + "</pre>";`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel", vercel: { runtime: ${JSON.stringify(runtime)} } }));`,
    )
    apps.push(app)
    const records: LogRecord[] = []
    const remove = addBuildLogSink({ write: (record) => void records.push(record) })
    try {
      await build(await createContext({ rootDir: app.root }))
    } finally {
      remove()
    }
    return records.map((record) => String(record.msg)).filter((msg) => msg.startsWith("HAMUR_W2087"))
  }

  test("an Edge Function is measured against the Hobby plan's gzip limit, a Node function against its own", () => {
    expect(outputLimitOf({ preset: "vercel", vercel: { runtime: "edge" } } as never)).toEqual({
      name: "vercel (Edge Function, Hobby plan)",
      limits: {
        serverBytes: MIB,
        measure: "gzip",
        mapsCounted: true,
        source: "https://vercel.com/docs/functions/runtimes/edge",
      },
    })
    for (const vercel of [{ runtime: "node" }, { runtime: "bun" }, undefined])
      expect(outputLimitOf({ preset: "vercel", vercel } as never)).toEqual({
        name: "vercel",
        limits: PRESETS.find((preset) => preset.name === "vercel")!.limits,
      })
    expect(outputLimitOf({ preset: "netlify-edge" } as never).limits).toBe(
      PRESETS.find((preset) => preset.name === "netlify-edge")!.limits,
    )
  })

  test("an edge build over 1 MiB gzipped warns with the edge numbers, a node build of the same size does not", async () => {
    const [warning] = await vercelWarnings("edge")
    expect(warning).toMatch(
      /^HAMUR_W2087 The server output is [\d.]+ MiB; vercel \(Edge Function, Hobby plan\) takes at most 1 MiB \(https:\/\/vercel\.com\/docs\/functions\/runtimes\/edge\)\. Largest files: server\/index\.mjs \(/,
    )
    expect(await vercelWarnings("node")).toEqual([])
  }, 120_000)
})
