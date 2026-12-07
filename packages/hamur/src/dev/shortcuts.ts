import { createInterface } from "node:readline"
import type { Readable } from "node:stream"
import type { Detection } from "../cli/reader.ts"

const HELP: readonly (readonly [string, string])[] = [
  ["r", "restart the dev server"],
  ["u", "show the server URLs"],
  ["o", "open the app in the browser"],
  ["c", "clear the terminal"],
  ["q", "quit"],
  ["h", "show this help"],
]

export const CLEAR_TERMINAL = "\x1b[2J\x1b[3J\x1b[H"

/** `HAMUR_DEV_SHORTCUTS` wins; otherwise only a terminal reads them. */
export function shortcutsEnabled(
  env: Record<string, string | undefined>,
  detection: Pick<Detection, "reader">,
): boolean {
  if (env.HAMUR_DEV_SHORTCUTS === "1") return true
  if (env.HAMUR_DEV_SHORTCUTS === "0") return false
  return detection.reader === "terminal"
}

/** The `Local:` URL with the app base and the path of `--open` or `devServer.open`; without a path, the `Local:` URL itself. */
export function openTarget(local: string, base: string, path: string | false | undefined): string {
  return path === undefined || path === false ? local : local.replace(/\/$/, "") + base.replace(/\/$/, "") + path
}

export interface ShortcutActions {
  log(line: string): void
  restart(): void
  urls(): void
  open(): void
  clear(): void
  quit(): void
}

export function runShortcut(text: string, actions: ShortcutActions): void {
  const key = text.trim()
  if (key === "") return
  if (key === "r") {
    actions.log("restarting")
    actions.restart()
  } else if (key === "u") actions.urls()
  else if (key === "o") actions.open()
  else if (key === "c") actions.clear()
  else if (key === "q") actions.quit()
  else if (key === "h") for (const [name, what] of HELP) actions.log(`  ${name}  ${what}`)
  else actions.log(`Unknown shortcut "${key}"; press h + enter to show help`)
}

/** Reads `input` by lines; end of input stops the reader and does nothing else. */
export function readShortcuts(input: Readable, actions: ShortcutActions): void {
  const lines = createInterface({ input })
  lines.on("line", (line) => runShortcut(line, actions))
}
