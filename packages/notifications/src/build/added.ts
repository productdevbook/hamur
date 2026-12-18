import { isAbsolute } from "node:path"
import { addWatchFile, DiagnosticError, hasModule, useHamur, type HamurContext } from "hamur/kit"
import { HAMUR_E6825 } from "../diagnostics/HAMUR_E6825.ts"
import { HAMUR_E6826 } from "../diagnostics/HAMUR_E6826.ts"
import { HAMUR_E6827 } from "../diagnostics/HAMUR_E6827.ts"
import { HAMUR_E6828 } from "../diagnostics/HAMUR_E6828.ts"
import { SEGMENT, shownFile, type NotificationFile } from "./scan.ts"

const added = new WeakMap<HamurContext, Map<string, string>>()

const shown = (value: unknown): string => (typeof value === "string" ? JSON.stringify(value) : String(value))

/**
 * Adds the notification `name` of a module, whose file `path` default-exports `defineNotification({ … })`; a file of
 * `server/notifications/` of the app or a layer with that name is used in its place. Call it in the module's setup.
 */
export function addNotification(name: string, path: string): void {
  if (typeof path !== "string" || !isAbsolute(path) || !/\.(?:ts|m?js)$/.test(path))
    throw new DiagnosticError(HAMUR_E6825, { path: shown(path) })
  if (typeof name !== "string" || !name.split(":").every((segment) => SEGMENT.test(segment)))
    throw new DiagnosticError(HAMUR_E6826, { name: shown(name) })
  const hamur = useHamur()
  if (!hasModule("@hamur/notifications")) throw new DiagnosticError(HAMUR_E6827, { name: shown(name) })
  const files = added.get(hamur) ?? new Map<string, string>()
  const first = files.get(name)
  if (first === path) return
  const { rootDir } = hamur.options
  if (first !== undefined)
    throw new DiagnosticError(HAMUR_E6828, {
      name: shown(name),
      first: shownFile(rootDir, first),
      second: shownFile(rootDir, path),
    })
  files.set(name, path)
  added.set(hamur, files)
  addWatchFile(path)
}

/** The notifications modules added. */
export const addedNotifications = (hamur: HamurContext): NotificationFile[] =>
  Array.from(added.get(hamur) ?? [], ([name, file]) => ({ name, file }))
