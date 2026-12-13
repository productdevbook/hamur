import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { AsyncLocalStorage } from "node:async_hooks"
import { resolve } from "node:path"

export type LoaderTarget = "server" | "client"

/** What one `renderPage` or `renderComponent` call gives the app it renders. */
export interface RenderOverrides {
  /** The matched page whose `load` answers `value` instead of running. */
  data?: { route: string; value: unknown }
  state?: Record<string, unknown>
  runtimeConfig?: Record<string, unknown>
  /** The page of `renderComponent`'s one-record route table. */
  component?: { load(): Promise<unknown>; props?: Record<string, unknown> }
}

const KEY = Symbol.for("hamur.test.renders")
const shared = globalThis as typeof globalThis & { [KEY]?: AsyncLocalStorage<RenderOverrides> }

// The test file and the modules the test preload loads may reach this file by two paths; one store serves both.
export const renders: AsyncLocalStorage<RenderOverrides> = (shared[KEY] ??= new AsyncLocalStorage<RenderOverrides>())

/** The app the test preload loads, `HAMUR_TEST_ROOT` or the working directory. */
export function testRoot(): string {
  return resolve(process.env.HAMUR_TEST_ROOT || process.cwd())
}

/** `HAMUR_TEST_TARGET`, `server` when unset. */
export function testTarget(): LoaderTarget {
  const target = process.env.HAMUR_TEST_TARGET
  if (target === undefined || target === "" || target === "server") return "server"
  if (target === "client") return "client"
  throw new DiagnosticError(
    "HAMUR_E1337",
    diagnostic("HAMUR_E1337", {
      option: "HAMUR_TEST_TARGET",
      problem: `must be "server" or "client" (got ${JSON.stringify(target)})`,
    }),
  )
}
