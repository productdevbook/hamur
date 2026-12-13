import { join } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { buildLogger } from "../log/index.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"

const FILE = "web.config"
const SHIM = "index.cjs"

export type IisPreset = "iis-node" | "iis-handler"

/** The text of an XML attribute value in double quotes. */
export const xmlAttr = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export interface XmlElement {
  name: string
  start: number
  openEnd: number
  closeStart: number
  end: number
  selfClosing: boolean
  children: XmlElement[]
}

const malformed = (reason: string, at: number): Error =>
  new Error(`${FILE} is not well-formed XML: ${reason} at offset ${at}`)

function skip(xml: string, at: number, close: string): number {
  const end = xml.indexOf(close, at)
  if (end < 0) throw malformed(`missing ${JSON.stringify(close)}`, at)
  return end + close.length
}

function tagEnd(xml: string, at: number): number {
  let quote = ""
  for (let i = at + 1; i < xml.length; i++) {
    const char = xml[i]!
    if (quote) quote = char === quote ? "" : quote
    else if (char === '"' || char === "'") quote = char
    else if (char === ">") return i + 1
  }
  throw malformed("a tag is not closed", at)
}

/** The root element of `xml` as a tree of source offsets; throws where a tag is unclosed, mismatched or the document has no single root. */
export function parseXml(xml: string): XmlElement {
  const roots: XmlElement[] = []
  const stack: XmlElement[] = []
  let at = 0
  while (at < xml.length) {
    const next = xml.indexOf("<", at)
    if (next < 0) break
    if (xml.startsWith("<!--", next)) at = skip(xml, next + 4, "-->")
    else if (xml.startsWith("<![CDATA[", next)) at = skip(xml, next + 9, "]]>")
    else if (xml.startsWith("<?", next)) at = skip(xml, next + 2, "?>")
    else if (xml.startsWith("<!", next)) at = tagEnd(xml, next)
    else {
      const end = tagEnd(xml, next)
      const tag = xml.slice(next, end)
      const name = /^<\/?([^\s/>]+)/.exec(tag)?.[1]
      if (!name) throw malformed("a tag has no name", next)
      if (tag.startsWith("</")) {
        const open = stack.pop()
        if (!open || open.name !== name)
          throw malformed(`</${name}> does not close ${open ? `<${open.name}>` : "an element"}`, next)
        open.closeStart = next
        open.end = end
      } else {
        const element: XmlElement = {
          name,
          start: next,
          openEnd: end,
          closeStart: end,
          end,
          selfClosing: tag.endsWith("/>"),
          children: [],
        }
        const parent = stack.at(-1)
        if (parent) parent.children.push(element)
        else if (roots.length) throw malformed("a second root element", next)
        else roots.push(element)
        if (!element.selfClosing) stack.push(element)
      }
      at = end
    }
  }
  if (stack.length) throw malformed(`<${stack.at(-1)!.name}> is not closed`, xml.length)
  if (!roots.length) throw malformed("there is no root element", 0)
  return roots[0]!
}

interface Parts {
  handlers: string[]
  rules: string[]
  httpPlatform?: string[]
}

const block = (open: string, inner: string[]): string[] => [
  `<${open}>`,
  ...inner.map((line) => `  ${line}`),
  `</${open.split(" ")[0]}>`,
]

const el = (name: string, attrs: Record<string, string>, selfClose = true): string =>
  `<${name}${Object.entries(attrs)
    .map(([key, value]) => ` ${key}="${xmlAttr(value)}"`)
    .join("")}${selfClose ? " /" : ""}>`

function parts(preset: IisPreset): Parts {
  if (preset === "iis-handler") {
    return {
      handlers: [
        el("add", {
          name: "hamur-httpplatform",
          path: "*",
          verb: "*",
          modules: "httpPlatformHandler",
          resourceType: "Unspecified",
        }),
      ],
      rules: [],
      httpPlatform: [
        el("httpPlatform", { processPath: "node", arguments: "server\\index.mjs" }, false),
        "  <environmentVariables>",
        `    ${el("environmentVariable", { name: "PORT", value: "%HTTP_PLATFORM_PORT%" })}`,
        "  </environmentVariables>",
        "</httpPlatform>",
      ],
    }
  }
  const rule = (name: string, inner: string[], stopProcessing = false): string[] =>
    block(el("rule", { name, ...(stopProcessing ? { stopProcessing: "true" } : {}) }, false).slice(1, -1), inner)
  const match = el("match", { url: "^(.*)$" })
  return {
    handlers: [el("add", { name: "hamur-iisnode", path: `server/${SHIM}`, verb: "*", modules: "iisnode" })],
    rules: [
      ...rule("hamur-public", [match, el("action", { type: "Rewrite", url: "public/{R:1}" })]),
      ...rule(
        "hamur-server",
        [
          match,
          ...block("conditions", [el("add", { input: "{REQUEST_FILENAME}", matchType: "IsFile", negate: "true" })]),
          el("action", { type: "Rewrite", url: `server/${SHIM}` }),
        ],
        true,
      ),
    ],
  }
}

function webServerLines(own: Parts): string[] {
  return [
    ...(own.handlers.length ? block("handlers", own.handlers) : []),
    ...(own.rules.length ? block("rewrite", block("rules", own.rules)) : []),
    ...(own.httpPlatform ?? []),
  ]
}

/** Hamur's `web.config` alone. */
export function iisWebConfig(preset: IisPreset): string {
  return `${['<?xml version="1.0" encoding="utf-8"?>', ...block("configuration", block("system.webServer", webServerLines(parts(preset))))].join("\n")}\n`
}

interface Edit {
  from: number
  to: number
  text: string
}

const indentOf = (xml: string, at: number): string =>
  /[ \t]*$/.exec(xml.slice(xml.lastIndexOf("\n", at - 1) + 1, at))![0]

/** An edit that puts `lines` as the last children of `element`, opening a self-closed one. */
function appendInto(xml: string, element: XmlElement, lines: string[]): Edit {
  const indent = indentOf(xml, element.start)
  const child = `${indent}  `
  const body = lines.map((line) => `${child}${line}`).join("\n")
  if (element.selfClosing) {
    const open = xml.slice(element.start, element.openEnd - 2).trimEnd()
    return { from: element.start, to: element.end, text: `${open}>\n${body}\n${indent}</${element.name}>` }
  }
  const lineStart = xml.lastIndexOf("\n", element.closeStart - 1) + 1
  if (/^[ \t]*$/.test(xml.slice(lineStart, element.closeStart)))
    return { from: lineStart, to: lineStart, text: `${body}\n` }
  return { from: element.closeStart, to: element.closeStart, text: lines.join("") }
}

const child = (element: XmlElement, name: string): XmlElement | undefined =>
  element.children.find((candidate) => candidate.name === name)

/** The app's `web.config` with Hamur's handler, rules and `httpPlatform` appended inside its `system.webServer`, every element of the app's file kept in place. */
export function mergeWebConfig(own: string, preset: IisPreset): { text: string; warnings: string[] } {
  const root = parseXml(own)
  if (root.name !== "configuration")
    throw new DiagnosticError("HAMUR_E2142", diagnostic("HAMUR_E2142", { file: FILE, root: root.name }))
  const ours = parts(preset)
  const warnings: string[] = []
  // one edit per element: two appends into the same self-closed element would each replace it
  const appends = new Map<XmlElement, string[]>()
  const into = (element: XmlElement, lines: string[]) =>
    appends.set(element, [...(appends.get(element) ?? []), ...lines])
  const servers = root.children.filter((candidate) => candidate.name === "system.webServer")
  if (servers.length > 1)
    throw new DiagnosticError("HAMUR_E2168", diagnostic("HAMUR_E2168", { file: FILE, count: servers.length }))
  const server = servers[0]
  if (!server) into(root, block("system.webServer", webServerLines(ours)))
  else {
    if (ours.handlers.length) {
      const handlers = child(server, "handlers")
      if (handlers) into(handlers, ours.handlers)
      else into(server, block("handlers", ours.handlers))
    }
    if (ours.rules.length) {
      const rewrite = child(server, "rewrite")
      const rules = rewrite && child(rewrite, "rules")
      if (rules) into(rules, ours.rules)
      else into(rewrite ?? server, rewrite ? block("rules", ours.rules) : block("rewrite", block("rules", ours.rules)))
    }
    if (ours.httpPlatform) {
      if (child(server, "httpPlatform"))
        warnings.push(
          `${FILE} sets <httpPlatform>, so it is kept and Hamur's <httpPlatform> is not added; it must run node server\\index.mjs with PORT set to %HTTP_PLATFORM_PORT%`,
        )
      else into(server, ours.httpPlatform)
    }
  }
  const edits = [...appends].map(([element, lines]) => appendInto(own, element, lines))
  let text = own
  for (const edit of edits.toSorted((a, b) => b.from - a.from))
    text = text.slice(0, edit.from) + edit.text + text.slice(edit.to)
  try {
    parseXml(text)
  } catch (error) {
    throw new Error(`${FILE} cannot be merged: ${(error as Error).message}`)
  }
  return { text, warnings }
}

const SHIM_SOURCE = `// iisnode require()s its entry, which cannot load an ES module with top-level await
process.argv[1] = require("node:path").join(__dirname, "index.mjs");
import("./index.mjs").catch((error) => {
  console.error(error);
  process.exit(1);
});
`

/** `.output/web.config` for IIS, merged with `<rootDir>/web.config`; `iis-node` also writes the CommonJS shim iisnode loads. */
export async function finalizeIis(hamur: HamurContext, preset: IisPreset): Promise<void> {
  const { rootDir, outputDir } = hamur.options
  const file = Bun.file(join(rootDir, FILE))
  let text = iisWebConfig(preset)
  if (await file.exists()) {
    const merged = mergeWebConfig(await file.text(), preset)
    text = merged.text
    for (const warning of merged.warnings) buildLogger("hamur").warn(diagnostic("HAMUR_W2074", warning))
  }
  await Bun.write(join(outputDir, FILE), text)
  if (preset === "iis-node") await Bun.write(join(outputDir, "server", SHIM), SHIM_SOURCE)
}

export const finalizeIisNode = (hamur: HamurContext): Promise<void> => finalizeIis(hamur, "iis-node")
export const finalizeIisHandler = (hamur: HamurContext): Promise<void> => finalizeIis(hamur, "iis-handler")
