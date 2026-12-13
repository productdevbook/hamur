import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { redirectKey } from "../shared/redirects.ts"
import { keepsQuery } from "../shared/route-rules.ts"
import { redirectTarget } from "../shared/url.ts"
import { ConfigError, shownPath } from "./errors.ts"
import type { ResolvedConfig } from "./types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

/** One entry of the redirects file, `to` as `redirectTarget` cleans it. */
export interface RedirectEntry {
  from: string
  to: string
  status: number
}

const STATUSES = [301, 302, 307, 308]

type RedirectOptions = Pick<ResolvedConfig, "rootDir" | "redirects"> & {
  app: Pick<ResolvedConfig["app"], "caseSensitive">
}

const loaded = new WeakMap<object, RedirectEntry[]>()

/** The entries `loadRedirects` read for these options; none before it ran or without `redirects`. */
export function redirectEntries(options: RedirectOptions): RedirectEntry[] {
  return loaded.get(options) ?? []
}

/** The redirects file's absolute path, when the config names one. */
export function redirectsFile(options: Pick<ResolvedConfig, "rootDir" | "redirects">): string | undefined {
  return options.redirects === undefined ? undefined : resolve(options.rootDir, options.redirects)
}

/** Reads and checks the redirects file into the entries `redirectEntries` returns; each mistake is a `ConfigError` naming its line or entry. */
export async function loadRedirects(options: RedirectOptions): Promise<RedirectEntry[]> {
  const file = redirectsFile(options)
  if (file === undefined) return []
  const shown = shownPath(options.rootDir, file)
  let text: string
  try {
    text = await readFile(file, "utf8")
  } catch (error) {
    throw new ConfigError(
      "HAMUR_E0038",
      diagnostic("HAMUR_E0038", { shown, as: (error as NodeJS.ErrnoException).code ?? (error as Error).message }),
    )
  }
  const rows = file.endsWith(".csv") ? csvRows(text, shown) : jsonRows(text, shown)
  const entries: RedirectEntry[] = []
  const seen = new Map<string, string>()
  for (const { kind, place, number, from, to, status } of rows) {
    if (!from.startsWith("/"))
      throw new ConfigError("HAMUR_E0039", `from ${JSON.stringify(from)} must be an app path starting with "/"`, {
        at: place,
      })
    if (from.includes("?"))
      throw new ConfigError(
        "HAMUR_E0040",
        `from ${JSON.stringify(from)} has a query; a redirect matches the path only`,
        { at: place },
      )
    if (/[*:#]/.test(from))
      throw new ConfigError(
        "HAMUR_E0041",
        `from ${JSON.stringify(from)} is not an exact path; use routeRules for patterns`,
        { at: place },
      )
    if (keepsQuery(to))
      throw new ConfigError("HAMUR_E0042", `to ${JSON.stringify(to)} has a wildcard; use routeRules for patterns`, {
        at: place,
      })
    if (!STATUSES.includes(status))
      throw new ConfigError("HAMUR_E0043", `status ${status} is not a redirect status; use 301, 302, 307 or 308`, {
        at: place,
      })
    let target: string
    try {
      target = redirectTarget(to)
    } catch (error) {
      throw new ConfigError("HAMUR_E0044", (error as Error).message, { at: place })
    }
    if (/[\x00-\x1f\x7f]/.test(target))
      throw new ConfigError(
        "HAMUR_E0045",
        `to ${JSON.stringify(to)} holds a control character, which a Location header cannot carry`,
        { at: place },
      )
    try {
      target = target.replace(/[^\x00-\x7f]+/g, (text) => encodeURIComponent(text))
    } catch {
      throw new ConfigError(
        "HAMUR_E0046",
        `to ${JSON.stringify(to)} holds a lone surrogate, which a Location header cannot carry`,
        { at: place },
      )
    }
    const key = redirectKey(from, options.app.caseSensitive)
    const first = seen.get(key)
    if (first !== undefined)
      throw new ConfigError(
        "HAMUR_E0047",
        `${JSON.stringify(from)} is listed twice (${kind === "line" ? "lines" : "entries"} ${first} and ${number})`,
        { at: shown },
      )
    seen.set(key, number)
    entries.push({ from, to: target, status })
  }
  loaded.set(options, entries)
  return entries
}

interface Row {
  kind: "line" | "entry"
  place: string
  number: string
  from: string
  to: string
  status: number
}

function jsonRows(text: string, shown: string): Row[] {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (error) {
    throw new ConfigError("HAMUR_E0048", (error as Error).message, { at: shown })
  }
  if (!Array.isArray(value))
    throw new ConfigError("HAMUR_E0049", `${shown} must hold an array of { from, to, status? }`)
  return value.map((entry: unknown, index): Row => {
    const number = String(index + 1)
    const place = `${shown} entry ${number}`
    const record =
      typeof entry === "object" && entry !== null && !Array.isArray(entry)
        ? (entry as Record<string, unknown>)
        : undefined
    if (
      !record ||
      typeof record.from !== "string" ||
      typeof record.to !== "string" ||
      (record.status !== undefined && typeof record.status !== "number")
    ) {
      throw new ConfigError(
        "HAMUR_E0050",
        `${place} must be { from: string, to: string, status?: 301 | 302 | 307 | 308 }`,
      )
    }
    return {
      kind: "entry",
      place,
      number,
      from: record.from,
      to: record.to,
      status: record.status === undefined ? 307 : (record.status as number),
    }
  })
}

/** One CSV line's fields: a field may be double-quoted, `""` being a quote inside one; `undefined` for an unclosed quote. */
function csvFields(line: string): string[] | undefined {
  const fields: string[] = []
  let at = 0
  for (;;) {
    let field = ""
    if (line[at] === '"') {
      at++
      for (;;) {
        if (at >= line.length) return undefined
        if (line[at] === '"') {
          if (line[at + 1] === '"') {
            field += '"'
            at += 2
            continue
          }
          at++
          break
        }
        field += line[at++]
      }
      if (at < line.length && line[at] !== ",") return undefined
    } else {
      const comma = line.indexOf(",", at)
      field = line.slice(at, comma === -1 ? undefined : comma)
      at = comma === -1 ? line.length : comma
    }
    fields.push(field)
    if (at >= line.length) return fields
    at++
  }
}

function csvRows(text: string, shown: string): Row[] {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/)
  const header = csvFields(lines[0]?.trim() ?? "")?.map((field) => field.trim())
  const columns = header?.join(",")
  if (columns !== "from,to" && columns !== "from,to,status")
    throw new ConfigError("HAMUR_E0051", diagnostic("HAMUR_E0051", {}), { at: `${shown} line 1` })
  const rows: Row[] = []
  for (const [index, raw] of lines.entries()) {
    if (index === 0 || raw.trim() === "") continue
    const number = String(index + 1)
    const place = `${shown} line ${number}`
    const fields = csvFields(raw.trim())
    if (!fields || fields.length < 2 || fields.length > header!.length)
      throw new ConfigError("HAMUR_E0052", diagnostic("HAMUR_E0052", { place, header: header!.join(",") }))
    const [from, to, written = ""] = fields.map((field) => field.trim())
    const status = written === "" ? 307 : /^\d+$/.test(written) ? Number(written) : Number.NaN
    if (Number.isNaN(status))
      throw new ConfigError("HAMUR_E0043", `status ${written} is not a redirect status; use 301, 302, 307 or 308`, {
        at: place,
      })
    rows.push({ kind: "line", place, number, from: from!, to: to!, status })
  }
  return rows
}
