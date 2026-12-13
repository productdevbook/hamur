import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { testRoot } from "./render-store.ts"
import type { RouteStub } from "./route-stub.ts"

export interface MountDocument {
  /** The absolute path of the `mount-entry` file of a `@hamur/test-utils` entry. */
  entry: string
  /** A module path; a route stub takes its place, with module paths for every component. */
  component: string | RouteStub
  props: Record<string, unknown>
  route: string
}

export interface MountServer {
  readonly origin: string
  readonly rootDir: string
  readonly framework: string
  readonly rootId: string
  document(mount: MountDocument): Promise<string>
}

interface Registration {
  rootDir: string
  server: Promise<MountServer>
}

const KEY = Symbol.for("hamur.test.mount")
const registry = globalThis as typeof globalThis & { [KEY]?: Registration }

export async function mountServer(): Promise<MountServer> {
  if (typeof Bun === "undefined" || process.env.VITEST)
    throw new DiagnosticError(
      "HAMUR_E1330",
      diagnostic("HAMUR_E1330", { subject: "hamur/test: mountSuspended", advice: "" }),
    )
  const rootDir = testRoot()
  const registered = registry[KEY]
  if (registered) {
    if (registered.rootDir !== rootDir)
      throw new DiagnosticError(
        "HAMUR_E1345",
        diagnostic("HAMUR_E1345", { served: registered.rootDir, directory: rootDir }),
      )
    return registered.server
  }
  const server = import("./mount-server.ts").then(({ startMountServer }) => startMountServer(rootDir))
  registry[KEY] = { rootDir, server }
  server.catch(() => {
    if (registry[KEY]?.server === server) delete registry[KEY]
  })
  return server
}
