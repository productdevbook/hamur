import { PLACEMENTS, type Placement } from "./panel/settings.ts"
import { parseShortcut } from "./toolbar/shortcut.ts"
import { DiagnosticError } from "hamur/kit"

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
  if (typeof enabled !== "boolean")
    throw new DiagnosticError("HAMUR_E5601", `devtools.enabled must be a boolean (got ${show(enabled)})`)
  if (shortcut !== false && (typeof shortcut !== "string" || !parseShortcut(shortcut)))
    throw new DiagnosticError(
      "HAMUR_E5602",
      `devtools.shortcut must be a key combination such as "shift+alt+d", or false (got ${show(shortcut)})`,
    )
  if (!PLACEMENTS.includes(placement))
    throw new DiagnosticError(
      "HAMUR_E5603",
      `devtools.placement must be one of ${PLACEMENTS.map((name) => `"${name}"`).join(", ")} (got ${show(placement)})`,
    )
  return { enabled, shortcut, placement }
}
