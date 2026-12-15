import { DiagnosticError, addTypeTemplate, diagnostic, useLogger, type HamurContext } from "hamur/kit"
import { compileCatalog, type ArgKind } from "../compiler/compile.ts"
import { parseMessage, type MessageNode } from "../compiler/parse.ts"
import type { I18nSetup, ResolvedI18nOptions } from "../types.ts"
import { mergeLocaleFiles, scanLocaleFiles } from "./messages.ts"
import { HAMUR_E5827 } from "../diagnostics/HAMUR_E5827.ts"
import { HAMUR_E5828 } from "../diagnostics/HAMUR_E5828.ts"
import { HAMUR_E5829 } from "../diagnostics/HAMUR_E5829.ts"
import { HAMUR_W5830 } from "../diagnostics/HAMUR_W5830.ts"

export interface LocaleAnalysis {
  /** Key to argument name to its TypeScript type, from the default locale. */
  messages: Record<string, Record<string, string>>
  /** Key to the tag names of its message, from the default locale; only keys with tags. */
  tags: Record<string, string[]>
  warnings: string[]
}

function selectCases(nodes: MessageNode[], into: Map<string, Set<string>>): void {
  for (const node of nodes) {
    if (node.type === "select") {
      const set = into.get(node.name) ?? new Set<string>()
      for (const { key } of node.cases) if (key !== "other") set.add(key)
      into.set(node.name, set)
    }
    if (node.type === "select" || node.type === "plural") for (const { body } of node.cases) selectCases(body, into)
    if (node.type === "tag") selectCases(node.children, into)
  }
}

function typeOf(kind: ArgKind, cases: Set<string> | undefined): string {
  switch (kind) {
    case "text":
      return "string | number"
    case "number":
      return "number"
    case "date":
      return "Date | number"
    case "select":
      return [...[...(cases ?? [])].map((name) => JSON.stringify(name)), "(string & {})"].join(" | ")
  }
}

/** The argument types of the default locale and the cross-locale checks; an argument a translation adds or retypes throws. */
export async function analyzeLocales(
  options: ResolvedI18nOptions,
  roots: string[],
  rootDir: string,
): Promise<LocaleAnalysis> {
  const { byCode } = await scanLocaleFiles(
    roots,
    options.locales.map((locale) => locale.code),
  )
  const load = async (code: string) => {
    const merged = await mergeLocaleFiles(byCode.get(code) ?? [], rootDir)
    const language = options.locales.find((locale) => locale.code === code)!.language
    const { args, tags } = compileCatalog(merged.messages, language, {
      file: (key) => merged.origin[key] ?? `locales/${code}.json`,
      syntax: options.syntax,
    })
    return { ...merged, args, tags }
  }

  const base = await load(options.defaultLocale)
  const baseKeys = Object.keys(base.messages)
  const messages: LocaleAnalysis["messages"] = {}
  for (const key of baseKeys) {
    const cases = new Map<string, Set<string>>()
    if (options.syntax === "mf1") selectCases(parseMessage(base.messages[key]!), cases)
    messages[key] = Object.fromEntries(
      Object.entries(base.args[key]!).map(([name, kind]) => [name, typeOf(kind, cases.get(name))]),
    )
  }

  const warnings: string[] = []
  const tags = base.tags
  if (baseKeys.length === 0) return { messages, tags, warnings }
  for (const { code } of options.locales) {
    if (code === options.defaultLocale || !byCode.has(code)) continue
    const own = await load(code)
    const file = `locales/${code}.json`
    const missing = baseKeys.filter((key) => !Object.hasOwn(own.messages, key))
    if (missing.length)
      warnings.push(
        `${file} lacks ${missing.length} key${missing.length === 1 ? "" : "s"} of the default locale: ${missing.join(", ")}`,
      )
    const extra = Object.keys(own.messages).filter((key) => !Object.hasOwn(base.messages, key))
    if (extra.length)
      warnings.push(
        `${file} has ${extra.length} key${extra.length === 1 ? "" : "s"} the default locale lacks: ${extra.join(", ")}`,
      )
    for (const [key, args] of Object.entries(own.args)) {
      const expected = base.args[key]
      if (!expected) continue
      const where = own.origin[key] ?? file
      for (const tag of own.tags[key] ?? []) {
        if (!base.tags[key]?.includes(tag))
          throw new DiagnosticError(HAMUR_E5827, { where, key: JSON.stringify(key), tag })
      }
      for (const [name, kind] of Object.entries(args)) {
        if (!Object.hasOwn(expected, name))
          throw new DiagnosticError(HAMUR_E5828, { where, key: JSON.stringify(key), name: JSON.stringify(name) })
        if (expected[name] !== kind)
          throw new DiagnosticError(HAMUR_E5829, {
            where,
            key: JSON.stringify(key),
            name: JSON.stringify(name),
            kind,
            expected: String(expected[name]),
          })
      }
    }
  }
  return { messages, tags, warnings }
}

export function typesTemplate(options: ResolvedI18nOptions, analysis: LocaleAnalysis): string {
  const messages = Object.entries(analysis.messages).map(([key, args]) => {
    const fields = Object.entries(args).map(([name, type]) => `${JSON.stringify(name)}: ${type}`)
    return `    ${JSON.stringify(key)}: ${fields.length ? `{ ${fields.join("; ")} }` : "{}"};`
  })
  const locales = options.locales.map(({ code }) => `    ${JSON.stringify(code)}: true;`)
  const tagged = Object.entries(analysis.tags).map(
    ([key, names]) => `    ${JSON.stringify(key)}: ${names.map((name) => JSON.stringify(name)).join(" | ")};`,
  )
  const tags = tagged.length ? `  interface HamurI18nTags {\n${tagged.join("\n")}\n  }\n` : ""
  return `declare module "@hamur/i18n" {
  interface HamurI18nMessages {
${messages.join("\n")}
  }
${tags}  interface HamurI18nLocales {
${locales.join("\n")}
  }
}
export {};
`
}

/** Under `prefix` no page is `/`, but the root redirect answers it, so a `Link` to `/` type-checks. */
export function rootPathTypes(options: ResolvedI18nOptions, hamur: HamurContext): string {
  if (!hamur.options.typescript.typedPaths || options.strategy !== "prefix" || options.detect.redirect === false)
    return ""
  return `declare module "hamur/app" {\n  interface HamurRoutePaths {\n    "i18n /": "/";\n  }\n}\n`
}

export const setupTypes: I18nSetup = async (options: ResolvedI18nOptions, hamur: HamurContext) => {
  const { rootDir, layers } = hamur.options
  const roots = [rootDir, ...layers.map((layer) => layer.rootDir)]
  const log = useLogger("hamur")
  const analysis = await analyzeLocales(options, roots, rootDir)
  for (const text of analysis.warnings) log.warn(diagnostic(HAMUR_W5830, { text }))
  addTypeTemplate({
    filename: "i18n.d.ts",
    getContents: async () =>
      typesTemplate(options, await analyzeLocales(options, roots, rootDir)) + rootPathTypes(options, hamur),
  })
}
