import { formatPosition, shownPath, type LogPosition } from "../config/errors.ts"
import { DiagnosticError, type DiagnosticCode } from "../shared/diagnostics/index.ts"

/** A coded error that names where in a file it was found: `<at>: <code> <text>`, then the source line and a caret under the column. */
export class PlacedError extends DiagnosticError {
  constructor(code: DiagnosticCode, text: string, options?: { at?: string; frame?: string }) {
    super(code, text, options?.at ? { at: options.at } : undefined)
    if (options?.frame) this.message += `\n${options.frame}`
  }
}

export function placeOf(
  rootDir: string,
  file: string | undefined,
  position: Pick<LogPosition, "line" | "column" | "lineText"> | undefined,
): { at?: string; frame?: string } {
  if (!file) return {}
  if (!position) return { at: shownPath(rootDir, file) }
  const [head, ...frame] = formatPosition(rootDir, "", { file, ...position }).split("\n")
  return { at: head!.slice(0, -2), frame: frame.join("\n") }
}
