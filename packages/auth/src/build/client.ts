import { addAppPlugin, addTemplate, createResolver, type HamurContext } from "hamur/kit"
import type { ResolvedAuthOptions } from "../types.ts"

/** The render payload of the session and the client plugin that fetches it after hydration. */
export function setupClient(options: ResolvedAuthOptions, hamur: HamurContext): void {
  const { loadStrategy } = options
  const fetchAfterMount = loadStrategy !== "none" && hamur.options.framework !== "html"
  addTemplate({
    filename: "auth/client",
    getContents: () =>
      `export const loadStrategy = ${JSON.stringify(loadStrategy)};\nexport const fetchAfterMount = ${fetchAfterMount};\n`,
  })
  const r = createResolver(import.meta.url)
  addAppPlugin({ src: r.resolve("../runtime/payload.ts"), mode: "server" })
  addAppPlugin({ src: r.resolve("../runtime/plugin.ts"), mode: "client" })
}
