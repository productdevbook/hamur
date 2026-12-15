import { PLACEMENTS, type Placement } from "./panel/settings.ts"
import { parseShortcut } from "./toolbar/shortcut.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E5601 } from "./diagnostics/HAMUR_E5601.ts"
import { HAMUR_E5602 } from "./diagnostics/HAMUR_E5602.ts"
import { HAMUR_E5603 } from "./diagnostics/HAMUR_E5603.ts"

/** The `devtools` config key. */
export interface DevtoolsOptions {
  enabled?: boolean
  shortcut?: string | false
  placement?: Placement
}

export interface ResolvedDevtoolsOptions {
  enabled: boolean
  shortcut: string | false
  placement: Placement
}

const show = (value: unknown): string => JSON.stringify(value) ?? String(value)

/** The first wrong value throws. */
export function resolveOptions(input: DevtoolsOptions | undefined): ResolvedDevtoolsOptions {
  const { enabled = true, shortcut = "shift+alt+d", placement = "bottom-center" } = input ?? {}
  if (typeof enabled !== "boolean") throw new DiagnosticError(HAMUR_E5601, { show: show(enabled) })
  if (shortcut !== false && (typeof shortcut !== "string" || !parseShortcut(shortcut)))
    throw new DiagnosticError(HAMUR_E5602, { show: show(shortcut) })
  if (!PLACEMENTS.includes(placement))
    throw new DiagnosticError(HAMUR_E5603, {
      placements: PLACEMENTS.map((name) => `"${name}"`).join(", "),
      show: show(placement),
    })
  return { enabled, shortcut, placement }
}
