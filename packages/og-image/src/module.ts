import { existsSync, readFileSync } from "node:fs"
import { join, relative, resolve } from "node:path"
import {
  DiagnosticError,
  addAppPlugin,
  addServer,
  addTemplate,
  addTypeTemplate,
  createResolver,
  defineModule,
  diagnostic,
  useLogger,
} from "hamur/kit"
import { createFontSource, loadProviders, type FontSource } from "./build/fonts.ts"
import { prerenderImages } from "./build/prerender.ts"
import { rasterModule, wranglerProblem } from "./build/runtime.ts"
import {
  adapterModule,
  checkDefaultTemplate,
  routeImageFiles,
  scanTemplates,
  templatesModule,
  templateTypes,
  type OgImageRuntime,
} from "./build/templates.ts"
import { holdsEmoji, type OgFontData } from "./fonts.ts"
import type { OgImageOptions } from "./index.ts"
import { resolveOptions, runtimeRasteriser, runtimeWarnings } from "./options.ts"
import { HAMUR_E6107 } from "./diagnostics/HAMUR_E6107.ts"
import { HAMUR_W6110 } from "./diagnostics/HAMUR_W6110.ts"

export default defineModule<OgImageOptions>({
  meta: { name: "og-image", configKey: "ogImage" },
  setup(input, hamur) {
    const options = resolveOptions(input)
    const { rootDir, srcDir, layers, app, preset, buildDir, dir, dev, outputDir } = hamur.options
    const rasteriser = runtimeRasteriser(options.runtime, preset)
    const srcDirs = [srcDir, ...layers.map((layer) => layer.srcDir)]
    // the adapter is not resolved while modules set up, so every read of it is lazy
    const scan = () =>
      scanTemplates(
        rootDir,
        srcDirs,
        options,
        hamur.adapter.extensions.filter((ext) => ext !== ".ts" && ext !== ".js"),
      )

    addTemplate({
      filename: "og-image/templates",
      getContents: (_hamur, module) =>
        templatesModule(scan().map((template) => ({ ...template, file: module.importPath(template.file) }))),
    })
    addTemplate({
      filename: "og-image/adapter",
      getContents: (_hamur, module) =>
        adapterModule(
          scan().some((template) => template.kind === "component")
            ? module.importPath(Bun.resolveSync(hamur.adapter.serverEntry, rootDir))
            : undefined,
        ),
    })
    addTemplate({
      filename: "og-image/config",
      getContents: (ctx) => {
        const templates = scan()
        checkDefaultTemplate(options, templates)
        const config: OgImageRuntime = {
          template: options.template,
          width: options.width,
          height: options.height,
          prerender: options.prerender,
          runtime: options.runtime !== false,
          runtimeExt: rasteriser ? "png" : "svg",
          baseURL: app.baseURL,
          names: templates.map((template) => template.name),
          components: templates.filter((template) => template.kind === "component").map((template) => template.name),
          versions: Object.fromEntries(templates.map((template) => [template.name, template.version])),
          files: routeImageFiles(
            rootDir,
            srcDir,
            dir.pages.map((pages) => resolve(srcDir, pages)),
            ctx.routes,
          ),
        }
        return `export default ${JSON.stringify(config)};\n`
      },
    })
    let source: FontSource | undefined
    const fontSource = (): FontSource => {
      const fonts = (hamur.options as unknown as { fonts?: { priority?: unknown } }).fonts
      const priority =
        Array.isArray(fonts?.priority) && fonts.priority.every((name) => typeof name === "string")
          ? (fonts.priority as string[])
          : undefined
      return (source ??= createFontSource(options.fonts, options.emoji, {
        publicDirs: [hamur.options.publicDir, ...layers.map((layer) => layer.publicDir)],
        cacheDir: join(hamur.options.cacheDir, "og-image", "fonts"),
        providers: loadProviders,
        ...(priority ? { priority } : {}),
      }))
    }
    // the server bundle renders any text at run time, so it holds every emoji face; the build and a dev server without an emoji in a template do not
    const bundlesEmoji = () =>
      options.emoji === "noto" &&
      (dev ? scan().some((template) => holdsEmoji(readFileSync(template.file, "utf8"))) : rasteriser !== undefined)
    addTemplate({
      filename: "og-image/fonts",
      getContents: async () => {
        const fonts = fontSource()
        const data: OgFontData = { ...(await fonts.base()), emoji: bundlesEmoji() ? await fonts.allEmoji() : [] }
        return `export default ${JSON.stringify(data)};\n`
      },
    })
    addTemplate({
      filename: "og-image/raster",
      getContents: (_hamur, module) =>
        rasterModule(rasteriser, dev, options.runtime === false ? undefined : options.runtime.cloudflare, module),
    })
    addTypeTemplate({ filename: "og-image.d.ts", getContents: () => templateTypes(scan(), join(buildDir, "types")) })
    const resolver = createResolver(import.meta.url)
    addAppPlugin({ src: resolver.resolve("./runtime/plugin.ts"), mode: "server" })
    addServer(resolver.resolve("./server/door.ts"))

    if (!dev) {
      if (options.prerender) prerenderImages(hamur, {}, fontSource())
      if (options.fonts.length > 0) hamur.hooks.hook("build:before", async () => void (await fontSource().base()))
      hamur.hooks.hook("build:before", () => {
        for (const warning of runtimeWarnings(options.runtime, preset))
          useLogger("hamur").warn(diagnostic(HAMUR_W6110, { text: warning.replace(/^\[og-image\] /, "") }))
      })
      const binding = rasteriser === "cloudflare" && options.runtime !== false ? options.runtime.cloudflare : undefined
      if (binding !== undefined) {
        hamur.hooks.hook("build:done", () => {
          const file = join(outputDir, "wrangler.json")
          const problem = wranglerProblem(
            existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined,
            binding,
          )
          if (problem) throw new DiagnosticError(HAMUR_E6107, { text: problem })
        })
      }
    }

    hamur.hooks.hook("dev:change", (change) => {
      if (!srcDirs.some((root) => !relative(join(root, "og"), change.file).startsWith(".."))) return
      change.rebuildServer = true
      change.reload = true
    })
  },
})
