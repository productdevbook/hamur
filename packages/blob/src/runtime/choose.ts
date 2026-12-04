import type { ResolvedBlobDriver } from "../types.ts"

/** The driver of this run: `prerender` (`blob.dev`, else the build's driver) while prerendering, else `config`. */
export function chooseDriver(
  prerendering: boolean,
  config: ResolvedBlobDriver | null,
  prerender: ResolvedBlobDriver | null,
): ResolvedBlobDriver {
  const chosen = prerendering ? prerender : config
  if (!chosen) throw new Error("@hamur/blob has no driver for this preset; set blob.driver")
  // the prerender runs the server in the build's Bun process, where no R2 binding exists
  if (prerendering && chosen.driver === "cloudflare-r2") {
    throw new Error(
      '@hamur/blob: the "cloudflare-r2" driver cannot run in the prerender (it runs on: cloudflare); set blob.dev',
    )
  }
  return chosen
}
