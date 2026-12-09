import type { ResolvedConfig } from "../config/types.ts"
import { envDefines, reactDefines, type EnvState } from "./env.ts"
import type { BuildTarget } from "./vfs.ts"

/** The `define` of a bundle for `target`: the client build and the `hamur dev` client bundle take the same values. */
export function targetDefines(
  options: ResolvedConfig,
  env: EnvState | undefined,
  target: BuildTarget,
): Record<string, string> {
  const dev = options.dev
  return {
    "process.env.NODE_ENV": JSON.stringify(dev ? "development" : "production"),
    "import.meta.client": String(target === "client"),
    "import.meta.server": String(target === "server"),
    "import.meta.dev": String(dev),
    "import.meta.deprecations": String(dev),
    "import.meta.worker": "false",
    "import.meta.trustedTypes": String(
      target === "client" && !!options.server.csp && options.server.csp.trustedTypes !== false,
    ),
    "import.meta.appId": JSON.stringify(options.appId),
    ...envDefines(options, env, target),
    ...reactDefines(options),
    ...options.build.define,
  }
}
