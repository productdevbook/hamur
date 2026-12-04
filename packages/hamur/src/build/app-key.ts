import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { createAppKey } from "../server/crypto/app-key.ts"

const KEY_LINE = /^([ \t]*(?:export[ \t]+)?HAMUR_KEY[ \t]*=)(.*)$/

const unquoted = (value: string): string =>
  value
    .trim()
    .replace(/^(["'])(.*)\1$/, "$2")
    .trim()

export interface WriteAppKeyResult {
  /** `written` when a key was added or an empty `HAMUR_KEY=` line filled; `present` when a line already holds a value. */
  status: "written" | "present"
  file: string
  /** The key written; unset when `status` is `present`. */
  key?: string
}

/**
 * Gives `<rootDir>/.env` a new app key, in place of an empty `HAMUR_KEY=` line, else appended (the file is created
 * when missing). A line that sets a value, with `export`, spaces or quotes, is left alone and nothing is changed.
 */
export function writeAppKey(rootDir: string): WriteAppKeyResult {
  const file = join(rootDir, ".env")
  const lines = (existsSync(file) ? readFileSync(file, "utf8") : "").split("\n")
  const found = lines.map((line) => KEY_LINE.exec(line))
  if (found.some((match) => match !== null && unquoted(match[2]!) !== "")) return { status: "present", file }
  const key = createAppKey()
  const empty = found.findIndex((match) => match !== null)
  if (empty >= 0) lines[empty] = `${found[empty]![1]}${key}`
  else {
    if (lines.at(-1) === "") lines.pop()
    lines.push(`HAMUR_KEY=${key}`, "")
  }
  writeFileSync(file, lines.join("\n"))
  return { status: "written", file, key }
}
