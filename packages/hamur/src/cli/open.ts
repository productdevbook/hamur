import { buildLogger } from "../log/index.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { CliError } from "./types.ts"

/** The path of `--open[=<path>]`: it starts with one `/`. */
export function openPathFlag(value: unknown): string | undefined {
  if (value === undefined) return undefined
  const open = value as string
  if (!open.startsWith("/") || open.startsWith("//"))
    throw new CliError("HAMUR_E0072", diagnostic("HAMUR_E0072", { open: JSON.stringify(open) }))
  return open
}

function openerArgv(url: string): string[] | undefined {
  const browser = process.env.BROWSER?.trim()
  if (browser === "none") return undefined
  if (browser) return [...browser.split(/\s+/), url]
  if (process.platform === "darwin") return ["open", url]
  if (process.platform === "win32") return ["cmd", "/c", "start", '""', url.replaceAll("&", "^&")]
  return ["xdg-open", url]
}

/** Opens `url` in the browser without a shell and without waiting; a missing command or a non-zero exit is one `debug` line. */
export function openUrl(url: string): void {
  const argv = openerArgv(url)
  if (!argv) return
  const failed = (reason: string) => buildLogger().debug(`Could not open ${url}: ${reason}`)
  try {
    const child = Bun.spawn(argv, { stdin: "ignore", stdout: "ignore", stderr: "ignore" })
    child.unref()
    void child.exited.then((code) => {
      if (code !== 0) failed("exit code " + code)
    })
  } catch (error) {
    failed(error instanceof Error ? error.message : String(error))
  }
}
