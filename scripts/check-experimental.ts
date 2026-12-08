import { readFileSync } from "node:fs"
import { join } from "node:path"
import { exitOnRootProblems, rootProblems } from "./lib/roots.ts"
import { EXPERIMENTAL_KEYS, EXPERIMENTAL_MOVED, EXPERIMENTAL_REMOVED } from "../packages/hamur/src/config/validate.ts"
import { DIAGNOSTICS } from "../packages/hamur/src/shared/diagnostics.ts"

export const PAGE = "apps/web/content/02.93-experimental.md"

export interface Tables {
  keys: readonly string[]
  moved: Record<string, string>
  removed: Record<string, string>
  messages: { moved: string; removed: string }
}

const AT_1_0 = /^(?:stays|graduates)\b/

function section(page: string, heading: string): string[] {
  const lines = page.split("\n")
  const start = lines.findIndex((line) => line.trim() === `## ${heading}`)
  if (start === -1) return []
  const end = lines.findIndex((line, index) => index > start && line.startsWith("## "))
  return lines.slice(start + 1, end === -1 ? undefined : end)
}

function rows(lines: string[]): string[][] {
  return lines
    .filter((line) => line.startsWith("|"))
    .map((line) =>
      line
        .replace(/\\\|/g, "\u0000")
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.replaceAll("\u0000", "|").trim()),
    )
    .filter((cells) => cells[0]!.startsWith("`experimental."))
}

const bare = (cell: string): string => cell.replaceAll("`", "")

export function checkExperimental(page: string, tables: Tables): string[] {
  const problems: string[] = []
  const listed = rows(section(page, "Every key"))
  const shown = listed.map((cells) => bare(cells[0]!).slice("experimental.".length))
  for (const key of tables.keys) {
    const index = shown.indexOf(key)
    if (index === -1) problems.push(`experimental.${key} is a key of the config and has no row under "Every key"`)
    else if (!AT_1_0.test(listed[index]![2] ?? ""))
      problems.push(`experimental.${key} says nothing about 1.0: its last cell starts with "stays" or "graduates"`)
  }
  for (const key of shown)
    if (!tables.keys.includes(key))
      problems.push(`"Every key" lists experimental.${key}, which the config does not have`)

  const movedRows = rows(section(page, "Keys that moved"))
  for (const [key, to] of Object.entries(tables.moved)) {
    const row = movedRows.find((cells) => bare(cells[0]!) === `experimental.${key}`)
    if (!row) problems.push(`experimental.${key} moved to ${to} and has no row under "Keys that moved"`)
    else if (bare(row[1] ?? "") !== to)
      problems.push(`"Keys that moved" says experimental.${key} is now ${bare(row[1] ?? "")}; the config says ${to}`)
  }
  for (const cells of movedRows) {
    const key = bare(cells[0]!).slice("experimental.".length)
    if (!(key in tables.moved))
      problems.push(`"Keys that moved" lists experimental.${key}, which the config does not move`)
  }

  const removedRows = rows(section(page, "Keys that were removed"))
  for (const [key, replacement] of Object.entries(tables.removed)) {
    const row = removedRows.find((cells) => bare(cells[0]!) === `experimental.${key}`)
    if (!row) problems.push(`experimental.${key} was removed and has no row under "Keys that were removed"`)
    else if (!bare(row[1] ?? "").includes(replacement))
      problems.push(`"Keys that were removed" does not say "${replacement}" for experimental.${key}`)
  }
  for (const cells of removedRows) {
    const key = bare(cells[0]!).slice("experimental.".length)
    if (!(key in tables.removed))
      problems.push(`"Keys that were removed" lists experimental.${key}, which the config does not remove`)
  }

  for (const [code, message] of [
    ["HAMUR_W0252", tables.messages.moved],
    ["HAMUR_W0253", tables.messages.removed],
  ] as const) {
    if (!page.includes(code)) problems.push(`the page does not name ${code}`)
    if (!page.includes(message)) problems.push(`the page does not give the line of ${code}: ${message}`)
  }
  return problems
}

const ROOT_FILES = [PAGE]

if (import.meta.main) {
  exitOnRootProblems(rootProblems("check-experimental.ts", process.cwd(), ROOT_FILES))
  const moved = DIAGNOSTICS.HAMUR_W0252.messages[0]
  const removed = DIAGNOSTICS.HAMUR_W0253.messages[0]
  const problems = checkExperimental(readFileSync(join(process.cwd(), PAGE), "utf8"), {
    keys: EXPERIMENTAL_KEYS,
    moved: EXPERIMENTAL_MOVED,
    removed: EXPERIMENTAL_REMOVED,
    messages: { moved, removed },
  })
  for (const problem of problems) console.error(`${PAGE}: ${problem}`)
  if (problems.length > 0) process.exit(1)
}
