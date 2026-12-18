import type { IconifyJSON } from "@hamur/icon"
import type { HamurConfig } from "../../../packages/hamur/src/config/types.ts"
import { pagePath, type ConformanceCheck, type ConformanceLibrary, type ModuleLibrary } from "../module-runner.ts"

export const module = "@hamur/icon"

type Library = Exclude<ModuleLibrary, "qwik">

/** The `test` collection every fixture registers through `icon:collections`. */
export const TEST_COLLECTION: IconifyJSON = {
  prefix: "test",
  width: 24,
  height: 24,
  icons: {
    dot: { body: '<circle cx="12" cy="12" r="6" fill="currentColor"/>' },
    a: { body: '<circle cx="12" cy="12" r="4"/>' },
    b: { body: '<circle cx="12" cy="12" r="5"/>' },
    c: { body: '<circle cx="12" cy="12" r="7"/>' },
  },
}

export const options = { aliases: { logo: "test:dot" } }

export const config = {
  hooks: {
    "icon:collections": (collections) => {
      collections.test = TEST_COLLECTION
    },
  },
} as HamurConfig

/** `split` writes the name as two literals joined at run time, which the build's scan of string literals does not find, so the icon is not in the client bundle. */
type Call = { name: string; mode: "svg" | "css"; split?: boolean; customize?: boolean }

const WIDEN = `const widen = (body: string): string => body.replace("<circle", '<circle stroke-width="2"');`

const joined = (call: Call, quote: string): string =>
  `${quote}${call.name.slice(0, call.name.indexOf(":") + 1)}${quote} + ${quote}${call.name.slice(call.name.indexOf(":") + 1)}${quote}`
const jsx = (library: ConformanceLibrary, call: Call): string => {
  const customize = call.customize ? (library === "vue" ? ' :customize="widen"' : " customize={widen}") : ""
  const name = call.split
    ? library === "vue"
      ? `:name="${joined(call, "'")}"`
      : `name={${joined(call, '"')}}`
    : `name="${call.name}"`
  return `<Icon ${name} mode="${call.mode}"${customize} />`
}
const htmlCall = (call: Call): string =>
  `\${Icon({ name: ${call.split ? joined(call, '"') : `"${call.name}"`}, mode: "${call.mode}"${call.customize ? ", customize: widen" : ""} })}`

/** The names are class fields, so the client scan reads them as string literals as it reads the other libraries' pages. */
function angularPage(calls: Call[]): string {
  const fields = calls.map(
    (call, index) => `  readonly n${index} = ${call.split ? joined(call, '"') : `"${call.name}"`};`,
  )
  const widen = calls.some((call) => call.customize)
    ? `  readonly widen = (body: string): string => body.replace("<circle", '<circle stroke-width="2"');\n`
    : ""
  const icons = calls
    .map(
      (call, index) =>
        `<hamur-icon [name]="n${index}" mode="${call.mode}"${call.customize ? ' [customize]="widen"' : ""} />`,
    )
    .join("")
  return `import { Component } from "@angular/core";\nimport { Icon } from "@hamur/icon/angular";\n\n@Component({\n  imports: [Icon],\n  template: \`<main><h1>Icon module</h1>${icons}</main>\`,\n})\nexport default class Page {\n${fields.join("\n")}\n${widen}}\n`
}

function page(library: Library, calls: Call[]): string {
  if (library === "angular") return angularPage(calls)
  const widen = calls.some((call) => call.customize) ? `${WIDEN}\n` : ""
  if (library === "html")
    return `import { Icon } from "@hamur/icon/html";\n${widen}export default function Page(): string {\n  return \`<main><h1>Icon module</h1>${calls.map(htmlCall).join("")}</main>\`;\n}\n`
  const markup = `<main><h1>Icon module</h1>${calls.map((call) => jsx(library, call)).join("")}</main>`
  if (library === "vue")
    return `<script setup lang="ts">\nimport { Icon } from "@hamur/icon/vue";\n${widen}</script>\n\n<template>\n  ${markup}\n</template>\n`
  if (library === "svelte")
    return `<script lang="ts">\n  import { Icon } from "@hamur/icon/svelte";\n${widen}</script>\n\n${markup}\n`
  return `import { Icon } from "@hamur/icon/${library}";\n${widen}export default function Page() {\n  return ${markup};\n}\n`
}

/** A page with no icon and a `Link` to `to`, so the next page is reached by a client navigation. */
function linkPage(library: Library, to: string, label: string, heading = "Icon nav"): string {
  if (library === "angular")
    return `import { Component } from "@angular/core";\nimport { Link } from "@hamur/adapter-angular";\n\n@Component({\n  imports: [Link],\n  template: \`<main><h1>${heading}</h1><a hamurLink="${to}">${label}</a></main>\`,\n})\nexport default class Page {}\n`
  const adapter = `@hamur/adapter-${library}`
  if (library === "html")
    return `import { Link } from "${adapter}";\nexport default function Page(): string {\n  return \`<main><h1>${heading}</h1>\${Link({ to: "${to}", children: "${label}" })}</main>\`;\n}\n`
  const markup = `<main><h1>${heading}</h1><Link to="${to}">${label}</Link></main>`
  if (library === "vue")
    return `<script setup lang="ts">\nimport { Link } from "${adapter}";\n</script>\n\n<template>\n  ${markup}\n</template>\n`
  if (library === "svelte") return `<script lang="ts">\n  import { Link } from "${adapter}";\n</script>\n\n${markup}\n`
  return `import { Link } from "${adapter}";\nexport default function Page() {\n  return ${markup};\n}\n`
}

export const files = (library: Library): Record<string, string | Uint8Array> => ({
  [pagePath(library, "icon-nav")]: linkPage(library, "/icon-scanned", "Scanned icon"),
  [pagePath(library, "icon-scanned")]: page(library, [{ name: "test:dot", mode: "svg" }]),
  [pagePath(library, "icon-fetch-nav")]: linkPage(library, "/icon-fetch", "Fetched icons", "Icon fetch nav"),
  [pagePath(library, "icon-fetch")]: page(
    library,
    ["a", "b", "c"].map((name) => ({ name: `test:${name}`, mode: "svg", split: true })),
  ),
  [pagePath(library, "icon-svg")]: page(library, [{ name: "test:dot", mode: "svg" }]),
  [pagePath(library, "icon-css")]: page(library, [
    { name: "test:dot", mode: "css" },
    { name: "i-test-dot", mode: "css" },
  ]),
  [pagePath(library, "icon-alias")]: page(library, [{ name: "logo", mode: "svg" }]),
  [pagePath(library, "icon-customize")]: page(library, [{ name: "test:dot", mode: "svg", customize: true }]),
  [pagePath(library, "icon-badname")]: page(library, [
    { name: "MyLogo", mode: "svg" },
    { name: "MyLogo", mode: "css" },
  ]),
  [pagePath(library, "icon-missing")]: page(library, [
    { name: "test:nope", mode: "svg" },
    { name: "test:nope", mode: "css" },
  ]),
})

/** The same `<svg>` in every library; Solid adds `_hk`, Svelte an `xmlns` on each child and hydration comments, and the order of the root's attributes is the library's. */
const SVG_OPEN = String.raw`<svg\b(?=[^>]* xmlns="http://www\.w3\.org/2000/svg")(?=[^>]* viewBox="0 0 24 24")(?=[^>]* width="1em")(?=[^>]* height="1em")(?=[^>]* aria-hidden="true")(?=[^>]* focusable="false")(?=[^>]* data-hamur-icon="test:dot")[^>]*>`
const CIRCLE = String.raw`<circle\b(?=[^>]* cx="12")(?=[^>]* cy="12")(?=[^>]* r="6")(?=[^>]* fill="currentColor")[^>]*>`
const GAP = String.raw`(?:\s|<!--.*?-->)*`
const SVG = new RegExp(`${SVG_OPEN}${GAP}${CIRCLE}${GAP}(?:</circle>)?${GAP}</svg>`)

const STROKED = new RegExp(
  `${SVG_OPEN}${GAP}${CIRCLE.replace('(?=[^>]* fill="currentColor")', '(?=[^>]* fill="currentColor")(?=[^>]* stroke-width="2")')}${GAP}(?:</circle>)?${GAP}</svg>`,
)

const SPAN = /<span\b(?=[^>]* class="i-test:dot")(?=[^>]* role="img")(?=[^>]* aria-hidden="true")[^>]*>\s*<\/span>/
const TWO_SPANS = new RegExp(`${SPAN.source}[\\s\\S]*${SPAN.source}`)
const RULE =
  ':where(.i-test\\:dot) { display: inline-block; width: 1em; height: 1em; background-color: currentColor; -webkit-mask: var(--svg) no-repeat center / 100% 100%; mask: var(--svg) no-repeat center / 100% 100%; --svg: url("data:image/svg+xml,'
const TWO_RULES = /\.i-test\\:dot[\s\S]*\.i-test\\:dot/

const EMPTY_SVG =
  /<svg\b(?=[^>]* width="1em")(?=[^>]* height="1em")(?=[^>]* aria-hidden="true")(?=[^>]* data-hamur-icon="test:nope")(?![^>]* viewBox=)[^>]*>(?:\s|<!--.*?-->)*<\/svg>/
const BAD_SVG =
  /<svg\b(?=[^>]* width="1em")(?=[^>]* height="1em")(?=[^>]* aria-hidden="true")(?=[^>]* data-hamur-icon="MyLogo")(?![^>]* viewBox=)[^>]*>(?:\s|<!--.*?-->)*<\/svg>/
const BAD_SPAN =
  /<span\b(?=[^>]* style="display:\s*inline-block;\s*width:\s*1em;\s*height:\s*1em;?")(?![^>]* class=)[^>]*>\s*<\/span>/
const EMPTY_SPAN =
  /<span\b(?=[^>]* class="i-test:nope")(?=[^>]* style="display:\s*inline-block;\s*width:\s*1em;\s*height:\s*1em;?")[^>]*>\s*<\/span>/

export const checks: ConformanceCheck[] = [
  {
    name: '<Icon name="test:dot" mode="svg"> renders the <svg> with viewBox, size, aria-hidden and the body as elements',
    path: "/icon-svg",
    contains: ["Icon module", SVG],
    excludes: ["innerHTML"],
  },
  { name: "two CSS-mode Icons of one name render two spans", path: "/icon-css", contains: ["Icon module", TWO_SPANS] },
  {
    name: "two CSS-mode Icons of one name give one rule, a mask in currentColor, in :where()",
    path: "/icon-css",
    stylesheets: true,
    contains: [RULE],
    excludes: [TWO_RULES],
  },
  {
    name: "an unknown name renders an empty <svg> and an empty <span> of the icon's size",
    path: "/icon-missing",
    contains: ["Icon module", EMPTY_SVG, EMPTY_SPAN],
  },
  {
    name: '<Icon name="logo"> with icon.aliases { logo: "test:dot" } renders test:dot',
    path: "/icon-alias",
    contains: ["Icon module", SVG],
  },
  {
    name: 'a customize prop that sets stroke-width="2" shows in the server\'s <svg>',
    path: "/icon-customize",
    contains: ["Icon module", STROKED],
  },
  {
    name: '<Icon name="MyLogo"> renders an empty <svg> and an empty <span> of the icon\'s size',
    path: "/icon-badname",
    contains: ["Icon module", BAD_SVG, BAD_SPAN],
  },
]
