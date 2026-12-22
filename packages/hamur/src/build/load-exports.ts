import { applyEdits, closing, dropUnusedImports, identifiers, mask, type Edit } from "./source-scan.ts"

const BUILD_ONLY = ["entries", "dynamicParams"]
const QUICK = /\b(?:entries|dynamicParams)\b/
const FUNCTION = /^export\s+(?:async\s+)?function\s*\*?\s*(entries|dynamicParams)\b/gm
const VARIABLE = /^export\s+(?:const|let|var)\s+(entries|dynamicParams)\b/gm
const LIST = /^export\s*\{([^}]*)\}(?:\s*from\s*(["'])\s*\2)?\s*;?/gm
const TYPE_OPENER = new Set([":", "<", ",", "|", "&", "[", "(", "="])
const CONTINUES = new Set([
  "=",
  ",",
  "(",
  "[",
  "{",
  "+",
  "-",
  "*",
  "/",
  "?",
  ":",
  ".",
  "&",
  "|",
  "<",
  ">",
  "%",
  "^",
  "!",
  "~",
])

const lastCode = (masked: string, before: number) => {
  let i = before - 1
  while (i >= 0 && /\s/.test(masked[i]!)) i--
  return masked[i] ?? ""
}

const opensType = (masked: string, at: number) =>
  TYPE_OPENER.has(lastCode(masked, at)) || masked.slice(0, at).trimEnd().endsWith("=>")

function functionEnd(masked: string, from: number): number {
  const open = masked.indexOf("(", from)
  if (open === -1) return -1
  const params = closing(masked, open)
  if (params === -1) return -1
  for (let i = params + 1; i < masked.length; i++) {
    if (masked[i] !== "{") continue
    if (opensType(masked, i)) {
      const end = closing(masked, i)
      if (end === -1) return -1
      i = end
      continue
    }
    const end = closing(masked, i)
    return end === -1 ? -1 : end + 1
  }
  return -1
}

function statementEnd(masked: string, from: number): number {
  let depth = 0
  for (let i = from; i < masked.length; i++) {
    const c = masked[i]!
    if (c === "(" || c === "[" || c === "{") depth++
    else if (c === ")" || c === "]" || c === "}") depth--
    else if (depth === 0 && c === ";") return i + 1
    else if (depth === 0 && c === "\n") {
      const rest = masked.slice(i + 1)
      const next = rest.trimStart()
      if (CONTINUES.has(lastCode(masked, i)) || /^[.?:+\-*/&|)\]},=<>]/.test(next) || /^(?:as|satisfies)\b/.test(next))
        continue
      return i
    }
  }
  return masked.length
}

const PAGE_LIST = /^export\s+(?=const\s+entries\b)/m
const NAMED = /(?<![\w$.#])entries(?![\w$])/g

/** Whether masked code names `entries` other than as the key of an object. */
const namesEntries = (masked: string) =>
  [...masked.matchAll(NAMED)].some(({ index }) => {
    const key = /[{,]/.test(lastCode(masked, index)) && /^\s*:/.test(masked.slice(index + "entries".length))
    return !key
  })

/**
 * The client build drops the `entries` of a page, with the imports only it used, because the build reads it from the file. Other code of
 * the page that names it keeps the declaration and loses the export. Returns `undefined` when the page exports none.
 */
export function removePageEntries(source: string, jsx: boolean): string | undefined {
  if (!source.includes("entries")) return undefined
  const masked = mask(source, { jsx })
  const found = PAGE_LIST.exec(masked)
  if (!found) return undefined
  const start = found.index
  const end = statementEnd(masked, start + found[0].length)
  if (namesEntries(masked.slice(0, start)) || namesEntries(masked.slice(end)))
    return applyEdits(source, [{ start, end: start + found[0].length, text: "" }])
  return dropUnusedImports(applyEdits(source, [{ start, end, text: "" }]), identifiers(source.slice(start, end)), jsx)
}

/**
 * The client build drops `entries` and `dynamicParams` from a load file, with the imports only they used,
 * because they run at build. Returns `undefined` when the file exports neither.
 */
export function removeBuildExports(source: string, jsx: boolean): string | undefined {
  if (!QUICK.test(source)) return undefined
  const masked = mask(source, { jsx })
  const edits: Edit[] = []
  for (const match of masked.matchAll(FUNCTION)) {
    const end = functionEnd(masked, match.index + match[0].length)
    if (end !== -1) edits.push({ start: match.index, end, text: "" })
  }
  for (const match of masked.matchAll(VARIABLE))
    edits.push({ start: match.index, end: statementEnd(masked, match.index + match[0].length), text: "" })
  for (const match of masked.matchAll(LIST)) {
    const open = match.index + match[0].indexOf("{")
    const close = open + 1 + match[1]!.length
    const parts = source
      .slice(open + 1, close)
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
    const kept = parts.filter(
      (part) =>
        !BUILD_ONLY.includes(
          part
            .split(/\s+as\s+/)
            .at(-1)!
            .trim(),
        ),
    )
    if (kept.length === parts.length) continue
    if (!kept.length) edits.push({ start: match.index, end: match.index + match[0].length, text: "" })
    else edits.push({ start: open, end: close + 1, text: `{ ${kept.join(", ")} }` })
  }
  if (!edits.length) return undefined
  const removed = edits.map((edit) => source.slice(edit.start, edit.end)).join("\n")
  return dropUnusedImports(applyEdits(source, edits), identifiers(removed), jsx)
}
