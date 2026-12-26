import { readName } from "./migrate/load-body.ts"

export type Library = "react" | "preact" | "solid" | "vue" | "svelte" | "html" | "angular" | "qwik"

export const EXTENSIONS: Record<Library, string> = {
  react: "tsx",
  preact: "tsx",
  solid: "tsx",
  vue: "vue",
  svelte: "svelte",
  html: "ts",
  angular: "ts",
  qwik: "tsx",
}

const text = (...lines: string[]): string => lines.join("\n") + "\n"

function words(name: string): string[] {
  return name.split(/[^A-Za-z0-9]+/).filter(Boolean)
}

const upperFirst = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1)

/** The component name of a file name segment: `[id]` is `Id`, a segment with no letters or digits is `Page`. */
export function pascalName(segment: string): string {
  const joined = words(segment).map(upperFirst).join("")
  return joined === "" || /^\d/.test(joined) ? "Page" + joined : joined
}

/** The name a file declares: `pascalName`, with `suffix` when the file already uses that one. */
function declaredName(segment: string, suffix: string, used: Array<string | undefined>): string {
  const name = pascalName(segment)
  return used.includes(name) ? name + suffix : name
}

export function titleOf(segment: string): string {
  const list = words(segment)
  return list.length === 0 ? "Page" : upperFirst(list.join(" "))
}

/** The export name of a handler file: `list-all` is `listAll`; empty when no valid identifier can be made. */
export function camelName(segment: string): string {
  const list = words(segment)
  const joined = list
    .map((word, index) => (index === 0 ? word.charAt(0).toLowerCase() + word.slice(1) : upperFirst(word)))
    .join("")
  return /^[A-Za-z]/.test(joined) ? joined : ""
}

const RESERVED = new Set([
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "enum",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "function",
  "if",
  "import",
  "in",
  "instanceof",
  "new",
  "null",
  "return",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "var",
  "void",
  "while",
  "with",
  "yield",
  "let",
  "static",
  "await",
  "async",
  "of",
  "implements",
  "interface",
  "package",
  "private",
  "protected",
  "public",
  "eval",
  "arguments",
])

export const isReserved = (name: string): boolean => RESERVED.has(name)

/** The handler a new page shows. */
export interface PageRead {
  /** Its key in `reads`. */
  key: string
  handler: string
  /** The input as `read()` takes it. */
  input?: string
}

/** What a page of any library imports or declares under a name of its own. */
const PAGE_NAMES = ["reads", "read", "param", "useData", "useHead", "injectData", "injectHead", "data", "json"]

/** The key of a handler in the `reads` of a new page: `getPost` gives `post`, and one the page cannot declare as a variable keeps its name. */
export function readKey(handler: string): string {
  const key = readName(handler)
  return isReserved(key) || PAGE_NAMES.includes(key) ? handler : key
}

export const isPageName = (name: string): boolean => PAGE_NAMES.includes(name)

export function pageSource(library: Library, name: string, read?: PageRead): string {
  const title = titleOf(name)
  const inject = library === "angular"
  const used = inject ? ["Component", "JsonPipe"] : ["JSON"]
  const component = declaredName(name, "Page", [...used, read?.handler])
  const hooks = [
    ...(inject && read ? ["injectData"] : []),
    ...(inject ? ["injectHead"] : []),
    ...(read?.input?.includes("param(") ? ["param"] : []),
    ...(read ? ["read"] : []),
    ...(!inject && read ? ["useData"] : []),
    ...(inject ? [] : ["useHead"]),
  ]
  const from = (names: string[]) => `import { ${names.join(", ")} } from "@hamur/adapter-${library}"`
  const server = read ? [`import { ${read.handler} } from "#server"`] : []
  const reads = read
    ? [
        `export const reads = { ${read.key}: read(${[read.handler, ...(read.input === undefined ? [] : [read.input])].join(", ")}) }`,
        "",
      ]
    : []
  const helpers: string[] = hooks.filter((hook) => hook === "param" || hook === "read")
  const own = hooks.filter((hook) => !helpers.includes(hook))
  const head = `useHead({ title: ${JSON.stringify(title)} })`
  const json = (value: string) => `JSON.stringify(${value}, null, 2)`
  switch (library) {
    case "vue":
      return text(
        ...(read ? ['<script lang="ts">', from(helpers), ...server, "", ...reads.slice(0, 1), "</script>", ""] : []),
        '<script setup lang="ts">',
        from(own),
        "",
        ...(read ? ["const data = useData(reads)"] : []),
        head,
        "</script>",
        "",
        "<template>",
        "  <main>",
        `    <h1>${title}</h1>`,
        ...(read ? [`    <pre>{{ data.${read.key} }}</pre>`] : []),
        "  </main>",
        "</template>",
      )
    case "svelte":
      return text(
        ...(read
          ? [
              '<script module lang="ts">',
              ...[from(helpers), ...server].map((line) => `  ${line}`),
              "",
              `  ${reads[0]}`,
              "</script>",
              "",
            ]
          : []),
        '<script lang="ts">',
        `  ${from(own)}`,
        "",
        ...(read ? ["  const data = useData(reads)"] : []),
        `  ${head}`,
        "</script>",
        "",
        "<main>",
        `  <h1>${title}</h1>`,
        ...(read ? [`  <pre>{${json(`data.value.${read.key}`)}}</pre>`] : []),
        "</main>",
      )
    case "solid":
      return text(
        from(hooks),
        ...server,
        "",
        ...reads,
        `export default function ${component}() {`,
        ...(read ? ["  const data = useData(reads)"] : []),
        `  ${head}`,
        "  return (",
        "    <main>",
        `      <h1>${title}</h1>`,
        ...(read ? [`      <pre>{${json(`data().${read.key}`)}}</pre>`] : []),
        "    </main>",
        "  )",
        "}",
      )
    case "qwik":
      return text(
        'import { component$ } from "@qwik.dev/core"',
        from(hooks),
        ...server,
        "",
        ...reads,
        "export default component$(() => {",
        ...(read ? ["  const data = useData(reads)"] : []),
        `  ${head}`,
        "  return (",
        "    <main>",
        `      <h1>${title}</h1>`,
        ...(read ? [`      <pre>{${json(`data.value.${read.key}`)}}</pre>`] : []),
        "    </main>",
        "  )",
        "})",
      )
    case "angular":
      return text(
        ...(read ? ['import { JsonPipe } from "@angular/common"'] : []),
        'import { Component } from "@angular/core"',
        from(hooks),
        ...server,
        "",
        ...reads,
        "@Component({",
        ...(read ? ["  imports: [JsonPipe],"] : []),
        "  template: `<main>",
        `    <h1>${title}</h1>`,
        ...(read ? [`    <pre>{{ data().${read.key} | json }}</pre>`] : []),
        "  </main>`,",
        "})",
        `export default class ${component} {`,
        ...(read ? ["  protected readonly data = injectData(reads)", ""] : []),
        "  constructor() {",
        `    injectHead({ title: ${JSON.stringify(title)} })`,
        "  }",
        "}",
      )
    case "html":
      return text(
        from(hooks),
        ...server,
        "",
        ...reads,
        `export default function ${component}(): string {`,
        ...(read ? [`  const { ${read.key} } = useData(reads)`] : []),
        `  ${head}`,
        ...(read ? [`  const json = ${json(read.key)}.replaceAll("&", "&amp;").replaceAll("<", "&lt;")`] : []),
        "  return `<main>",
        `  <h1>${title}</h1>`,
        ...(read ? ["  <pre>${json}</pre>"] : []),
        "</main>`",
        "}",
      )
    default:
      return text(
        from(hooks),
        ...server,
        "",
        ...reads,
        `export default function ${component}() {`,
        ...(read ? [`  const { ${read.key} } = useData(reads)`] : []),
        `  ${head}`,
        "  return (",
        "    <main>",
        `      <h1>${title}</h1>`,
        ...(read ? [`      <pre>{${json(read.key)}}</pre>`] : []),
        "    </main>",
        "  )",
        "}",
      )
  }
}

export function layoutSource(library: Library, name: string): string {
  const component = pascalName(name) + "Layout"
  switch (library) {
    case "vue":
      return text(
        '<script setup lang="ts"></script>',
        "",
        "<template>",
        "  <div>",
        "    <slot />",
        "  </div>",
        "</template>",
      )
    case "svelte":
      return text(
        '<script lang="ts">',
        '  import type { Snippet } from "svelte"',
        "",
        "  let { children }: { children?: Snippet } = $props()",
        "</script>",
        "",
        "<div>",
        "  {@render children?.()}",
        "</div>",
      )
    case "solid":
      return text(
        'import type { JSX } from "@solidjs/web"',
        "",
        `export default function ${component}(props: { children?: JSX.Element }) {`,
        "  return <div>{props.children}</div>",
        "}",
      )
    case "preact":
      return text(
        'import type { ComponentChildren } from "preact"',
        "",
        `export default function ${component}({ children }: { children?: ComponentChildren }) {`,
        "  return <div>{children}</div>",
        "}",
      )
    case "qwik":
      return text(
        'import { component$ } from "@qwik.dev/core"',
        'import { Outlet } from "@hamur/adapter-qwik"',
        "",
        "export default component$(() => (",
        "  <div>",
        "    <Outlet />",
        "  </div>",
        "))",
      )
    case "angular":
      return text(
        'import { Component } from "@angular/core"',
        'import { Outlet } from "@hamur/adapter-angular"',
        "",
        "@Component({",
        "  imports: [Outlet],",
        "  template: `<div>",
        "    <hamur-outlet />",
        "  </div>`,",
        "})",
        `export default class ${component} {}`,
      )
    case "html":
      return text(
        'import type { HtmlProps } from "@hamur/adapter-html"',
        "",
        `export default function ${component}({ children }: HtmlProps): string {`,
        "  return `<div>${children}</div>`",
        "}",
      )
    default:
      return text(
        'import type { ReactNode } from "react"',
        "",
        `export default function ${component}({ children }: { children?: ReactNode }) {`,
        "  return <div>{children}</div>",
        "}",
      )
  }
}

export function componentSource(library: Library, name: string): string {
  const component = library === "angular" ? declaredName(name, "Component", ["Component"]) : pascalName(name)
  switch (library) {
    case "vue":
      return text('<script setup lang="ts"></script>', "", "<template>", `  <div>${component}</div>`, "</template>")
    case "svelte":
      return text('<script lang="ts"></script>', "", `<div>${component}</div>`)
    case "qwik":
      return text(
        'import { component$ } from "@qwik.dev/core"',
        "",
        `export default component$(() => <div>${component}</div>)`,
      )
    case "angular":
      return text(
        'import { Component } from "@angular/core"',
        "",
        `@Component({ template: \`<div>${component}</div>\` })`,
        `export default class ${component} {}`,
      )
    case "html":
      return text(`export default function ${component}(): string {`, `  return "<div>${component}</div>"`, "}")
    default:
      return text(`export default function ${component}() {`, `  return <div>${component}</div>`, "}")
  }
}

export function errorSource(library: Library): string {
  const adapter = `@hamur/adapter-${library}`
  switch (library) {
    case "vue":
      return text(
        '<script setup lang="ts">',
        `import { clearError, useError } from "${adapter}"`,
        "",
        "const error = useError()",
        "</script>",
        "",
        "<template>",
        "  <main>",
        "    <h1>{{ error?.status }}</h1>",
        "    <p>{{ error?.message }}</p>",
        `    <button type="button" @click="clearError({ redirect: '/' })">Back home</button>`,
        "  </main>",
        "</template>",
      )
    case "svelte":
      return text(
        '<script lang="ts">',
        `  import { clearError, useError } from "${adapter}"`,
        "",
        "  const error = useError()",
        "</script>",
        "",
        "<main>",
        "  <h1>{error.value?.status}</h1>",
        "  <p>{error.value?.message}</p>",
        '  <button type="button" onclick={() => void clearError({ redirect: "/" })}>Back home</button>',
        "</main>",
      )
    case "qwik":
      return text(
        'import { component$ } from "@qwik.dev/core"',
        `import { clearError, useError } from "${adapter}"`,
        "",
        "export default component$(() => {",
        "  const error = useError()",
        "  return (",
        "    <main>",
        "      <h1>{error.value?.status}</h1>",
        "      <p>{error.value?.message}</p>",
        '      <button type="button" onClick$={() => clearError({ redirect: "/" })}>',
        "        Back home",
        "      </button>",
        "    </main>",
        "  )",
        "})",
      )
    case "angular":
      return text(
        'import { Component, input } from "@angular/core"',
        'import type { ErrorPageProps } from "hamur/app"',
        "",
        "@Component({",
        "  template: `<main>",
        "    <h1>{{ error().status }}</h1>",
        "    <p>{{ error().message }}</p>",
        '    <button type="button" (click)="clearError()?.()">Back home</button>',
        "  </main>`,",
        "})",
        "export default class ErrorPage {",
        "  readonly error = input.required<ErrorPageProps>()",
        "  readonly clearError = input<() => void>()",
        "}",
      )
    case "html":
      return text(
        `import { Link, useError } from "${adapter}"`,
        "",
        "export default function ErrorPage(): string {",
        "  const error = useError()",
        "  return `<main>",
        "  <h1>${error?.status}</h1>",
        "  <p>${error?.message}</p>",
        '  ${Link({ to: "/", children: "Back home" })}',
        "</main>`",
        "}",
      )
    default: {
      const solid = library === "solid"
      return text(
        `import { clearError, useError } from "${adapter}"`,
        "",
        "export default function ErrorPage() {",
        "  const error = useError()",
        "  return (",
        "    <main>",
        `      <h1>{error${solid ? "()" : ""}?.status}</h1>`,
        `      <p>{error${solid ? "()" : ""}?.message}</p>`,
        '      <button type="button" onClick={() => void clearError({ redirect: "/" })}>',
        "        Back home",
        "      </button>",
        "    </main>",
        "  )",
        "}",
      )
    }
  }
}

export const middlewareSource = (): string =>
  text('import { defineRouteMiddleware } from "hamur/app"', "", "export default defineRouteMiddleware(() => {})")

export const pluginSource = (): string =>
  text('import { definePlugin } from "hamur/app"', "", "export default definePlugin({", "  setup() {},", "})")

export function toolSource(name: string): string {
  return text(
    'import { defineTool } from "hamur/app"',
    "",
    "export default defineTool({",
    `  description: ${JSON.stringify("Describe what " + name + " does for an agent")},`,
    '  inputSchema: { type: "object", properties: {} },',
    "  execute: () => ({ ok: true }),",
    "})",
  )
}

export function handlerSource(exportName: string, route: string | undefined, method: string | undefined): string {
  return text(
    'import { defineHandler } from "hamur/server"',
    "",
    `export const ${exportName} = defineHandler({`,
    ...(route === undefined ? [] : [`  route: ${JSON.stringify(route)},`]),
    ...(method === undefined ? [] : [`  method: ${JSON.stringify(method)},`]),
    "  handler: () => ({ ok: true }),",
    "})",
  )
}

export const layerSource = (name: string): string =>
  text(
    'import { defineConfig } from "hamur"',
    "",
    `export default defineConfig(() => ({ name: ${JSON.stringify(name)} }))`,
  )

export const moduleSource = (name: string): string =>
  text(
    'import { defineModule } from "hamur/kit"',
    "",
    "export default defineModule({",
    `  meta: { name: ${JSON.stringify(name)} },`,
    "  setup() {},",
    "})",
  )
