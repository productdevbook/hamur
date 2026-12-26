import { existsSync, readFileSync } from "node:fs"
import { compileScript, compileTemplate, parse, invalidateTypeCache, type SFCDescriptor } from "vue/compiler-sfc"
import { basename } from "node:path"
import { mergeMappings, type MapPiece } from "hamur/adapter/dev"

export const STYLE_NAMESPACE = "hamur-vue-style"

export const scopeIdOf = (path: string) => `data-v-${Bun.hash(path).toString(16).slice(0, 8)}`
interface TemplateNode {
  type: number
  tag?: string
  tagType?: number
  content?: unknown
  props?: Array<{ type: number; name?: string; arg?: unknown; nameLoc?: unknown; value?: unknown; loc?: unknown }>
  children?: unknown[]
  loc?: { start: { line: number; column: number } }
}

const ROOT = 0
const ELEMENT = 1
const TEXT = 2
const ATTRIBUTE = 6
const DIRECTIVE = 7
const PLAIN_ELEMENT = 0
const LOCATOR_ATTRIBUTE = "data-hamur-src"

/**
 * The source locator, dev only: a node transform that gives the template's single root element, when it is a plain
 * HTML element, `data-hamur-src="<file>:<line>:<column>"`; `origin` is where the template's content starts in the file.
 */
export function locateRootElement(
  file: string,
  origin: { line: number; column: number },
): (node: TemplateNode, context: { parent: TemplateNode | null }) => void {
  return (node, { parent }) => {
    if (node.type !== ELEMENT || node.tagType !== PLAIN_ELEMENT || !node.loc || parent?.type !== ROOT) return
    const significant = (parent.children ?? []).filter((child) => {
      const { type, content } = child as TemplateNode
      return type === TEXT ? String(content).trim() !== "" : type === ELEMENT || type === 5
    })
    if (significant.length !== 1 || significant[0] !== node) return
    const { line, column } = node.loc.start
    const at = `${file}:${origin.line + line - 1}:${line === 1 ? origin.column + column - 1 : column}`
    const loc = node.loc
    ;(node.props ??= []).push({
      type: ATTRIBUTE,
      name: LOCATOR_ATTRIBUTE,
      nameLoc: loc,
      value: { type: TEXT, content: at, loc },
      loc,
    })
  }
}

/** The tags under which a script imports `DevOnly` from this adapter, as written and in kebab-case. */
export function devOnlyTags(script: string): Set<string> {
  const tags = new Set<string>()
  for (const found of script.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']@hamur\/adapter-vue["']/g)) {
    for (const part of found[1]!.split(",")) {
      const [imported, local = imported] = part
        .trim()
        .split(/\s+as\s+/)
        .map((name) => name.trim())
      if (imported !== "DevOnly" || !local) continue
      tags.add(local)
      tags.add(local.replace(/\B([A-Z])/g, "-$1").toLowerCase())
    }
  }
  return tags
}

const isFallbackSlot = (child: unknown): boolean => {
  const node = child as TemplateNode
  return (
    node.type === ELEMENT &&
    node.tag === "template" &&
    (node.props ?? []).some(
      (prop) =>
        prop.type === DIRECTIVE &&
        prop.name === "slot" &&
        (prop.arg as { content?: string } | undefined)?.content === "fallback",
    )
  )
}

/** Production: a node transform that keeps only the `#fallback` slot among the children of a `DevOnly` element. */
export function dropDevOnlyChildren(tags: ReadonlySet<string>): (node: TemplateNode) => void {
  return (node) => {
    if (node.type !== ELEMENT || !node.tag || !tags.has(node.tag) || !node.children) return
    node.children = node.children.filter(isFallbackSlot)
  }
}

/**
 * `setup()` of a `<script setup>` in JavaScript returns a getter for every import, so code the client build takes out
 * of the script would leave its imports in use. The getters that `render` does not read are blanked, which keeps the columns.
 */
function withoutUnreadImports(script: string, imports: readonly string[], render: string): string {
  return script.replace(/^const __returned__ = .*(?=\nObject\.defineProperty\(__returned__, )/m, (line) =>
    imports.reduce((text, name) => {
      const read = new RegExp(
        `\\$setup(?:\\.${name.replaceAll("$", "\\$")}(?![\\w$])|\\["${name.replaceAll("$", "\\$")}"\\])`,
      )
      if (read.test(render)) return text
      const getter = `get ${name}() { return ${name} }`
      const at = text.indexOf(getter)
      if (at === -1) return text
      const end = at + getter.length + (text[at + getter.length] === "," ? 1 : 0)
      return text.slice(0, at) + " ".repeat(end - at) + text.slice(end)
    }, line),
  )
}

export interface ComponentInput {
  path: string
  source: string
  ssr: boolean
  hot: boolean
  dev: boolean
  located?: string
  imports: boolean
}

interface Point {
  line: number
  column: number
}

/** Vue parser positions are one-based. Template compilation starts at the content of the block. */
function templateError(error: unknown, origin?: Point): never {
  const at = (error as { loc?: { start?: Point } })?.loc?.start
  if (!at || !(error instanceof Error)) throw error
  const line = at.line + (origin?.line ?? 1) - 1
  const column = at.column - 1 + (at.line === 1 ? (origin?.column ?? 1) - 1 : 0)
  throw Object.assign(error, { sfcPosition: { line, column } })
}

/** Babel reports a zero-based column inside one script. Vue's frame disambiguates two scripts and also covers macro errors without a loc. */
function scriptError(error: unknown, descriptor: SFCDescriptor): never {
  if (!(error instanceof Error)) throw error
  const [text, frame] = error.message.split(`\n\n${descriptor.filename}\n`)
  const loc = (error as { loc?: Point }).loc
  const block = descriptor.scriptSetup ?? descriptor.script
  let position: Point | undefined
  if (loc && block && !(descriptor.scriptSetup && descriptor.script)) {
    const origin = block.loc.start
    position = { line: origin.line + loc.line - 1, column: loc.column + (loc.line === 1 ? origin.column - 1 : 0) }
  } else if (frame) {
    const match = /^(\d+) +\| .*\n +\|  ( *)\^/m.exec(frame)
    if (match) position = { line: Number(match[1]), column: match[2]!.length }
  }
  if (!position) throw error
  throw Object.assign(error, {
    sfcPosition: position,
    sfcText: frame ? text!.replace(/ \(\d+:\d+\)$/, "") : error.message,
  })
}

// Vue needs a filesystem for relative type imports when no TypeScript host is registered.
const fs = { fileExists: existsSync, readFile: (file: string) => readFileSync(file, "utf8") }

export function compileComponent({ path, source, ssr, dev, hot, located, imports }: ComponentInput) {
  const { descriptor, errors } = parse(source, { filename: path })
  if (errors.length > 0) templateError(errors[0])

  const scopeId = scopeIdOf(path)
  const id = scopeId.slice("data-v-".length)
  const scoped = descriptor.styles.some((style) => style.scoped)

  let script
  try {
    script =
      descriptor.script || descriptor.scriptSetup
        ? compileScript(descriptor, { id, fs, isProd: !dev, genDefaultAs: "_sfc_main", sourceMap: true })
        : {
            content: "const _sfc_main = {};",
            bindings: undefined,
            imports: undefined,
            lang: undefined,
            map: undefined,
          }
  } catch (error) {
    scriptError(error, descriptor)
  }
  // A later pass may see an edited props type while the component itself is unchanged.
  const deps = "deps" in script ? script.deps : undefined
  if (deps) for (const file of deps) invalidateTypeCache(file)
  // Vue warns directly for destructured defaults. A new compiler worker can also warn again
  // for macro imports it removed or a const it demoted to let for v-model.
  const setup = descriptor.scriptSetup
  const scriptImports = script.imports
  const mayWarn =
    ssr &&
    setup &&
    (/withDefaults|\\u/.test(setup.content) ||
      (descriptor.template?.content.includes("v-model") &&
        Object.values(script.bindings ?? {}).some((binding) => binding === "setup-let")) ||
      ("scriptSetupAst" in script &&
        script.scriptSetupAst?.some(
          (node) =>
            node.type === "ImportDeclaration" &&
            node.source.value === "vue" &&
            node.specifiers.some((spec) => !scriptImports?.[spec.local.name]),
        )))
  const parts: Array<{ text: string; map?: MapPiece["map"]; sourceLine?: number; sourceColumn?: number }> = [
    { text: script.content, map: script.map },
  ]
  const loader = script.lang === "ts" || script.lang === "tsx" ? "ts" : "js"

  let templateCode = ""

  if (descriptor.template) {
    const devOnly = dev
      ? new Set<string>()
      : devOnlyTags(`${descriptor.scriptSetup?.content ?? ""}\n${descriptor.script?.content ?? ""}`)

    const nodeTransforms = [
      ...(devOnly.size ? [dropDevOnlyChildren(devOnly)] : []),
      ...(located === undefined ? [] : [locateRootElement(located, descriptor.template.loc.start)]),
    ]
    const template = compileTemplate({
      source: descriptor.template.content,
      filename: path,
      id: scopeId,
      scoped,
      ssr,
      ssrCssVars: descriptor.cssVars,
      compilerOptions: {
        scopeId: scoped ? scopeId : undefined,
        bindingMetadata: script.bindings,
        sourceMap: true,
        ...(nodeTransforms.length ? { nodeTransforms } : {}),
      },
    })
    if (template.errors.length > 0) templateError(template.errors[0], descriptor.template.loc.start)
    templateCode = template.code
    // Not in dev, where a template edit renders again over what the old setup returned.
    if (!dev) parts[0]!.text = withoutUnreadImports(script.content, Object.keys(script.imports ?? {}), template.code)
    const renderName = ssr ? "ssrRender" : "render"
    const { start } = descriptor.template.loc
    parts.push(
      { text: template.code, map: template.map, sourceLine: start.line - 1, sourceColumn: start.column - 1 },
      { text: `_sfc_main.${renderName} = ${renderName};` },
    )
  }
  if (scoped) parts.push({ text: `_sfc_main.__scopeId = ${JSON.stringify(scopeId)};` })

  if (imports)
    parts.unshift(
      ...descriptor.styles.map((_, index) => ({
        text: `import ${JSON.stringify(`${STYLE_NAMESPACE}:${path}.${index}.css`)};`,
      })),
    )
  const pieces: MapPiece[] = []
  let line = 0
  for (const { text, map, sourceLine, sourceColumn } of parts) {
    if (map) pieces.push({ map, line, sourceLine, sourceColumn })
    line += text.split("\n").length
  }
  let inline = ""
  if (pieces.length > 0) {
    const map = {
      version: 3,
      sources: [basename(path)],
      sourcesContent: [source],
      names: [],
      mappings: mergeMappings(pieces),
    }
    inline = `\n//# sourceMappingURL=data:application/json;base64,${Buffer.from(JSON.stringify(map)).toString("base64")}`
  }

  const hash = (text: string) => Bun.hash(text).toString(16)
  return {
    code: parts.map(({ text }) => text).join("\n"),
    inline,
    loader: loader as "ts" | "js",
    styles: descriptor.styles,
    deps,
    reusable:
      !descriptor.template?.src &&
      !descriptor.script?.src &&
      !descriptor.scriptSetup?.src &&
      descriptor.styles.every((style) => !style.src && !style.module && (!style.lang || style.lang === "css")) &&
      !mayWarn,
    hmr: hot
      ? {
          id,
          script: script.content,
          hashes: {
            script: hash(`${descriptor.script?.content ?? ""}\0${descriptor.scriptSetup?.content ?? ""}`),
            template: hash(templateCode),
          },
        }
      : undefined,
  }
}
