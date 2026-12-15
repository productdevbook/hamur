import type { VirtualModuleSpec } from "../vfs.ts"
import type { HamurContext } from "../context.ts"
import { registrationMode } from "../service-worker.ts"

const q = JSON.stringify

/** The app's `package.json` name and version, and Hamur's version, for the resource of the OTLP exporter. */
function configApp(
  { manifest: _manifest, hydrate: _hydrate, htmlLimitedBots, spaLoader, ...app }: HamurContext["options"]["app"],
  target: string,
) {
  return target === "server"
    ? {
        ...app,
        spaLoader,
        htmlLimitedBots: htmlLimitedBots && { source: htmlLimitedBots.source, flags: htmlLimitedBots.flags },
      }
    : app
}

export default {
  id: "#hamur/config",
  source: (hamur) => {
    const { options } = hamur
    return (target) => {
      const runtimeConfig = target === "server" ? options.runtimeConfig : options.runtimeConfig.public
      const { tenants, ...clientSite } = options.site
      const site = target === "server" ? options.site : clientSite
      return [
        `export const runtimeConfig = ${q(runtimeConfig)};`,
        `export const app = ${q(configApp(options.app, target))};`,
        `export const ssr = ${q(options.ssr)};`,
        `export const site = ${q(site)};`,
        `export const serviceWorker = ${q(registrationMode(hamur))};`,
        `export default { runtimeConfig, app, ssr, site };`,
        "",
      ].join("\n")
    }
  },
} satisfies VirtualModuleSpec
