import { createHash } from "node:crypto"
import { readdir, readFile, realpath } from "node:fs/promises"
import { basename, join, relative, sep } from "node:path"
import { DiagnosticError, addBunPlugin, addTemplate, diagnostic, useLogger, type HamurContext } from "hamur/kit"
import { compileCatalog, type CompiledCatalog } from "../compiler/compile.ts"
import { CODE } from "../options.ts"
import { fallbackChain } from "../runtime/chain.ts"
import type { I18nSetup, ResolvedI18nOptions } from "../types.ts"
import { routeTableOf } from "./routes.ts"
import { keepMatcher, readClientInputs } from "./drop.ts"
import { islandPages, planIslands, planSplit, type SplitKeys, type SplitPlan } from "./split.ts"
import { HAMUR_E5809 } from "../diagnostics/HAMUR_E5809.ts"
import { HAMUR_E5810 } from "../diagnostics/HAMUR_E5810.ts"
import { HAMUR_E5811 } from "../diagnostics/HAMUR_E5811.ts"
import { HAMUR_E5812 } from "../diagnostics/HAMUR_E5812.ts"
import { HAMUR_E5813 } from "../diagnostics/HAMUR_E5813.ts"
import { HAMUR_E5835 } from "../diagnostics/HAMUR_E5835.ts"
import { HAMUR_W5831 } from "../diagnostics/HAMUR_W5831.ts"

export interface LocaleFiles {
  /** Locale code to its files, the highest priority first. */
  byCode: Map<string, string[]>
  /** Files in a `locales/` whose name is not a locale code. */
  ignored: string[]
}

/** The `locales/<code>.json` of each root (the app, then its layers), for the configured codes. */
export async function scanLocaleFiles(roots: string[], codes: string[]): Promise<LocaleFiles> {
  const byCode = new Map<string, string[]>()
  const ignored: string[] = []
  for (const root of roots) {
    const dir = join(root, "locales")
    const names = await readdir(dir).catch(() => [] as string[])
    for (const name of names.filter((entry) => entry.endsWith(".json")).sort()) {
      const code = name.slice(0, -".json".length)
      if (!CODE.test(code)) ignored.push(join(dir, name))
      else if (codes.includes(code)) byCode.set(code, [...(byCode.get(code) ?? []), join(dir, name)])
    }
  }
  return { byCode, ignored }
}

/** The first key defined twice in one JSON object, as a dotted path; `JSON.parse` keeps the last one silently. */
export function duplicateKey(text: string): string | undefined {
  const stack: Array<{ keys?: Set<string>; path: string; expectKey: boolean }> = []
  let pending = ""
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    const top = stack.at(-1)
    if (c === '"') {
      let end = i + 1
      while (text[end] !== '"') end += text[end] === "\\" ? 2 : 1
      const value = JSON.parse(text.slice(i, end + 1)) as string
      i = end
      if (top?.keys && top.expectKey) {
        const path = top.path ? `${top.path}.${value}` : value
        if (top.keys.has(value)) return path
        top.keys.add(value)
        top.expectKey = false
        pending = path
      }
    } else if (c === "{") {
      stack.push({ keys: new Set(), path: top?.keys ? pending : (top?.path ?? ""), expectKey: true })
    } else if (c === "[") {
      stack.push({ path: top?.keys ? pending : (top?.path ?? ""), expectKey: false })
    } else if (c === "}" || c === "]") {
      stack.pop()
    } else if (c === "," && top?.keys) {
      top.expectKey = true
    }
  }
  return undefined
}

/** `{ "home": { "title": "x" } }` as `{ "home.title": "x" }`; its JSON errors name `file` and the key. */
export function flattenMessages(value: unknown, file: string): Record<string, string> {
  const out: Record<string, string> = {}
  const walk = (node: Record<string, unknown>, prefix: string) => {
    for (const [name, child] of Object.entries(node)) {
      const key = prefix + name
      if (name === "")
        throw new DiagnosticError(
          HAMUR_E5809,
          { key: JSON.stringify(key) },
          {
            at: file,
          },
        )
      if (name.includes("."))
        throw new DiagnosticError(
          HAMUR_E5835,
          { key: JSON.stringify(key) },
          {
            at: file,
          },
        )
      if (typeof child === "string") out[key] = child
      else if (child !== null && typeof child === "object" && !Array.isArray(child))
        walk(child as Record<string, unknown>, `${key}.`)
      else throw new DiagnosticError(HAMUR_E5810, { key: JSON.stringify(key) }, { at: file })
    }
  }
  if (value === null || typeof value !== "object" || Array.isArray(value))
    throw new DiagnosticError(HAMUR_E5811, {}, { at: file })
  walk(value as Record<string, unknown>, "")
  return out
}

export interface MergedMessages {
  messages: Record<string, string>
  /** The file each key came from. */
  origin: Record<string, string>
}

/** A file from the root as a message or `origin` names it, with `/` on every platform. */
const fromRoot = (rootDir: string, path: string): string => relative(rootDir, path).split(sep).join("/")

/** The flattened messages of `files` (the highest priority first); a key in an earlier file wins. */
export async function mergeLocaleFiles(files: string[], rootDir: string): Promise<MergedMessages> {
  const messages: Record<string, string> = {}
  const origin: Record<string, string> = {}
  for (const path of files) {
    const file = fromRoot(rootDir, path)
    const text = await readFile(path, "utf8")
    let json: unknown
    try {
      json = JSON.parse(text)
    } catch (error) {
      throw new DiagnosticError(
        HAMUR_E5812,
        { as: (error as Error).message },
        {
          at: file,
        },
      )
    }
    const twice = duplicateKey(text)
    if (twice)
      throw new DiagnosticError(
        HAMUR_E5813,
        { twice: JSON.stringify(twice) },
        {
          at: file,
        },
      )
    for (const [key, message] of Object.entries(flattenMessages(json, file))) {
      if (Object.hasOwn(messages, key)) continue
      messages[key] = message
      origin[key] = file
    }
  }
  return { messages, origin }
}

/** `own` plus every key a locale of `chain` has, the first of the chain winning; the added keys are listed in `filled`. */
export function fillFromChain(
  own: MergedMessages,
  chain: MergedMessages[],
): { merged: MergedMessages; filled: string[] } {
  const merged: MergedMessages = { messages: { ...own.messages }, origin: { ...own.origin } }
  const filled: string[] = []
  for (const base of chain) {
    for (const [key, message] of Object.entries(base.messages)) {
      if (Object.hasOwn(merged.messages, key)) continue
      merged.messages[key] = message
      merged.origin[key] = base.origin[key]!
      filled.push(key)
    }
  }
  return { merged, filled }
}

const chunkSpecifier = (appId: string, id: string) =>
  `#${appId}-chunk/${createHash("sha256").update(id).digest("hex").slice(0, 8)}`

/** The per-locale modules `#hamur/i18n/<code>`, the loaders and the server's chunk table. */
export const setupMessages: I18nSetup = async (options: ResolvedI18nOptions, hamur: HamurContext) => {
  const { rootDir, layers, dev } = hamur.options
  const log = useLogger("hamur")
  const warned = new Set<string>()
  const warn = (text: string) => {
    if (warned.has(text)) return
    warned.add(text)
    log.warn(diagnostic(HAMUR_W5831, { text }))
  }
  const { byCode, ignored } = await scanLocaleFiles(
    [rootDir, ...layers.map((layer) => layer.rootDir)],
    options.locales.map((locale) => locale.code),
  )
  for (const path of ignored)
    warn(`${fromRoot(rootDir, path)} is ignored: "${basename(path, ".json")}" is not a locale code`)
  for (const { code } of options.locales) {
    if (!byCode.has(code)) warn(`no locales/${code}.json in the app or a layer; every key of ${code} falls back`)
  }

  const drop = options.dropUnusedKeys && !dev
  let keep: ((key: string) => boolean) | undefined

  const compile = async (code: string, only?: ReadonlySet<string>, client = false): Promise<CompiledCatalog> => {
    const language = options.locales.find((locale) => locale.code === code)!.language
    let merged = await mergeLocaleFiles(byCode.get(code) ?? [], rootDir)
    let filled: string[] = []
    const chain = fallbackChain(options.fallback, options.defaultLocale, code)
    if (chain.length > 0) {
      ;({ merged, filled } = fillFromChain(
        merged,
        await Promise.all(chain.map((member) => mergeLocaleFiles(byCode.get(member) ?? [], rootDir))),
      ))
    }
    const { origin } = merged
    const wanted = (key: string) => (!only || only.has(key)) && (!client || !keep || keep(key))
    const messages =
      only || (client && keep)
        ? Object.fromEntries(Object.entries(merged.messages).filter(([key]) => wanted(key)))
        : merged.messages
    const compiled = compileCatalog(messages, language, {
      file: (key) => origin[key] ?? `locales/${code}.json`,
      warn,
      syntax: options.syntax,
    })
    return dev
      ? { ...compiled, code: `${compiled.code}export const fallbacks = ${JSON.stringify(filled)};\n` }
      : compiled
  }
  for (const { code } of options.locales) await compile(code)

  const anchors = new Map<string, string>()
  for (const { code } of options.locales) {
    const anchor = byCode.get(code)?.[0]
    if (dev && anchor) {
      anchors.set(anchor, code)
      anchors.set(await realpath(anchor), code)
    }
    addTemplate({
      filename: `i18n/${code}`,
      getContents: async () =>
        anchor && dev
          ? `export { default, fallbacks } from ${JSON.stringify(anchor)};\n`
          : `${(await compile(code)).code}export const locale = ${JSON.stringify(code)};\n`,
    })
  }
  if (anchors.size) {
    const filter = new RegExp(
      `^(${[...anchors.keys()].map((path) => path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})$`,
    )
    addBunPlugin({
      name: "hamur-i18n-messages",
      setup(build) {
        build.onLoad({ filter }, async ({ path }) => ({
          contents: (await compile(anchors.get(path)!)).code,
          loader: "js",
        }))
      },
    })
  }

  const split = options.split === "route" && !dev
  const chunked = split || drop
  const names = () => (split ? ["_shared", ...Object.keys(routeTableOf(hamur).routes)] : ["_shared"])
  const table = (entry: (code: string) => string) =>
    "{\n" + options.locales.map(({ code }) => "  " + JSON.stringify(code) + ": " + entry(code) + ",").join("\n") + "\n}"
  const loader = (id: string) => "() => import(" + JSON.stringify(id) + ")"
  const full = table((code) => loader("#hamur/i18n/" + code))
  // Island pages never hydrate under dev, so only a build gives them a chunk of their own.
  const islandNames = () => (dev ? [] : islandPages(hamur))
  const islandLines = () => {
    const pages = islandNames()
    if (!pages.length) return "export const islands = {};\nexport const islandPages = [];\n"
    return (
      "export const islands = import.meta.server ? {} : " +
      table((code) => loader("#hamur/i18n/" + code + "/_islands")) +
      ";\nexport const islandPages = " +
      JSON.stringify(pages) +
      ";\n"
    )
  }
  addTemplate({
    filename: "i18n/loaders",
    getContents: () => {
      if (!chunked) return "export default " + full + ";\nexport const routes = {};\n" + islandLines()
      const routes = table(
        (code) =>
          "{ " +
          names()
            .map((name) => JSON.stringify(name) + ": " + loader("#hamur/i18n/" + code + "/" + name))
            .join(", ") +
          " }",
      )
      return (
        "export default import.meta.server ? " +
        full +
        " : {};\nexport const routes = import.meta.server ? {} : " +
        routes +
        ";\n" +
        islandLines()
      )
    },
  })
  addTemplate({
    filename: "i18n/chunks",
    getContents: (context) => {
      const map = context.chunkURLs ?? {}
      const urlOf = (id: string) => map[chunkSpecifier(hamur.options.appId, "hamur-virtual:" + id)]
      const chunks = Object.fromEntries(
        options.locales.flatMap(({ code }) => {
          if (!chunked) {
            const url = urlOf("#hamur/i18n/" + code)
            return url ? [[code, url]] : []
          }
          const urls = names().flatMap((name) => {
            const url = urlOf("#hamur/i18n/" + code + "/" + name)
            return url ? [[name, url]] : []
          })
          return [[code, Object.fromEntries(urls)]]
        }),
      )
      const islands = Object.fromEntries(
        islandNames().length
          ? options.locales.flatMap(({ code }) => {
              const url = urlOf("#hamur/i18n/" + code + "/_islands")
              return url ? [[code, url]] : []
            })
          : [],
      )
      return "export default " + JSON.stringify(chunks) + ";\nexport const islands = " + JSON.stringify(islands) + ";\n"
    },
  })
  if (drop) {
    const matchers = options.keepKeys.map(keepMatcher)
    hamur.hooks.hook("build:client:config", async (config) => {
      if (!config.entrypoints.includes("#hamur/client-entry")) return
      // The locale chunks are loaded while the client build runs, so the keys it reads are found by a first build with empty chunks.
      keep = () => false
      let inputs: string[]
      try {
        const probe: Bun.BuildConfig = {
          ...config,
          splitting: false,
          minify: false,
          sourcemap: "none",
          metafile: true,
          throw: false,
        }
        delete probe.outdir
        delete probe.minChunkSize
        const result = await Bun.build(probe)
        if (!result.success) return
        inputs = Object.keys(result.metafile?.inputs ?? {})
      } finally {
        keep = undefined
      }
      const read = await readClientInputs(inputs, rootDir)
      if (read.dynamic) {
        warn(
          fromRoot(rootDir, read.dynamic.file) +
            ":" +
            read.dynamic.line +
            " uses a dynamic message key, so dropUnusedKeys is off for this build",
        )
        return
      }
      const kept = (key: string) => read.keys.has(key) || matchers.some((matcher) => matcher.test(key))
      const all = new Set<string>()
      for (const { code } of options.locales)
        for (const key of Object.keys((await mergeLocaleFiles(byCode.get(code) ?? [], rootDir)).messages)) all.add(key)
      keep = kept
      log.info("i18n: dropped " + [...all].filter((key) => !kept(key)).length + " of " + all.size + " keys")
    })
  }
  let islandsPlanned: Promise<SplitKeys> | undefined
  const islandPlan = () => {
    islandsPlanned ??= planIslands(hamur).then((made) => {
      for (const file of made.dynamic)
        for (const { code } of options.locales)
          warn(fromRoot(rootDir, file) + " uses a dynamic message key; island pages ship the full " + code + " catalog")
      return made
    })
    return islandsPlanned
  }
  hamur.hooks.hook("templates:extend", (templates) => {
    if (dev) return
    for (const { code } of options.locales)
      templates.push({
        filename: "i18n/" + code + "/_islands",
        getContents: async () => {
          if (!islandNames().length) return "export default {};\n"
          const { keys, dynamic } = await islandPlan()
          return (await compile(code, dynamic.length === 0 ? keys : undefined, true)).code
        },
      })
  })
  if (!chunked) return

  let planned: Promise<SplitPlan> | undefined
  const plan = () => {
    planned ??= planSplit(hamur).then((made) => {
      const files = new Set([...made.shared.dynamic, ...[...made.routes.values()].flatMap((entry) => entry.dynamic)])
      for (const file of files)
        for (const { code } of options.locales)
          warn(fromRoot(rootDir, file) + " uses a dynamic message key; its route ships the full " + code + " catalog")
      return made
    })
    return planned
  }
  hamur.hooks.hook("templates:extend", (templates) => {
    for (const { code } of options.locales) {
      for (const name of names()) {
        templates.push({
          filename: "i18n/" + code + "/" + name,
          getContents: async () => {
            if (!split) return (await compile(code, undefined, true)).code
            const { shared, routes } = await plan()
            const own = name === "_shared" ? shared : routes.get(name)
            return (await compile(code, own && own.dynamic.length === 0 ? own.keys : undefined, true)).code
          },
        })
      }
    }
  })
}
