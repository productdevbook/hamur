import {
  DiagnosticError,
  addServer,
  addTemplate,
  addTypeTemplate,
  createResolver,
  diagnostic,
  hasStorageMount,
  useLogger,
  type HamurContext,
} from "hamur/kit"
import type { ResolvedAuthOptions } from "../types.ts"
import { ensureDevKey } from "./dev-key.ts"

const SERVER = "@hamur/auth/server"

/** The message for a storage mount the build does not resolve on its preset. */
export function unmountedStorage(name: string, preset: string): string {
  const hint =
    name === "session" && preset === "cloudflare"
      ? 'add a kv_namespaces entry with binding "SESSION" to the wrangler config, or set storage.session'
      : `set storage.${name}`
  return `auth.session.storage ${JSON.stringify(name)} has no mount on the ${preset} preset; ${hint}`
}

/** The session endpoint door, its hooks, the app-key check, typegen and the build checks. */
export function setupSession(options: ResolvedAuthOptions, hamur: HamurContext): void {
  const { session } = options
  const protection = hamur.options.build.importProtection
  const client = (protection.client ??= {})
  ;(client.deny ??= []).push(SERVER)

  if (typeof session.password === "string") {
    useLogger("auth").warn(
      diagnostic(
        "HAMUR_W5104",
        'auth.session.password is a literal in the config file, which ends up in the repository; use env("NAME")',
      ),
    )
  }
  if (hamur.options.dev) ensureDevKey(hamur.options.rootDir)

  addTemplate({ filename: "auth/options", getContents: () => `export const session = ${JSON.stringify(session)};\n` })
  addTypeTemplate({ filename: "auth.d.ts", getContents: () => `import type {} from "@hamur/auth";\nexport {};\n` })
  addServer(createResolver(import.meta.url).resolve("../server/door.ts"))

  const { storage } = session
  if (storage !== undefined) {
    hamur.hooks.hook("build:before", () => {
      if (!hasStorageMount(storage))
        throw new DiagnosticError("HAMUR_E5102", unmountedStorage(storage, hamur.options.preset))
    })
  }
}
