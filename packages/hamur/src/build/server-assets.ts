import { cp, mkdir, readdir, stat } from "node:fs/promises"
import { dirname, join, sep } from "node:path"
import { kitState } from "../kit/context.ts"
import { runtimeName } from "../presets/index.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import type { HamurContext } from "./context.ts"
import { sourceDirs } from "./layers.ts"

const q = JSON.stringify
const MiB = 1024 * 1024
const STORAGE_DRIVERS = join(import.meta.dir, "../server/storage/drivers")

/** A file up to this size is inlined in the server bundle; a larger one is copied beside it. */
export const INLINE_LIMIT = MiB
/** Half the 64 MiB a Worker may hold uncompressed. */
export const CLOUDFLARE_WARN = 32 * MiB

export interface ServerAssetFile {
  key: string
  file: string
  size: number
}

export interface ServerAssetMount {
  /** The mount name, `assets:<name>`. */
  mount: string
  name: string
  /** Highest priority first. */
  dirs: string[]
}

export function serverAssetMounts(hamur: HamurContext): ServerAssetMount[] {
  const app = sourceDirs(hamur.options).map(({ serverDir }) => join(serverDir, "assets"))
  const mounts = [
    { name: "server", dirs: app },
    ...kitState(hamur).serverAssets.map(({ name, dir }) => ({ name, dirs: [dir] })),
  ]
  return mounts.map(({ name, dirs }) => ({ mount: `assets:${name}`, name, dirs }))
}

/** The files of a mount; a path in a higher directory hides the same path below. Keys are paths with `/` turned into `:`. */
export async function scanServerAssets({ dirs }: ServerAssetMount): Promise<ServerAssetFile[]> {
  const found = new Map<string, ServerAssetFile>()
  for (const dir of dirs) {
    const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])
    for (const entry of entries) {
      if (!entry.isFile()) continue
      const file = join(entry.parentPath, entry.name)
      const key = file
        .slice(dir.length + 1)
        .split(sep)
        .join(":")
      if (!found.has(key)) found.set(key, { key, file, size: (await stat(file)).size })
    }
  }
  return [...found.values()].sort((a, b) => a.key.localeCompare(b.key))
}

const inlined = (hamur: HamurContext, file: ServerAssetFile) =>
  runtimeName(hamur.options.preset) === "cloudflare" ||
  hamur.options.preset === "bun-compile" ||
  file.size <= INLINE_LIMIT
const copyPath = (mount: ServerAssetMount, file: ServerAssetFile) => join("assets", mount.name, ...file.key.split(":"))

const moduleId = (index: number) => `#hamur/server-asset-${index}`

/** `#hamur/server-assets`: mounts each assets mount; `hamur dev` reads the directories live, a build gets the inlined bytes and the paths of the copied files. */
export async function serverAssetsModule(hamur: HamurContext): Promise<string> {
  const mounts = serverAssetMounts(hamur)
  const lines = [
    `import { mountAssets${hamur.options.dev ? "" : ", entriesSource"} } from ${q(join(STORAGE_DRIVERS, "assets.ts"))};`,
  ]
  if (hamur.options.dev) {
    lines.push(`import { liveSource } from ${q(join(STORAGE_DRIVERS, "assets-fs.ts"))};`)
    for (const { mount, dirs } of mounts) lines.push(`mountAssets(${q(mount)}, liveSource(${q(dirs)}));`)
    return `${lines.join("\n")}\n`
  }
  let next = 0
  let copied = false
  const body: string[] = []
  for (const mount of mounts) {
    const entries: string[] = []
    for (const file of await scanServerAssets(mount)) {
      if (inlined(hamur, file)) {
        const id = moduleId(next++)
        const base64 = Buffer.from(await Bun.file(file.file).bytes()).toString("base64")
        hamur.vfs.set(id, `export default Uint8Array.from(atob(${q(base64)}), (char) => char.charCodeAt(0));\n`)
        entries.push(`${q(file.key)}: () => import(${q(id)}).then((module) => module.default)`)
      } else {
        copied = true
        entries.push(
          `${q(file.key)}: () => readFile(new URL(${q(copyPath(mount, file).split(sep).map(encodeURIComponent).join("/"))}, root))`,
        )
      }
    }
    body.push(
      `mountAssets(${q(mount.mount)}, entriesSource({\n  ${entries.join(",\n  ")}${entries.length ? "," : ""}\n}));`,
    )
  }
  if (copied) {
    lines.push(`import { readFile } from "node:fs/promises";`)
    lines.push(`const root = new URL(import.meta.url.includes("/chunks/") ? "../" : "./", import.meta.url);`)
  }
  return `${[...lines, ...body].join("\n")}\n`
}

/** Copies the files too large to inline to `<server output>/assets/<name>/`. */
export async function copyServerAssets(hamur: HamurContext, serverOut: string): Promise<void> {
  for (const mount of serverAssetMounts(hamur)) {
    for (const file of await scanServerAssets(mount)) {
      if (inlined(hamur, file)) continue
      const target = join(serverOut, copyPath(mount, file))
      await mkdir(dirname(target), { recursive: true })
      await cp(file.file, target)
    }
  }
}

/** True when a build of this preset copies files beside the server bundle. */
export async function hasCopiedServerAssets(hamur: HamurContext): Promise<boolean> {
  for (const mount of serverAssetMounts(hamur))
    if ((await scanServerAssets(mount)).some((file) => !inlined(hamur, file))) return true
  return false
}

/** The warning of a cloudflare build whose server assets pass 32 MiB. */
export async function serverAssetsWarning(hamur: HamurContext): Promise<string | undefined> {
  if (runtimeName(hamur.options.preset) !== "cloudflare") return undefined
  let total = 0
  for (const mount of serverAssetMounts(hamur)) for (const file of await scanServerAssets(mount)) total += file.size
  return total > CLOUDFLARE_WARN ? diagnostic("HAMUR_W1187", { size: (total / MiB).toFixed(1) }) : undefined
}
