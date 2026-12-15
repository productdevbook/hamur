import { dirname, join } from "node:path"
import type { DiagnosticRow } from "../../../packages/hamur/src/shared/diagnostics/index.ts"

// The docs app is also built from a copy outside apps/web (versions.slow.test.ts), where only the package specifier resolves.
const hamurSrc = dirname(Bun.resolveSync("hamur", import.meta.dir))
const checker = (await import(
  join(hamurSrc, "../../../scripts/check-diagnostics.ts")
)) as typeof import("../../../scripts/check-diagnostics.ts")
export const { BLOCKS } = checker

export const DIAGNOSTICS: Readonly<Record<string, DiagnosticRow>> = Object.fromEntries(
  checker
    .readRows(join(hamurSrc, "../../.."))
    .rows.sort((a, b) => Number(a.code.slice("HAMUR_E".length)) - Number(b.code.slice("HAMUR_E".length)))
    .map((row) => [
      row.code,
      {
        title: row.title ?? "",
        ...(row.message === undefined ? {} : { message: row.message }),
        ...(row.usage ? { usage: true } : {}),
        cause: row.cause ?? "",
        fix: row.fix ?? "",
        ...(row.retired ? { retired: true } : {}),
      },
    ]),
)

type Block = (typeof BLOCKS)[number]

export const CORE_AREAS: Record<number, string> = {
  1: "Config, environment and command line",
  1001: "Scan, build and dev",
  2001: "Server",
  3001: "Client and shared app code",
}

/** A title as Markdown text: an angle-bracket name such as `<style>` is code, so it is not read as HTML. */
export const markdownTitle = (title: string): string => title.replace(/(?:<[^>]+>[\w.]*)+/g, (name) => `\`${name}\``)

export const digits = (number: number): string => String(number).padStart(4, "0")

export const blockOf = (code: string): Block => {
  const number = Number(code.slice("HAMUR_E".length))
  return BLOCKS.find((block) => number >= block.from && number <= block.to)!
}

/** The package a block belongs to, with the core's area: "`hamur`, server (2001 – 2999)". */
export function ownerOf(block: Block): string {
  const area =
    block.package === "hamur" ? `\`hamur\`, ${CORE_AREAS[block.from]!.toLowerCase()}` : `\`@hamur/${block.package}\``
  return `${area} (${digits(block.from)} – ${digits(block.to)})`
}

/** The page at `/errors/<code>`: the heading, for a `usage` row the line that says the command exits with 2, the line of its package, then `override` (the Markdown of `content/errors/<code>.md`) or, without one, the message, cause and fix of its row. */
export function errorPage(code: string, override?: string): string {
  const row = DIAGNOSTICS[code]!
  const kind = code.startsWith("HAMUR_W") ? "Warning" : "Error"
  const retired = row.retired ? " It is retired: nothing writes it any more." : ""
  const lines = [
    `# ${code}: ${markdownTitle(row.title)}`,
    "",
    ...(row.usage ? ["The command exits with code 2.", ""] : []),
    `${markdownTitle(row.title)}. ${kind} \`${code}\` belongs to ${ownerOf(blockOf(code))}.${retired}`,
    "",
  ]
  if (override !== undefined) return `${lines.join("\n")}\n${override.trimStart()}`
  const { message } = row
  if (message !== undefined) {
    const shown = message.replace(/\{\{|\}\}|\{(\w+)\}/g, (match, name: string | undefined) =>
      name ? `<${name}>` : match[0]!,
    )
    lines.push("## Message", "", "```text", `${code} ${shown}`, "```", "")
  }
  lines.push("## Cause", "", row.cause, "", "## Fix", "", row.fix, "")
  return lines.join("\n")
}
