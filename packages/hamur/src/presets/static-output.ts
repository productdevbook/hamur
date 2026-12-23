import { rm } from "node:fs/promises"
import { join } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { buildLogger } from "../log/index.ts"
import {
  cloudflareStaticAssets,
  compatibilityDate,
  keepHomeSlash,
  movePublicBelowBase,
  relocateWranglerPaths,
  WRANGLER_DEPLOY,
} from "./cloudflare-output.ts"
import { appWranglerConfig, selectEnvironment } from "./wrangler-config.ts"
import { copyPublicBelowBase, projectName } from "./output.ts"
import { vercelEntries, vercelRoutes } from "./vercel-output.ts"
import { cdnRules } from "./cdn-rules.ts"
import type { PresetContext } from "./types.ts"
import { finalizeStatic, warnStatic } from "./static.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

/** `.vercel/output/` with `config.json` (`version: 3`, the header and redirect routes, then the rewrite and proxy routes a Vercel route carries) and `static/`, no function. */
export async function finalizeVercelStatic(hamur: PresetContext): Promise<void> {
  const out = join(hamur.options.rootDir, ".vercel/output")
  await rm(out, { recursive: true, force: true })
  await copyPublicBelowBase(hamur, join(out, "static"))
  await Bun.write(
    join(out, "config.json"),
    `${JSON.stringify({ version: 3, routes: vercelRoutes(hamur, new Map(), true, hamur.prerendered) }, null, 2)}\n`,
  )
  const proxied = cdnRules(hamur, "vercel", vercelEntries).flatMap(({ key, kind }) =>
    kind === "proxy" ? [key.key] : [],
  )
  await warnStatic(hamur, new Set(proxied))
  buildLogger("hamur").info("Vercel output directory: .vercel/output (deploy with: vercel deploy --prebuilt)")
}

/** The `static` output with `_headers` and `_redirects` copied to `dist/`, the directory `netlify` publishes; no function. */
export async function finalizeNetlifyStatic(hamur: HamurContext): Promise<void> {
  await finalizeStatic(hamur, false)
  const dist = join(hamur.options.rootDir, "dist")
  await rm(dist, { recursive: true, force: true })
  await copyPublicBelowBase(hamur, dist)
  buildLogger("hamur").info("Publish directory: dist")
}

/** The `static` output with `_headers` and `_redirects` in `.output/public/`, which Pages publishes; no `_worker.js`. */
export async function finalizeCloudflarePagesStatic(hamur: HamurContext): Promise<void> {
  await finalizeStatic(hamur)
  await movePublicBelowBase(hamur)
  buildLogger("hamur").info("Pages output directory: .output/public")
}

/** The `static` output and `.output/wrangler.json` for `wrangler deploy`: the app's wrangler config without `main`, over a Workers assets block with `html_handling` from `app.trailingSlash`. */
export async function finalizeCloudflareStatic(hamur: HamurContext): Promise<void> {
  await finalizeStatic(hamur)
  await movePublicBelowBase(hamur)
  const own = { ...selectEnvironment(appWranglerConfig(hamur.options.rootDir), hamur.options.cloudflare.env) }
  delete own.main
  const { assets, warnings } = cloudflareStaticAssets(hamur, own)
  await keepHomeSlash(hamur, assets.html_handling)
  for (const warning of warnings) buildLogger("hamur").warn(diagnostic("HAMUR_W2060", warning))
  const config = {
    name: await projectName(hamur),
    ...relocateWranglerPaths(hamur, own),
    compatibility_date: compatibilityDate(own),
    assets,
  }
  await Bun.write(join(hamur.options.outputDir, "wrangler.json"), `${JSON.stringify(config, null, 2)}\n`)
  buildLogger("hamur").info(`Deploy with: ${WRANGLER_DEPLOY}`)
}
