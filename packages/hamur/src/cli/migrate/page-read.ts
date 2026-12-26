import { closing, members } from "../../build/source-scan.ts"
import { buildPage } from "../../scan/pages.ts"
import { exportsOf, sourceFile } from "./engine.ts"
import { readName } from "./load-body.ts"
import { LeftError } from "./load-file.ts"
import { editPage, QUOTE } from "./load-page.ts"
import type { Declaration } from "./next.ts"
import { spelled } from "./reads.ts"
import type { FixResult } from "./types.ts"

export interface HandlerRead {
  /** The page's file, before the moves. */
  path: string
  /** Its place below `app/pages/`, with the extension. */
  page: string
  library: string
  handler: string
  /** The function that becomes the handler, in the masked file it stands in. */
  masked: string
  declaration: Declaration
  /** The server file, whose style a page without a script takes. */
  like: string
  /** The framework gives `[...rest]` as one string. */
  joinsRest?: true
}

interface Taken {
  key: string
  /** The name the code calls it by; absent for `ctx.key`. */
  local?: string
  /** `key: { … }`, the offset of its brace. */
  nested?: number
}

const NAME = "[A-Za-z_$][\\w$]*"
const PART = new RegExp(`^\\s*(${NAME})\\s*(?::\\s*(?:(${NAME})|(?=\\{)))?\\s*(?:=(?!=)|\\{|$)`)
const quoted = (name: string): string => name.replaceAll("$", "\\$")

/** The names of the pattern at `open`; `undefined` when a part of it is a rest or a computed key. */
function patternAt(masked: string, open: number): Taken[] | undefined {
  const parts = members(masked, open, closing(masked, open)).filter(({ start, end }) => masked.slice(start, end).trim())
  const found = parts.map(({ start, end }): Taken | undefined => {
    const text = masked.slice(start, end)
    const part = PART.exec(text)
    if (!part) return undefined
    if (part[0].endsWith("{")) return { key: part[1]!, nested: start + part[0].length - 1 }
    return { key: part[1]!, local: part[2] ?? part[1]! }
  })
  return found.includes(undefined) ? undefined : (found as Taken[])
}

/** What the code of `body` takes from the value `of` matches, as `ctx.params` or `const { params } = ctx`; `undefined` when it uses it in another form. */
function takenFrom(masked: string, { open, close }: Declaration["body"], of: string): Taken[] | undefined {
  const found: Taken[] = []
  for (const use of masked
    .slice(open, close)
    .matchAll(new RegExp(`(?<![\\w$])(?<!(?<!\\.\\.)\\.)${of}(?![\\w$])`, "g"))) {
    const at = open + use.index
    const before = masked.slice(open, at)
    const after = masked.slice(at + use[0].length, close)
    if (/^\s*:/.test(after) && /[{,]\s*$/.test(before)) continue
    const member = new RegExp(`^\\s*!?\\??\\.\\s*(${NAME})(?![\\w$])(?!\\s*\\()`).exec(after)
    if (member) {
      found.push({ key: member[1]! })
      continue
    }
    const pattern = /(?<![\w$.])(?:const|let|var)\s*(\{[^=;]*\})\s*=\s*$/.exec(before)
    if (!pattern || !/^!?[ \t]*(?:;|\r?\n(?!\s*[?|&.[(])|$)/.test(after)) return undefined
    const names = patternAt(masked, open + pattern.index + pattern[0].indexOf("{"))
    if (!names) return undefined
    found.push(...names)
  }
  return found
}

const WHOLE_QUERY =
  "it uses `query` other than by a key, and a read names each key with `searchParam(key)`; write the handler and the `reads` of the page by hand"

/** What the read passes for the `params` and `query` the function takes from its argument. */
function inputOf({ masked, declaration, joinsRest }: HandlerRead, params: string[]): string | undefined {
  const { open, close } = declaration.params
  const argument = masked.slice(open + 1, close).trim()
  if (!argument) return undefined
  const destructured = argument.startsWith("{")
  const name = new RegExp(`^${NAME}`).exec(argument)?.[0]
  const taken = destructured
    ? patternAt(masked, masked.indexOf("{", open))
    : name && takenFrom(masked, declaration.body, quoted(name))
  if (!taken || taken.some(({ key }) => key !== "params" && key !== "query"))
    throw new LeftError(
      "it uses its argument other than by the names `params` and `query`; write the handler and the `reads` of the page by hand",
    )
  const ofQuery = taken.filter(({ key }) => key === "query")
  const keys = ofQuery.flatMap(({ local, nested }) => {
    const own =
      nested !== undefined
        ? patternAt(masked, nested)
        : takenFrom(
            masked,
            declaration.body,
            local === undefined ? `${quoted(name!)}\\s*!?\\??\\.\\s*query` : quoted(local),
          )
    if (!own) throw new LeftError(WHOLE_QUERY)
    return own.map(({ key }) => key)
  })
  const bare = (param: string): string => param.replace(/^\.\.\.|\?$/g, "")
  const text = (key: string, helper: string, value: string): string => `${key}: ${helper}(${QUOTE}${value}${QUOTE})`
  const object = (parts: string[]): string => (parts.length ? `{ ${parts.join(", ")} }` : "{}")
  const parts: string[] = []
  const wholeParams = taken.some(({ key }) => key === "params") || (destructured && !keys.length)
  const rest = params.find(
    (param) =>
      param.startsWith("...") && (joinsRest || param.endsWith("?")) && (wholeParams || keys.includes(bare(param))),
  )
  if (rest)
    throw new LeftError(
      `\`${rest.endsWith("?") ? `[[${rest.slice(0, -1)}]]` : `[${rest}]`}\` ${joinsRest ? "is one string there and a list in Hamur" : "with no match is an empty list in Hamur, not `undefined`"}; write the handler and the \`reads\` of the page by hand`,
    )
  if (wholeParams) {
    parts.push(`params: ${object(params.map((param) => text(bare(param), "param", param)))}`)
  }
  if (keys.length)
    parts.push(
      `query: ${object(
        [...new Set(keys)].map((key) => {
          const param = params.find((each) => bare(each) === key)
          return param === undefined ? text(key, "searchParam", key) : text(key, "param", param)
        }),
      )}`,
    )
  return parts.length ? object(parts) : undefined
}

/** The page of a handler a migrator writes, with the handler in its `reads`, or the reason it cannot be written. */
export function pageRead(read: HandlerRead): NonNullable<FixResult["page"]> | string {
  const { path, page, library, handler, like } = read
  let params: string[]
  try {
    params = spelled(buildPage(page, page.slice(page.lastIndexOf(".")), "app/pages").path)
  } catch (error) {
    return `its path is none of a page in Hamur: ${error instanceof Error ? error.message : String(error)}`
  }
  let input: string | undefined
  try {
    input = inputOf(read, params)
  } catch (error) {
    if (error instanceof LeftError) return error.message
    throw error
  }
  const name = readName(handler)
  return {
    path,
    write: (source) => {
      if (exportsOf(sourceFile(path, source).masked).some((entry) => entry.name === "reads"))
        throw new LeftError(`the page has \`reads\` already; add \`${handler}\` to them by hand`)
      return editPage(
        path,
        source,
        {
          reads: [{ name, fn: handler, ...(input === undefined ? {} : { input }) }],
          shape: { kind: "one", key: name },
          meta: [],
          library,
        },
        like,
      )
    },
  }
}
