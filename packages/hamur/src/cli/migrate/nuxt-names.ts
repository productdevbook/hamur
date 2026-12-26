import { closing, findCalls, members } from "../../build/source-scan.ts"
import { keyOf } from "./renames.ts"
import type { FixResult, SourceFile } from "./types.ts"

/** `statusCode` of a `redirect: { … }` in `routeRules` of the config becomes `status`. */
export function redirectStatus(file: SourceFile): FixResult {
  const result: FixResult = { edits: [], left: [] }
  const { masked } = file
  if (!file.path.startsWith("nuxt.config.")) return result
  for (const rules of masked.matchAll(/(?<![\w$.])routeRules\s*:\s*\{/g)) {
    const end = closing(masked, rules.index + rules[0].length - 1)
    for (const redirect of masked.slice(rules.index, end).matchAll(/(?<![\w$.])redirect\s*:\s*\{/g)) {
      const open = rules.index + redirect.index + redirect[0].length - 1
      const keys = members(masked, open, closing(masked, open)).flatMap((member) => keyOf(file, member) ?? [])
      const key = keys.find((item) => item.name === "statusCode")
      if (!key || keys.some((item) => item.name === "status")) continue
      const quote = key.quote ?? ""
      result.edits.push({
        start: key.start,
        end: key.end,
        text: key.shorthand ? "status: statusCode" : `${quote}status${quote}`,
      })
    }
  }
  return result
}

/** What Nuxt, its router and its modules put on the app under a `$` name, which no plugin of the app provides. */
const BUILT_IN = new Set(["$fetch", "$router", "$route", "$i18n", "$pinia", "$img", "$pwa"])
const provided = (name: string): boolean => name.startsWith("$") && name.length > 1 && !BUILT_IN.has(name)

/** What a plugin provides is on `useNuxtApp()` as `$name` and on `useApp()` as `name`: `const { $name } = …` becomes `const { name: $name } = …`. */
export function providedNames(file: SourceFile): FixResult {
  const result: FixResult = { edits: [], left: [] }
  const { masked } = file
  for (const range of file.code) {
    const text = masked.slice(range.start, range.end)
    for (const found of text.matchAll(/(?<![\w$.])(?:const|let|var)\s*\{/g)) {
      const open = range.start + found.index + found[0].length - 1
      const close = closing(masked, open)
      if (close === -1 || !/^\s*=\s*useNuxtApp\s*\(\s*\)(?!\s*\.)/.test(masked.slice(close + 1))) continue
      for (const member of members(masked, open, close)) {
        const key = keyOf(file, member)
        if (key && !key.quote && provided(key.name))
          result.edits.push({
            start: key.start,
            end: key.end,
            text: key.shorthand ? `${key.name.slice(1)}: ${key.name}` : key.name.slice(1),
          })
      }
    }
    const apps = [
      ...text.matchAll(/(?<![\w$.])(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*useNuxtApp\s*\(\s*\)(?!\s*\.)/g),
    ].map((found) => `(?<![\\w$.])${found[1]!.replace(/\$/g, "\\$")}`)
    for (const read of text.matchAll(
      new RegExp(`(?:${["(?<![\\w$.])useNuxtApp\\s*\\(\\s*\\)", ...apps].join("|")})\\s*\\??\\.\\s*(\\$[\\w$]+)`, "g"),
    )) {
      if (!provided(read[1]!)) continue
      const start = range.start + read.index + read[0].length - read[1]!.length
      result.edits.push({ start, end: start + 1, text: "" })
    }
  }
  return result
}

const MIDDLEWARE = /^(?:app\/)?middleware\//
const THIRD = "the third argument of the middleware, `{ state, app, event }`"
const takesApp = (name: string) => ({
  left: `a component's; a route middleware calls \`${name}(app)\` of \`hamur/app\`, with the \`app\` of ${THIRD}`,
})
const readRoute = { left: "a component's; a route middleware has the routes as its arguments `to` and `from`" }
const readFetch = { left: "a component's; a route middleware calls `$fetch` of `hamur/app`" }

/** What a composable of the adapter, which needs a component, is in a route middleware. */
const IN_MIDDLEWARE: NonNullable<FixResult["names"]> = {
  useCookie: {
    to: "useCookie",
    from: "hamur/app",
    note: "in a route middleware it takes the app and `get()` reads it: `useCookie(name, { app }).get()`",
  },
  useState: {
    left: `a component's; a route middleware calls \`state.use(key, init)\`, with the \`state\` of ${THIRD}`,
  },
  useRuntimeConfig: {
    left: `a component's; a route middleware reads \`app.config.public\`, with the \`app\` of ${THIRD}`,
  },
  useNuxtApp: { left: `a component's; a route middleware has \`app\` in ${THIRD}` },
  useRequestEvent: { left: `a component's; a route middleware has \`event\`, on the server only, in ${THIRD}` },
  useRequestHeaders: takesApp("useRequestHeaders"),
  useRequestURL: takesApp("useRequestURL"),
  useRequestFetch: takesApp("useRequestFetch"),
  useError: { left: "a component's; a route middleware runs before the page, so it has no error to read" },
  useRoute: readRoute,
  useRouter: readRoute,
  useFetch: readFetch,
  useLazyFetch: readFetch,
}

/** The parameters of the function that is the first argument of a call, between `open` and `close`. */
function parametersOf(
  masked: string,
  source: string,
  open: number,
  close: number,
): { start: number; end: number; texts: string[] } | undefined {
  const text = masked.slice(open + 1, close)
  const bare = /^\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*=>/.exec(text)
  if (bare && bare[1] !== "async") {
    const start = open + 1 + bare[0].lastIndexOf(bare[1]!)
    return { start, end: start + bare[1]!.length, texts: [bare[1]!] }
  }
  const parens = /^\s*(?:async\s*)?(?:function\b\s*(?:[A-Za-z_$][\w$]*)?\s*)?\(/.exec(text)
  if (!parens) return undefined
  const start = open + parens[0].length
  const end = closing(masked, start)
  if (end === -1 || end > close) return undefined
  return {
    start,
    end: end + 1,
    texts: members(masked, start, end).map((member) => source.slice(member.start, member.end).trim()),
  }
}

/** Where the block that holds the offset `at` closes. */
function blockEnd(masked: string, at: number): number {
  for (let index = at - 1, depth = 0; index >= 0; index--) {
    if (masked[index] === "}") depth++
    else if (masked[index] === "{" && depth-- === 0) return closing(masked, index)
  }
  return masked.length
}

/** A declaration or a parameter of the name `word` matches, which would stand for another value than the outer one. */
const declaredAgain = (word: string): RegExp =>
  new RegExp(
    `(?<![\\w$.])(?:const|let|var|function|class)\\s+(?:[{[][^=;]*?)?${word}|catch\\s*\\(\\s*${word}|${word}\\s*=>|\\([^()]*${word}[^()]*\\)\\s*(?::[^=;{]*)?=>|function\\b[^(]*\\([^()]*${word}`,
  )

const ASSIGNED = /^\s*(?:[-+*/%&|^]|\*\*|&&|\|\||\?\?|<<|>>>?)?=(?!=)/

/** `useCookie(name).value` of a route middleware becomes `useCookie(name, { app }).get()`, with `app` from the middleware's third argument. */
export function middlewareCookies(file: SourceFile): FixResult {
  const { source, masked } = file
  const result: FixResult = { edits: [], left: [] }
  if (!MIDDLEWARE.test(file.path)) return result
  result.names = IN_MIDDLEWARE
  const leave = (at: number) =>
    result.left.push({
      at,
      reason: "write `useCookie(name, { app })` of `hamur/app`, with `get()` and `set(value)`, by hand",
    })
  const cookies = findCalls(masked, ["useCookie"])
  const [middleware, ...more] = findCalls(masked, ["defineNuxtRouteMiddleware"])
  const parameters =
    middleware && !more.length ? parametersOf(masked, source, middleware.open, middleware.close) : undefined
  if (!middleware || !parameters || parameters.texts.length > 2) {
    for (const call of cookies) leave(call.start)
    return result
  }
  const taken = /(?<![\w$.])app(?![\w$])/.test(masked.slice(middleware.open, middleware.close))
  const app = taken ? "app: appContext" : "app"
  let written = false
  for (const call of cookies) {
    const [name, options, ...rest] = members(masked, call.open, call.close)
    const brace = options ? options.start + masked.slice(options.start, options.end).search(/\S/) : -1
    if (
      !name ||
      rest.length ||
      (options && masked[brace] !== "{") ||
      call.start < middleware.open ||
      call.close > middleware.close
    ) {
      leave(call.start)
      continue
    }
    const edits: FixResult["edits"] = []
    if (!options) edits.push({ start: call.close, end: call.close, text: `, { ${app} }` })
    else {
      const empty = !members(masked, brace, closing(masked, brace)).length
      edits.push({
        start: brace + 1,
        end: empty ? closing(masked, brace) : brace + 1,
        text: empty ? ` ${app} ` : ` ${app},`,
      })
    }
    const after = masked.slice(call.close + 1)
    const read = /^\s*\.\s*value(?![\w$])/.exec(after)
    const local = /(?<![\w$.])(?:const|let)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]*)?=\s*$/.exec(
      masked.slice(0, call.start),
    )?.[1]
    if (read && !ASSIGNED.test(after.slice(read[0].length)))
      edits.push({ start: call.close + 1, end: call.close + 1 + read[0].length, text: ".get()" })
    else if (local && !/^\s*[.[(]/.test(after)) {
      const word = `(?<![\\w$.])${local.replace(/\$/g, "\\$")}(?![\\w$])`
      const scope = masked.slice(0, blockEnd(masked, call.start))
      const uses = [...scope.matchAll(new RegExp(word, "g"))].filter((use) => use.index > call.close)
      if (declaredAgain(word).test(scope.slice(call.close))) {
        leave(call.start)
        continue
      }
      let whole = true
      for (const use of uses) {
        const at = use.index + local.length
        const value = /^\s*\.\s*value(?![\w$])/.exec(masked.slice(at))
        const rest = value ? masked.slice(at + value[0].length) : ""
        if (!value) whole = false
        else if (!ASSIGNED.test(rest)) edits.push({ start: at, end: at + value[0].length, text: ".get()" })
        else {
          const assigned = /^\s*=\s*([^\n;]*[^\s;])[ \t]*(?=[;\n]|$)/.exec(rest)
          const text = assigned?.[1] ?? ""
          if (!assigned || closing(`(${text})`, 0) !== text.length + 1) whole = false
          else {
            const from = at + value[0].length + assigned[0].indexOf(text)
            edits.push(
              { start: at, end: from, text: ".set(" },
              { start: from + text.length, end: from + text.length, text: ")" },
            )
          }
        }
      }
      if (!whole) {
        leave(call.start)
        continue
      }
    } else {
      leave(call.start)
      continue
    }
    result.edits.push(...edits)
    written = true
  }
  if (written) {
    const [to = "_to", from = "_from"] = parameters.texts
    result.edits.push({ start: parameters.start, end: parameters.end, text: `(${to}, ${from}, { ${app} })` })
  }
  return result
}
