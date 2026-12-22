import type {} from "hamur"
import type { Adapter } from "hamur/adapter"
import { addDevServerHandler, useDevChannel, useHamur, type DevChange, type HamurContext } from "hamur/kit"
import { devProgramOf, releaseBuildSources, releaseDevProgram, setDevBaseURL } from "./compile.ts"

declare module "hamur" {
  interface HamurDevEvents {
    "angular:component-update": { id: string; timestamp: number }
  }
}

/** Per context, Angular's decoded component id to the last update module stored for it. */
const stores = new WeakMap<HamurContext, Map<string, string>>()

/** Angular's own updates need its page runtime, which an app of another library with Angular islands does not run; `hamur.adapter` is not set yet at `modules:done`. */
const takesUpdates = ({ options }: HamurContext): boolean => options.devServer.hmr && options.framework === "angular"

const NO_STORE = { "content-type": "text/javascript", "cache-control": "no-store" }

/**
 * `modules:done` serves `/@ng/component`; `dev:change` sends the update, or lists the components
 * that read the file as dependents with `hmr` off or Angular as an island library, and else those a template error is shown in; `close` drops the program and what the build parsed.
 */
export const angularHooks: NonNullable<Adapter["hooks"]> = {
  "modules:done": () => {
    const hamur = useHamur()
    const { dev, rootDir, buildDir, app } = hamur.options
    if (!dev || !takesUpdates(hamur)) return
    setDevBaseURL(rootDir, buildDir, app.baseURL)
    const updates = new Map<string, string>()
    stores.set(hamur, updates)
    addDevServerHandler({
      route: "/@ng/component",
      handler: (request) => {
        if (request.method !== "GET") return undefined
        const id = new URL(request.url).searchParams.get("c")
        if (id === null) return undefined
        return new Response(updates.get(id) ?? "", { headers: NO_STORE })
      },
    })
  },
  "dev:change": async (change: DevChange) => {
    const hamur = useHamur()
    const { dev, rootDir, buildDir } = hamur.options
    const program = dev ? devProgramOf(rootDir, buildDir) : undefined
    if (!program) return
    if (!takesUpdates(hamur)) {
      change.dependents.push(...program.dependentsOf(change.file))
      return
    }
    const { updates, reload } = await program.hotUpdate(change.file)
    change.dependents.push(...reload)
    const store = stores.get(hamur)
    if (!updates.length || !store) return
    const timestamp = Date.now()
    for (const { id, code } of updates) store.set(decodeURIComponent(id), code)
    const channel = useDevChannel()
    for (const { id } of updates) channel.send("angular:component-update", { id, timestamp })
  },
  close: () => {
    const { rootDir, buildDir } = useHamur().options
    releaseDevProgram(rootDir, buildDir)
    releaseBuildSources()
  },
}
