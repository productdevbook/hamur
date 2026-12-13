import { dirname, join } from "node:path"
import type { DiagnosticCode, DiagnosticRow } from "../../../packages/hamur/src/shared/diagnostics/index.ts"

// The docs app is also built from a copy outside apps/web (versions.test.ts), where only the package specifier resolves.
const hamurSrc = dirname(Bun.resolveSync("hamur", import.meta.dir))
export const { DIAGNOSTICS } = (await import(
  join(hamurSrc, "shared/diagnostics/index.ts")
)) as typeof import("../../../packages/hamur/src/shared/diagnostics/index.ts")
export const { BLOCKS } = (await import(
  join(hamurSrc, "../../../scripts/check-diagnostics.ts")
)) as typeof import("../../../scripts/check-diagnostics.ts")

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

/** The page at `/errors/<code>`: the heading, for a `usage` row the line that says the command exits with 2, the line of its package, then `override` (the Markdown of `content/errors/<code>.md`) or, without one, the messages its sites write, cause and fix of its row. */
export function errorPage(code: DiagnosticCode, override?: string): string {
  const row: DiagnosticRow = DIAGNOSTICS[code]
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
  const message = typeof row.message === "object" ? row.message.message : row.message
  const messages =
    message === undefined
      ? row.messages
      : [message.replace(/\{\{|\}\}|\{(\w+)\}/g, (match, name: string | undefined) => (name ? `<${name}>` : match[0]!))]
  if (messages?.length)
    lines.push("## Message", ...messages.flatMap((message) => ["", "```text", `${code} ${message}`, "```"]), "")
  lines.push("## Cause", "", row.cause, "", "## Fix", "", row.fix, "")
  return lines.join("\n")
}
