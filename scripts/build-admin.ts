import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { basename, join } from "node:path"
import type { AdminManifest } from "../packages/cms/src/build/admin.ts"

/** `@hamur/cms`, whose `admin/` source this builds into `admin-dist/`. */
export const CMS_DIR = join(import.meta.dir, "../packages/cms")

/**
 * Builds the admin of `@hamur/cms` on `@hamur/ui-web` into `<dir>/admin-dist/`: hashed chunks, which the module serves as
 * immutable, and `manifest.json`, which names the entry, its styles and the script of a page in the live preview.
 */
export async function buildAdmin(dir: string = CMS_DIR): Promise<AdminManifest> {
  const outdir = join(dir, "admin-dist")
  rmSync(outdir, { recursive: true, force: true })
  mkdirSync(outdir, { recursive: true })
  const result = await Bun.build({
    entrypoints: [join(dir, "admin/main.ts"), join(dir, "admin/live.ts")],
    outdir,
    target: "browser",
    format: "esm",
    splitting: true,
    minify: true,
    naming: { entry: "[name].[hash].[ext]", chunk: "[name].[hash].[ext]", asset: "[name].[hash].[ext]" },
    define: { "process.env.NODE_ENV": '"production"' },
  })
  if (!result.success) throw new Error(`build-admin: ${result.logs.map(String).join("\n")}`)
  const entryOf = (name: string) => {
    const entry = result.outputs.find(
      ({ kind, path }) => kind === "entry-point" && path.endsWith(".js") && basename(path).startsWith(`${name}.`),
    )
    if (!entry) throw new Error(`build-admin: the build wrote no entry for admin/${name}.ts`)
    return basename(entry.path)
  }
  const manifest: AdminManifest = {
    script: entryOf("main"),
    live: entryOf("live"),
    styles: result.outputs.filter((output) => output.path.endsWith(".css")).map((output) => basename(output.path)),
  }
  writeFileSync(join(outdir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`)
  return manifest
}

if (import.meta.main) {
  const { script } = await buildAdmin()
  console.log(`packages/cms/admin-dist/${script}`)
}
