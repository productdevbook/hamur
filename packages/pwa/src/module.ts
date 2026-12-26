import { readdirSync } from "node:fs"
import { resolve } from "node:path"
import {
  addAppPlugin,
  addTemplate,
  addWatchFile,
  createResolver,
  defineModule,
  emitFile,
  type HamurContext,
} from "hamur/kit"
import type { WebAppManifestIcon } from "hamur"
import { APPLE_SIZE, readSource, resizeIcon } from "./build/icons.ts"
import { resolveOptions, type ResolvedPwaOptions } from "./options.ts"
import type { PwaOptions } from "./types.ts"

const APPLE_ICON = /^apple-icon\d*\.(png|jpe?g)$/

function hasAppleIcon(hamur: HamurContext): boolean {
  return [hamur.options.srcDir, ...hamur.options.layers.map((layer) => layer.srcDir)].some((dir) => {
    try {
      return readdirSync(dir).some((name) => APPLE_ICON.test(name))
    } catch {
      return false
    }
  })
}

/** Each size of `file` as an emitted, content-hashed PNG; returns the URLs by size. */
async function emitSizes(
  prefix: string,
  file: string,
  bytes: Uint8Array,
  sizes: number[],
): Promise<Array<{ size: number; url: string }>> {
  const digest = new Bun.CryptoHasher("sha256").update(bytes).digest("hex")
  const out: Array<{ size: number; url: string }> = []
  for (const size of sizes)
    out.push({
      size,
      url: await emitFile({ name: `${prefix}-${size}.png`, source: await resizeIcon(file, digest, bytes, size) }),
    })
  return out
}

async function makeIcons(
  icons: NonNullable<Exclude<ResolvedPwaOptions["icons"], false>>,
  hamur: HamurContext,
): Promise<{ manifest: WebAppManifestIcon[]; apple?: string }> {
  const { rootDir } = hamur.options
  const apple = icons.apple && !hasAppleIcon(hamur)
  const largest = Math.max(...icons.sizes, apple ? APPLE_SIZE : 0)
  const manifest: WebAppManifestIcon[] = []
  const entry = (size: number, url: string, purpose: string): WebAppManifestIcon => ({
    src: url,
    sizes: `${size}x${size}`,
    type: "image/png",
    purpose,
  })

  const file = resolve(rootDir, icons.source)
  const bytes = await readSource("source", icons.source, file, largest)
  addWatchFile(file)
  for (const { size, url } of await emitSizes("pwa-icon", file, bytes, icons.sizes))
    manifest.push(entry(size, url, "any"))
  let appleURL: string | undefined
  if (apple) appleURL = (await emitSizes("pwa-apple", file, bytes, [APPLE_SIZE]))[0]!.url

  if (icons.maskable !== undefined) {
    const maskableFile = resolve(rootDir, icons.maskable)
    const maskableBytes = await readSource("maskable", icons.maskable, maskableFile, largest)
    addWatchFile(maskableFile)
    for (const { size, url } of await emitSizes("pwa-maskable", maskableFile, maskableBytes, icons.sizes))
      manifest.push(entry(size, url, "maskable"))
  }
  return { manifest, ...(appleURL === undefined ? {} : { apple: appleURL }) }
}

export default defineModule<PwaOptions>({
  meta: { name: "pwa" },
  async setup(input, hamur) {
    const options = resolveOptions(input)
    const { app } = hamur.options
    const head = { ...app.head }
    const links = [...(head.link ?? [])]
    const metas = [...(head.meta ?? [])]

    const manifest = app.manifest === false ? false : { ...app.manifest }
    if (manifest && manifest.display === undefined) manifest.display = "standalone"

    if (options.icons) {
      const made = await makeIcons(options.icons, hamur)
      if (manifest) manifest.icons = [...(manifest.icons ?? []), ...made.manifest]
      if (made.apple !== undefined)
        links.push({ rel: "apple-touch-icon", sizes: `${APPLE_SIZE}x${APPLE_SIZE}`, href: made.apple })
    }

    if (manifest && manifest.theme_color !== undefined && !metas.some((meta) => meta.name === "theme-color"))
      metas.push({ name: "theme-color", content: manifest.theme_color })

    addTemplate({
      filename: "pwa/options",
      getContents: () => `export default ${JSON.stringify({ registerType: options.registerType })};\n`,
    })
    addAppPlugin({ src: createResolver(import.meta.url).resolve("./client/plugin.ts"), mode: "all" })

    app.manifest = manifest
    app.head = { ...head, ...(links.length > 0 ? { link: links } : {}), ...(metas.length > 0 ? { meta: metas } : {}) }
  },
})
