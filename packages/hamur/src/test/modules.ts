import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { existsSync, statSync } from "node:fs"
import { join, resolve } from "node:path"
import type { HamurConfig } from "../config/types.ts"
import { createTestApp, type TestApp } from "./app.ts"
import {
  beginTestApp,
  describeOf,
  hooksOf,
  resolveSetup,
  type PendingTestApp,
  type ResolvedSetup,
  type SetupOptions,
  type StartedTestApp,
} from "./setup.ts"

export type Library = "react" | "vue" | "preact" | "svelte" | "solid" | "html"

// The libraries a module ships tests for: the ones with a mount in @hamur/test-utils or a plain HTML app.
const LIBRARIES: Library[] = ["react", "vue", "preact", "svelte", "solid", "html"]
/** Room past `setupTimeout` for the teardown of a start that did not answer, as `setup` leaves. */
const HOOK_MARGIN_MS = 10_000

type ModuleOptions = Omit<SetupOptions, "rootDir"> & { framework?: string }

function resolveModule(rootDir: string, options: ModuleOptions) {
  const { framework, ...rest } = options
  const overrides: HamurConfig = {
    ...(framework === undefined ? {} : { framework: framework as HamurConfig["framework"] }),
    ...rest.overrides,
  }
  return resolveSetup({ ...rest, overrides, rootDir })
}

interface Running {
  current?: PendingTestApp
  started?: StartedTestApp
}

function appOf(state: Running, resolved: ResolvedSetup): TestApp {
  return createTestApp(
    resolved.rootDir,
    resolved.server,
    () => state.started?.served,
    async () => void (await state.current?.close()),
  )
}

async function start(state: Running, resolved: ResolvedSetup): Promise<void> {
  state.current = beginTestApp(resolved)
  state.started = await state.current.started
}

/** `setup`'s build and serve without hooks; the test calls `close()`. */
export async function buildModuleFixture(
  rootDir: string,
  options: Omit<SetupOptions, "rootDir" | "runner" | "setupTimeout"> & { framework?: string } = {},
): Promise<TestApp> {
  const resolved = resolveModule(rootDir, options)
  if (!existsSync(resolved.rootDir) || !statSync(resolved.rootDir).isDirectory())
    throw new DiagnosticError(
      "HAMUR_E1346",
      diagnostic("HAMUR_E1346", {
        subject: `buildModuleFixture rootDir ${resolved.rootDir}`,
        problem: "does not exist",
      }),
    )
  const state: Running = {}
  const app = appOf(state, resolved)
  await start(state, resolved)
  return app
}

/** One `describe("<library>")` for each library directory of `rootDir`, with its own build in `beforeAll` and close in `afterAll`. */
export function forEachAdapter(
  rootDir: string,
  body: (library: Library, app: () => TestApp) => void,
  options: Omit<SetupOptions, "rootDir" | "runner"> & { framework?: string } = {},
): void {
  const base = resolve(rootDir)
  const found = LIBRARIES.filter(
    (library) => existsSync(join(base, library)) && statSync(join(base, library)).isDirectory(),
  )
  if (found.length === 0)
    throw new DiagnosticError(
      "HAMUR_E1346",
      diagnostic("HAMUR_E1346", {
        subject: "forEachAdapter",
        problem: `found no library directory in ${base}; expected react, vue, preact, svelte, solid or html`,
      }),
    )
  const planned = found.map((library) => ({ library, resolved: resolveModule(join(base, library), options) }))
  const { beforeAll, afterAll } = hooksOf(planned[0]!.resolved.runner)
  const describe = describeOf(planned[0]!.resolved.runner)
  for (const { library, resolved } of planned) {
    describe(library, () => {
      const state: Running = {}
      const app = appOf(state, resolved)
      beforeAll(() => start(state, resolved), resolved.setupTimeout + HOOK_MARGIN_MS)
      afterAll(() => app.close(), resolved.setupTimeout + HOOK_MARGIN_MS)
      body(library, () => app)
    })
  }
}
