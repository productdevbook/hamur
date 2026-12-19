import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createContext } from "../../../hamur/src/build/context.ts"
import { addBuildLogSink, type LogRecord } from "../../../hamur/src/log/index.ts"
import { createApp, linkPackages, type FakeApp } from "../../../../tests/utils/app.ts"
import type { ImageEndpointOptions } from "../types.ts"
import { diagnostic } from "hamur/kit"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../hamur/src/config/use.ts"))

const TIMEOUT = 60_000
const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

async function endpointOf(
  preset: string,
  dev: boolean,
  image = "{}",
  modules = ["@hamur/image"],
): Promise<{ app: FakeApp; endpoint?: ImageEndpointOptions; text?: string }> {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";`, "public/a.png": "", "images/b.png": "" },
    `${modules.map((specifier, i) => `import m${i} from ${JSON.stringify(specifier)};\n`).join("")}import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, use: [${modules.map((_, i) => (i === 0 ? `m${i}(${image})` : `m${i}()`)).join(", ")}] }));`,
  )
  apps.push(app)
  await linkPackages(app.root)
  const hamur = await createContext({ rootDir: app.root, dev })
  if (!hamur.vfs.has("#hamur/image/endpoint")) return { app }
  const text = await hamur.vfs.source("#hamur/image/endpoint", "server")
  return { app, endpoint: JSON.parse(/^export default (.*);$/m.exec(text)![1]!) as ImageEndpointOptions, text }
}

async function optionsOf(app: FakeApp, dev: boolean): Promise<Record<string, unknown>> {
  const hamur = await createContext({ rootDir: app.root, dev })
  const templates: { filename: string; getContents: (hamur: unknown) => string | Promise<string> }[] = []
  await hamur.hooks.callHook("templates:extend", templates as never)
  const text = await templates.find((entry) => entry.filename === "image/options")!.getContents(hamur)
  return JSON.parse(/^export default (.*);$/m.exec(text)![1]!) as Record<string, unknown>
}

test(
  "the bun preset gets the endpoint; hamur dev reads the source dirs live; the node and static presets get no route",
  async () => {
    expect((await endpointOf("bun", false)).endpoint).toEqual({
      dev: false,
      dirs: [],
      assets: false,
      maxPixels: 50_000_000,
      maxBytes: 26_214_400,
    })
    const dev = await endpointOf("node", true, `{ maxPixels: 1000 }`)
    expect(dev.endpoint).toEqual({
      dev: true,
      dirs: [join(dev.app.root, "public")],
      assets: false,
      maxPixels: 1000,
      maxBytes: 26_214_400,
    })
    expect((await endpointOf("node", false)).endpoint).toBeUndefined()
    expect((await endpointOf("static", false)).endpoint).toBeUndefined()
  },
  TIMEOUT,
)

test(
  "a preset with a server gets the image 404 route where transforms run at build, and no static preset does",
  async () => {
    const routes = async (preset: string) => {
      const { app } = await endpointOf(preset, false)
      const hamur = await createContext({ rootDir: app.root, dev: false })
      return hamur.serverRoutes.filter((route) => route.path.includes("/_hamur/image")).length
    }
    expect(await routes("node")).toBe(1)
    for (const preset of ["static", "cloudflare-pages-static", "vercel-static"])
      expect([preset, await routes(preset)]).toEqual([preset, 0])
  },
  TIMEOUT,
)

test(
  "image.dir outside the public dirs is read from the assets:image mount by a built server and from the dir under hamur dev",
  async () => {
    expect((await endpointOf("bun", false, `{ dir: "images" }`)).endpoint).toMatchObject({
      dev: false,
      dirs: [],
      assets: true,
    })
    const dev = await endpointOf("bun", true, `{ dir: "images" }`)
    expect(dev.endpoint).toMatchObject({ dev: true, dirs: [join(dev.app.root, "images")], assets: false })
  },
  TIMEOUT,
)

const BLOB = `{ sources: { blob: { prefix: "/blob/" } } }`
const WITH_BLOB = ["@hamur/image", "@hamur/blob"]

test(
  "image.sources.blob without blob() in use fails the load",
  async () => {
    await expect(endpointOf("bun", false, BLOB)).rejects.toThrow("image.sources.blob needs blob() in use")
  },
  TIMEOUT,
)

test(
  "with image.sources.blob the bun preset and hamur dev read blobs through useBlob, and the provider transforms them",
  async () => {
    const bun = await endpointOf("bun", false, BLOB, WITH_BLOB)
    expect(bun.endpoint).toMatchObject({ dev: false, blobPrefix: "/blob/" })
    expect(bun.text).toMatch(/export \{ useBlob \} from ".*blob\/src\/server\/index\.ts";/)
    expect(await optionsOf(bun.app, false)).not.toHaveProperty("blobUntransformed")
    const dev = await endpointOf("node", true, BLOB, WITH_BLOB)
    expect(dev.endpoint).toMatchObject({ dev: true, blobPrefix: "/blob/" })
    expect((await endpointOf("bun", false)).text).toContain("export const useBlob = undefined;")
  },
  TIMEOUT,
)

test(
  "image.sources.blob on a preset that transforms at build warns once and the hamur provider leaves blob sources untransformed",
  async () => {
    const records: LogRecord[] = []
    const remove = addBuildLogSink({ write: (record) => void records.push(record) })
    try {
      const node = await endpointOf(
        "node",
        false,
        `{ sources: { blob: { prefix: "/blob/" } }, providers: { thumbs: { provider: "hamur" } } }`,
        WITH_BLOB,
      )
      expect(node.endpoint).toBeUndefined()
      expect(await optionsOf(node.app, false)).toMatchObject({
        blobUntransformed: { prefixes: ["/blob/"], providers: ["hamur", "thumbs"] },
      })
      const other = await endpointOf(
        "node",
        false,
        `{ provider: "none", sources: { blob: { prefix: "/blob/" } } }`,
        WITH_BLOB,
      )
      expect(await optionsOf(other.app, false)).not.toHaveProperty("blobUntransformed")
    } finally {
      remove()
    }
    const lines = records.map((record) => `[${record.bindings.name}] ${record.msg}`)
    expect(lines).toContain(
      "[image] " +
        diagnostic(
          {
            code: "HAMUR_W6005",
            message:
              "image.sources.blob needs run-time transforms; the node preset transforms at build, so blob sources are served untransformed",
          },
          {},
        ),
    )
  },
  TIMEOUT,
)

test(
  "image.endpoint gives the endpoint its max-age and a generated door with its path as the route",
  async () => {
    const { app, endpoint } = await endpointOf("bun", false, `{ endpoint: { path: "/img/", maxAge: 60 } }`)
    expect(endpoint).toMatchObject({ dev: false, maxAge: 60 })
    const hamur = await createContext({ rootDir: app.root, dev: false })
    const templates: { filename: string; getContents: (hamur: unknown, module: unknown) => string }[] = []
    await hamur.hooks.callHook("templates:extend", templates as never)
    const handler = templates
      .find((entry) => entry.filename === "image/server/handler.ts")!
      .getContents(hamur, { importPath: () => "./answer.ts" })
    expect(handler).toContain('route: "/img/**:path",')
    expect(handler).toContain("answerImage(event)")
    expect(templates.find((entry) => entry.filename === "image/server/door.ts")!.getContents(hamur, {})).toBe(
      'export { imageEndpoint } from "./handler.ts";\n',
    )
    expect((await endpointOf("bun", false)).endpoint).not.toHaveProperty("maxAge")
  },
  TIMEOUT,
)
