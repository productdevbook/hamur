import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E4711 } from "hamur/diagnostics/adapter-qwik/HAMUR_E4711"

/**
 * A render that sends no `<script>` (`meta.scripts: false`, a component rendered alone): Qwik's `Catch` and `Pending` show their
 * result through inline scripts, so the adapter's boundaries render in place instead. A boundary's fallback records its error
 * under its key while it renders; the adapter then renders again with each recorded boundary showing its fallback in place.
 */
interface ScriptFreeRender {
  /** Boundaries a pass before this one recorded: they render their fallback with this error, in place of their children. */
  caught: Map<string, unknown>
  /** Boundaries this pass recorded. */
  recorded: Map<string, unknown>
}

/** The parts of the refusal that differ between a page and a component rendered alone. */
export interface Refusal {
  where: string
  output: string
}

const renders = new WeakMap<object, ScriptFreeRender>()

const SCRIPT = /<script\b[^>]*>[\s\S]*?<\/script>/gi
const ERROR_SWAP = /<script\b[^>]*>\s*qErr\(\d+\)\s*<\/script>/
const PENDING_SWAP = /<template\b[^>]*\sq:r="/

/** Whether `ctx` (the render's `useServerData("hamur")`) renders with no script, so boundaries and `Await` render in place. */
export const isScriptFree = (ctx: object): boolean => renders.has(ctx)

/** The error a boundary at `key` caught in an earlier pass of a script-free render; it renders its fallback with it, with no `Catch`. */
export function caughtBefore(ctx: object, key: string): { error: unknown } | undefined {
  const caught = renders.get(ctx)?.caught
  return caught?.has(key) ? { error: caught.get(key) } : undefined
}

/** Called by a boundary's fallback when it renders in a script-free render. */
export function recordCaught(ctx: object, key: string, error: unknown): void {
  const render = renders.get(ctx)
  if (render && !render.recorded.has(key)) render.recorded.set(key, error)
}

/**
 * Renders with `once` until a pass records no boundary it had not seen, then removes every `<script>` Qwik wrote. A swap form
 * left in the HTML (Qwik's own `Catch` that caught, Qwik's own `Pending`) cannot work without its script: `refusal` is thrown.
 */
export async function renderScriptFree(ctx: object, once: () => Promise<string>, refusal: Refusal): Promise<string> {
  const render: ScriptFreeRender = { caught: new Map(), recorded: new Map() }
  renders.set(ctx, render)
  try {
    for (;;) {
      render.recorded = new Map()
      const html = await once()
      const fresh = [...render.recorded].filter(([key]) => !render.caught.has(key))
      if (fresh.length) {
        for (const [key, error] of fresh) render.caught.set(key, error)
        continue
      }
      if (ERROR_SWAP.test(html) || PENDING_SWAP.test(html)) throw new DiagnosticError(HAMUR_E4711, refusal)
      return html.replace(SCRIPT, "")
    }
  } finally {
    renders.delete(ctx)
  }
}

export const pageRefusal = (path: string): Refusal => ({
  where: `on the script-free page ${path}`,
  output: "the page",
})

export const COMPONENT_REFUSAL: Refusal = { where: "in a component rendered alone", output: "such output" }
