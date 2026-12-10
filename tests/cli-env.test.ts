import { expect, test } from "bun:test"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { isUiFolder } from "../scripts/lib/source.ts"

const REPO = join(import.meta.dir, "..")
const CLI_PATH = /bin\/hamur\.ts|cli\/index\.ts/

function sources(dir: string, into: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) {
      if (name !== "node_modules" && !isUiFolder(path)) sources(path, into)
    } else if (name.endsWith(".ts")) into.push(path)
  }
  return into
}

function callEnd(text: string, open: number): number {
  let depth = 0
  let quote = ""
  for (let at = open; at < text.length; at++) {
    const char = text[at]!
    if (quote) {
      if (char === "\\") at++
      else if (char === quote) quote = ""
    } else if (char === '"' || char === "'" || char === "`") quote = char
    else if (char === "(") depth++
    else if (char === ")" && --depth === 0) return at
  }
  return text.length
}

test("a test that starts the CLI passes an env, so no format comes from the launch environment", () => {
  const files = [
    ...sources(join(REPO, "tests")),
    ...readdirSync(join(REPO, "packages")).flatMap((name) => {
      const src = join(REPO, "packages", name, "src")
      return statSync(src, { throwIfNoEntry: false })?.isDirectory()
        ? sources(src).filter((file) => file.endsWith(".test.ts"))
        : []
    }),
  ].filter((file) => file !== import.meta.path)
  const offenders: string[] = []
  for (const file of files) {
    const text = readFileSync(file, "utf8")
    if (!CLI_PATH.test(text)) continue
    const names = [...text.matchAll(/(?:const|let)\s+(\w+)\s*=\s*join\([^\n]*(?:bin\/hamur\.ts|cli\/index\.ts)/g)].map(
      (match) => match[1]!,
    )
    for (const spawn of text.matchAll(/Bun\.spawn(?:Sync)?\(/g)) {
      const call = text.slice(spawn.index, callEnd(text, spawn.index + spawn[0].length - 1))
      const startsCli = CLI_PATH.test(call) || names.some((name) => new RegExp(`\\b${name}\\b`).test(call))
      if (startsCli && !/\benv\b/.test(call)) {
        offenders.push(`${relative(REPO, file)}:${text.slice(0, spawn.index).split("\n").length}`)
      }
    }
  }
  expect(offenders).toEqual([])
})
