import { addServer, addTemplate, createResolver, runtimeName, type HamurContext } from "hamur/kit"
import type { ResolvedIconOptions } from "../options.ts"
import type { IconEndpointOptions } from "../types.ts"

/** The door with `/_hamur/icons/**`, on every preset that has a server and a provider. */
export function setupEndpoint(options: ResolvedIconOptions, hamur: HamurContext): void {
  if (options.provider === "none" || runtimeName(hamur.options.preset) === "static") return
  const endpoint: IconEndpointOptions = {
    dev: hamur.options.dev,
    fallbackToApi: options.fallbackToApi,
    iconifyApiEndpoint: options.iconifyApiEndpoint,
    fetchTimeout: options.fetchTimeout,
  }
  addTemplate({ filename: "icon/endpoint", getContents: () => `export default ${JSON.stringify(endpoint)};\n` })
  addServer(createResolver(import.meta.url).resolve("../server/door.ts"))
}
