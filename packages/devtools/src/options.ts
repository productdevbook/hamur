import { PLACEMENTS, type Placement } from "./panel/settings.ts"
import { parseShortcut } from "./toolbar/shortcut.ts"
import { DiagnosticError, diagnostic } from "hamur/kit"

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
    throw new DiagnosticError("HAMUR_E5601", diagnostic("HAMUR_E5601", { show: show(enabled) }))
  if (shortcut !== false && (typeof shortcut !== "string" || !parseShortcut(shortcut)))
    throw new DiagnosticError("HAMUR_E5602", diagnostic("HAMUR_E5602", { show: show(shortcut) }))
  if (!PLACEMENTS.includes(placement))
    throw new DiagnosticError(
      "HAMUR_E5603",
      diagnostic("HAMUR_E5603", {
        placements: PLACEMENTS.map((name) => `"${name}"`).join(", "),
        show: show(placement),
      }),
    )
  return { enabled, shortcut, placement }
}
