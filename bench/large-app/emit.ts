import { specifier, TOKEN, type Framework, type Node } from "./graph.ts"

export interface EmitInput {
  framework: Framework
  ext: string
  nodes: Map<string, Node>
  order: Node[]
  pages: Node[]
  pagePattern: Map<Node, { pattern: string; path: string }>
  handlers: Node[]
  prerenderPaths: string[]
}

const COMPONENT_KINDS = new Set(["primitive", "feature", "section", "lazy"])
const idOf = (node: Node) => Number(node.name.replace(/\D+/g, "")) || 1
const base = (path: string) => path.slice(path.lastIndexOf("/") + 1)
const keyOf = (page: Node) => `p${page.name.slice(4)}`
const paramsOf = (path: string) =>
  [...path.matchAll(/\[(\.\.\.)?(\w+)\]/g)].map((m) => ({ key: m[2]!, name: (m[1] ?? "") + m[2]! }))

export function emitFiles(input: EmitInput): Map<string, string> {
  const { framework, nodes, order } = input
  const react = framework === "react"
  const files = new Map<string, string>()
  const expr = (value: string) => (react ? `{${value}}` : `{{ ${value} }}`)
  const target = (edge: { to: string }) => nodes.get(edge.to)!
  const spec = (from: Node, to: Node) =>
    to.kind === "css" || to.kind === "cssModule" ? `./${base(to.path)}` : specifier(from.path, to.path)

  interface View {
    imports: string[]
    reactNames: Set<string>
    vueNames: Set<string>
    lazy: Node[]
    tags: string[]
    values: string[]
    classNames: { plain?: string; module?: string }
  }

  const view = (node: Node): View => {
    const v: View = {
      imports: [],
      reactNames: new Set(),
      vueNames: new Set(),
      lazy: [],
      tags: [],
      values: [],
      classNames: {},
    }
    const id = idOf(node)
    for (const edge of node.edges) {
      const to = target(edge)
      const path = spec(node, to)
      if (to.kind === "css") {
        v.imports.push(`import "${path}"`)
        v.classNames.plain = to.name
      } else if (to.kind === "cssModule") {
        v.imports.push(`import ${to.name} from "${path}"`)
        v.classNames.module = to.name
      } else if (to.kind === "message") {
        v.imports.push(`import { ${to.name} } from "${path}"`)
        v.values.push(`${to.name}.a`)
      } else if (to.kind === "util" || to.kind === "composable") {
        v.imports.push(`import { ${to.name} } from "${path}"`)
        v.values.push(`${to.name}(${id})`)
      } else if (to.kind === "shared") {
        v.imports.push(`import { ${to.name} } from "${path}"`)
        v.values.push(to.name)
      } else if (to.kind === "barrel") {
        v.imports.push(`import { ${edge.syms.join(", ")} } from "${path}"`)
        for (const sym of edge.syms) v.tags.push(`<${sym} />`)
      } else if (edge.dynamic) {
        v.lazy.push(to)
      } else if (COMPONENT_KINDS.has(to.kind)) {
        v.imports.push(react ? `import { ${to.name} } from "${path}"` : `import ${to.name} from "${path}"`)
        v.tags.push(`<${to.name} />`)
      }
    }
    return v
  }

  const classAttr = (v: View) => {
    const { plain, module } = v.classNames
    if (react) {
      if (plain && module) return ` className={\`${plain} \${${module}.root}\`}`
      if (plain) return ` className="${plain}"`
      if (module) return ` className={${module}.root}`
      return ""
    }
    return `${plain ? ` class="${plain}"` : ""}${module ? ` :class="${module}.root"` : ""}`
  }

  const edit = (node: Node) => (node.edit ? `<i data-e="${TOKEN}"></i>` : "")

  const component = (
    node: Node,
    root: "div" | "main" | "section" = "div",
    head: string[] = [],
    extraTags: string[] = [],
  ) => {
    const v = view(node)
    const lazy = v.lazy.length > 0
    const useState = node.state || lazy
    const body = [
      ...head,
      ...v.values.map((value) => `<span>${expr(value)}</span>`),
      ...v.tags,
      ...v.lazy.map((to) =>
        react ? `<Suspense fallback={null}>{open ? <${to.name} /> : null}</Suspense>` : `<${to.name} v-if="open" />`,
      ),
      ...(lazy
        ? [
            react
              ? `<button type="button" onClick={() => setOpen(true)}>more</button>`
              : `<button type="button" @click="open = true">more</button>`,
          ]
        : []),
      ...(node.state
        ? [
            react
              ? `<button type="button" onClick={() => setN(n + 1)}>{n}</button>`
              : `<button type="button" @click="n++">{{ n }}</button>`,
          ]
        : []),
      edit(node),
      ...extraTags,
    ].filter(Boolean)
    const id = idOf(node)
    if (react) {
      const names = [...(useState ? ["useState"] : []), ...(lazy ? ["lazy", "Suspense"] : [])]
      const lines = [
        ...(names.length ? [`import { ${[...new Set(names)].sort().join(", ")} } from "react"`] : []),
        ...v.imports,
        ...v.lazy.map((to) => `const ${to.name} = lazy(() => import("${spec(node, to)}"))`),
        "",
        node.kind === "lazy" ? `export default function ${node.name}() {` : `export function ${node.name}() {`,
        ...(node.state ? [`  const [n, setN] = useState(${id})`] : []),
        ...(lazy ? [`  const [open, setOpen] = useState(false)`] : []),
        `  return (`,
        `    <${root}${classAttr(v)}>`,
        ...body.map((line) => `      ${line}`),
        `    </${root}>`,
        `  )`,
        `}`,
        "",
      ]
      return lines.join("\n")
    }
    const vueNames = [...(useState ? ["ref"] : []), ...(lazy ? ["defineAsyncComponent"] : [])]
    return [
      `<script setup lang="ts">`,
      ...(vueNames.length ? [`import { ${vueNames.join(", ")} } from "vue"`] : []),
      ...v.imports,
      ...v.lazy.map((to) => `const ${to.name} = defineAsyncComponent(() => import("${spec(node, to)}"))`),
      ...(node.state ? [`const n = ref(${id})`] : []),
      ...(lazy ? [`const open = ref(false)`] : []),
      `</script>`,
      "",
      `<template>`,
      `  <${root}${classAttr(v)}>`,
      ...body.map((line) => `    ${line}`),
      `  </${root}>`,
      `</template>`,
      "",
    ].join("\n")
  }

  const message = (node: Node) =>
    `export const ${node.name} = { a: "Message ${idOf(node)}a", b: "Message ${idOf(node)}b" }\n`
  const exprOfEdges = (node: Node, argument: string) => {
    const parts: string[] = []
    for (const edge of node.edges) {
      const to = target(edge)
      if (to.kind === "data") parts.push(`${to.name}.values.length`)
      else if (to.kind === "shared") parts.push(to.name)
      else if (to.kind !== "css") parts.push(`${to.name}(${argument}).length`)
    }
    return parts.length ? parts.join(" + ") : "0"
  }
  const importLines = (node: Node) =>
    node.edges.map((edge) => {
      const to = target(edge)
      return to.kind === "data"
        ? `import ${to.name} from "${spec(node, to)}"`
        : `import { ${to.name} } from "${spec(node, to)}"`
    })

  for (const node of order) {
    let text: string
    switch (node.kind) {
      case "config": {
        const rules = input.prerenderPaths.map((path) => `    ${JSON.stringify(path)}: { prerender: true },`).join("\n")
        text = [
          `import i18n from "@hamur/i18n"`,
          `import { defineConfig } from "hamur"`,
          "",
          "export default defineConfig(() => ({",
          `  framework: ${JSON.stringify(framework)},`,
          `  use: [i18n({ locales: ["en", "fr"], defaultLocale: "en", strategy: "prefix_except_default" })],`,
          "  routeRules: {",
          rules,
          "  },",
          "}))",
          "",
        ].join("\n")
        break
      }
      case "package":
        text = `${JSON.stringify({ name: "large-app", private: true, type: "module", imports: { "#app/*": "./app/*", "#shared/*": "./shared/*" } }, null, 2)}\n`
        break
      case "index":
        text = `${node.edges.map((edge) => `export { ${edge.syms[0]} } from "./${edge.to.slice("server/".length)}"`).join("\n")}\n`
        break
      case "locale": {
        const second = node.name === "fr"
        const messages: Record<string, Record<string, string>> = {}
        for (const page of input.pages) {
          const entry: Record<string, string> = { h: page.markers[second ? 1 : 0]! }
          for (let k = 1; k < page.keys; k++)
            entry[`k${k}`] = second ? `Texte ${page.name} ${k}` : `Text ${page.name} ${k}`
          messages[keyOf(page)] = entry
        }
        text = `${JSON.stringify(messages)}\n`
        break
      }
      case "layout": {
        const link = `import { Link } from "@hamur/adapter-${framework}"`
        text = layout(node, node.name === "default" ? link : "")
        break
      }
      case "page":
        text = page(node)
        break
      case "parent":
        text = parent(node)
        break
      case "read":
        text = readFunction(node)
        break
      case "handler": {
        const imports = ['import { defineHandler } from "hamur/server"', ...importLines(node)]
        const get = node.handlerMethod === "GET"
        text = [
          ...imports,
          "",
          `export const ${node.name} = defineHandler({`,
          `  route: ${JSON.stringify(node.handlerRoute)},`,
          `  method: ${JSON.stringify(node.handlerMethod)},`,
          get
            ? `  handler: () => ({ marker: ${JSON.stringify(node.markers[0])}, v: ${exprOfEdges(node, "1")} }),`
            : `  handler: () => ({ ok: true, v: ${exprOfEdges(node, "1")} }),`,
          "})",
          "",
        ].join("\n")
        break
      }
      case "serverUtil":
        text = [
          ...importLines(node),
          "",
          `export function ${node.name}(x: number): string {`,
          `  return \`${node.name}:\${x + ${exprOfEdges(node, "x")}}\``,
          "}",
          "",
        ].join("\n")
        break
      case "data":
        text = `${JSON.stringify({ id: idOf(node), values: Array.from({ length: 8 }, (_, i) => (idOf(node) * (i + 3)) % 97) })}\n`
        break
      case "util":
      case "composable": {
        const imports = importLines(node)
        if (node.hot) imports.unshift(`import { parse, print } from "graphql"`)
        const sum = exprOfEdges(node, "x")
        const graphql = node.hot ? ` + print(parse("{ f${idOf(node)} }")).length` : ""
        text = [
          ...imports,
          "",
          `export function ${node.name}(x: number): string {`,
          `  return \`${node.name}:${node.edit ? TOKEN : "v"}:\${x + ${sum}${graphql}}\``,
          "}",
          "",
        ].join("\n")
        break
      }
      case "shared":
        text = `export const ${node.name} = ${idOf(node) % 7}\n`
        break
      case "css":
        text = `.${node.name} { margin: 0; color: hsl(${idOf(node) % 360} 40% 40%); }\n`
        break
      case "cssModule":
        text = `.root { padding: 0; background: hsl(${idOf(node) % 360} 20% 96%); }\n`
        break
      case "message":
        text = message(node)
        break
      case "barrel":
        text = node.edges.length
          ? `${node.edges.map((edge) => (react ? `export { ${edge.syms[0]} } from "./${base(edge.to)}"` : `export { default as ${edge.syms[0]} } from "./${base(edge.to)}"`)).join("\n")}\n`
          : "export {}\n"
        break
      default:
        text = component(node)
    }
    files.set(node.path, text)
  }
  return files

  function layout(node: Node, link: string): string {
    const head = node.name === "default" ? [`<nav><Link to="/">Home</Link></nav>`] : []
    const v = view(node)
    if (react) {
      return [
        `import type { ReactNode } from "react"`,
        ...(link ? [link] : []),
        ...v.imports,
        "",
        `export default function ${node.name[0]!.toUpperCase()}${node.name.slice(1)}Layout({ children }: { children?: ReactNode }) {`,
        "  return (",
        "    <div>",
        ...head.map((line) => `      <header>${line}</header>`),
        ...v.tags.map((line) => `      ${line}`),
        "      {children}",
        ...(node.edit ? [`      <footer>${edit(node)}</footer>`] : []),
        "    </div>",
        "  )",
        "}",
        "",
      ].join("\n")
    }
    return [
      `<script setup lang="ts">`,
      ...(link ? [link] : []),
      ...v.imports,
      `</script>`,
      "",
      `<template>`,
      `  <div>`,
      ...head.map((line) => `    <header>${line}</header>`),
      ...v.tags.map((line) => `    ${line}`),
      `    <slot />`,
      ...(node.edit ? [`    <footer>${edit(node)}</footer>`] : []),
      `  </div>`,
      `</template>`,
      "",
    ].join("\n")
  }

  function parent(node: Node): string {
    const v = view(node)
    const outlet = `import { Outlet } from "@hamur/adapter-${framework}"`
    if (react) {
      return [
        outlet,
        ...v.imports,
        "",
        `export default function ${node.name}() {`,
        "  return (",
        "    <section>",
        `      <h2>${node.name}</h2>`,
        ...v.tags.map((line) => `      ${line}`),
        "      <Outlet />",
        "    </section>",
        "  )",
        "}",
        "",
      ].join("\n")
    }
    return [
      `<script setup lang="ts">`,
      outlet,
      ...v.imports,
      `</script>`,
      "",
      `<template>`,
      `  <section>`,
      `    <h2>${node.name}</h2>`,
      ...v.tags.map((line) => `    ${line}`),
      `    <Outlet />`,
      `  </section>`,
      `</template>`,
      "",
    ].join("\n")
  }

  function page(node: Node): string {
    const v = view(node)
    const key = keyOf(node)
    const source = node.edges.map(target).find((to) => to.kind === "read")
    const params = paramsOf(node.path)
      .map(({ key, name }) => `${key}: param(${JSON.stringify(name)})`)
      .join(", ")
    const hasRead = source !== undefined
    const reads = source && `export const reads = { data: read(${source.name}${params ? `, { ${params} }` : ""}) }`
    const hooks = params ? "param, read, useData" : "read, useData"
    const texts = Array.from(
      { length: Math.min(3, node.keys - 1) },
      (_, k) => `<p>${expr(`t("${key}.k${k + 1}")`)}</p>`,
    )
    const body = [
      `<h1>${expr(`t("${key}.h")`)}</h1>`,
      ...texts,
      ...(hasRead ? [`<p>${expr(react ? "data.v" : "result.data.v")}</p>`] : []),
      ...v.tags,
      react
        ? `<button type="button" onClick={() => setCount(count + 1)}>Count {count}</button>`
        : `<button type="button" @click="count++">Count {{ count }}</button>`,
    ]
    if (react) {
      return [
        `import { useState } from "react"`,
        ...(hasRead ? [`import { ${hooks} } from "@hamur/adapter-react"`] : []),
        `import { useI18n } from "@hamur/i18n/react"`,
        ...v.imports,
        ...(source ? [`import { ${source.name} } from "${spec(node, source)}"`, "", reads!] : []),
        "",
        `export default function ${node.name}() {`,
        "  const { t } = useI18n()",
        "  const [count, setCount] = useState(0)",
        ...(hasRead ? [`  const { data } = useData(reads)`] : []),
        "  return (",
        "    <main>",
        ...body.map((line) => `      ${line}`),
        "    </main>",
        "  )",
        "}",
        "",
      ].join("\n")
    }
    return [
      ...(source
        ? [
            `<script lang="ts">`,
            `import { ${params ? "param, read" : "read"} } from "@hamur/adapter-vue"`,
            `import { ${source.name} } from "${spec(node, source)}"`,
            "",
            reads!,
            `</script>`,
            "",
          ]
        : []),
      `<script setup lang="ts">`,
      `import { ref } from "vue"`,
      ...(hasRead ? [`import { useData } from "@hamur/adapter-vue"`] : []),
      `import { useI18n } from "@hamur/i18n/vue"`,
      ...v.imports,
      "const { t } = useI18n()",
      "const count = ref(0)",
      ...(hasRead ? [`const result = useData(reads)`] : []),
      `</script>`,
      "",
      `<template>`,
      `  <main>`,
      ...body.map((line) => `    ${line}`),
      `  </main>`,
      `</template>`,
      "",
    ].join("\n")
  }

  function readFunction(node: Node): string {
    const owner = input.pages[Number(node.name.slice(3))]!
    const imports = importLines(node)
    const extra = exprOfEdges(node, "1")
    if (owner.read === "data")
      return [
        ...imports,
        "",
        `export const ${node.name} = () => ({`,
        `  v: ${extra},`,
        '  rows: Array.from({ length: 500 }, (_, i) => ({ id: i, name: `row ${i}`, text: "x".repeat(90) })),',
        "})",
        "",
      ].join("\n")
    const gets = input.handlers.filter((handler) => handler.handlerMethod === "GET")
    const call = gets[idOf(owner) % Math.max(1, gets.length)]
    if (owner.read === "call" && call)
      return [
        `import { ${call.name} } from "#server"`,
        ...imports,
        "",
        `export const ${node.name} = async () => ({ v: (await ${call.name}()).v + ${extra} })`,
        "",
      ].join("\n")
    const params = paramsOf(owner.path)
    const types = params.map(({ key, name }) => `${key}: ${name.startsWith("...") ? "string[]" : "string"}`).join("; ")
    const length = params.length ? 'Object.values(input).join("").length + ' : ""
    return [
      ...imports,
      "",
      `export const ${node.name} = (${params.length ? `input: { ${types} }` : ""}) => ({ v: ${length}${extra} })`,
      "",
    ].join("\n")
  }
}
