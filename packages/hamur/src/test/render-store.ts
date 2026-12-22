import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { AsyncLocalStorage } from "node:async_hooks"
import { resolve } from "node:path"

export type LoaderTarget = "server" | "client"

export interface GivenReads {
  /** By the name of the read. */
  values: Record<string, unknown>
  /** The names of the matched page's chain and of the pages in its slots; any layout is one too, since only the render settles it. */
  levels: Set<string>
  /** The names a read of the page, a slot or the layout its `meta` sets has. */
  known: Set<string>
  /** The names a read of the render had. */
  taken: Set<string>
}

/** What one `renderPage` or `renderComponent` call gives the app it renders. */
export interface RenderOverrides {
  /** The matched page whose `load` answers `value` instead of running. */
  data?: { route: string; value: unknown }
  /** The reads of the matched page, its layout and its slots that give a value instead of running. */
  reads?: GivenReads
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
