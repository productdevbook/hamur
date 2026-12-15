import { join } from "node:path"
import { jsonForScript } from "../shared/escape.ts"
import type { MarkdownSource } from "./types.ts"

const headTitleSet = (meta: unknown): boolean => {
  const head = typeof meta === "object" && meta !== null ? (meta as { head?: unknown }).head : undefined
  return typeof head === "object" && head !== null && (head as { title?: unknown }).title !== undefined
}

/**
 * The `<title>` and description a Markdown page pushes, from frontmatter `title` (else its first `h1`) and `description`;
 * no title when frontmatter `meta.head` sets one, which the pushed `h1` would otherwise override.
 */
function markdownPageHead(document: {
  title: string | undefined
  frontmatter: Record<string, unknown>
}): { title?: string; meta?: Array<{ name: string; content: string }> } | undefined {
  const description =
    typeof document.frontmatter.description === "string" ? document.frontmatter.description : undefined
  const title = headTitleSet(document.frontmatter.meta) ? undefined : document.title
  if (title === undefined && description === undefined) return undefined
  return {
    ...(title === undefined ? {} : { title }),
    ...(description === undefined ? {} : { meta: [{ name: "description", content: description }] }),
  }
}

/** The core-private `hamur` policy, imported by file so that no public entry exports it. */
const TRUSTED = decodeURIComponent(new URL("../app/trusted.ts", import.meta.url).pathname).replace(
  /^\/(?=[A-Za-z]:)/,
  "",
)

const ASSETS = join(import.meta.dir, "../markdown/assets.ts")

/** The imports of each relative image's `?meta`, and the expression that fills an AST expression with them; the size and URL through `getSizes` of `imageModule` when it is given. */
export function markdownAssetCode(
  assets: Record<string, string>,
  imageModule?: string,
): { imports: string; fill(ast: string): string } | undefined {
  const entries = Object.entries(assets)
  if (entries.length === 0) return undefined
  const imports = [
    `import { fillMarkdownAssets } from ${JSON.stringify(ASSETS)};`,
    ...(imageModule === undefined
      ? []
      : [`import { getSizes as markdownImageSizes } from ${JSON.stringify(imageModule)};`]),
    ...entries.map(([, file], index) => `import markdownAsset${index} from ${JSON.stringify(`${file}?meta`)};`),
  ].join("\n")
  const images = entries
    .map(
      ([src], index) =>
        `${JSON.stringify(src)}: ${imageModule === undefined ? "" : "markdownImageSizes("}markdownAsset${index}${imageModule === undefined ? "" : ", {})"}`,
    )
    .join(", ")
  return { imports: `${imports}\n`, fill: (ast) => `fillMarkdownAssets(${ast}, { ${images} })` }
}

/**
 * What every adapter's `markdownComponent.module` writes alike, as JavaScript safe inside a `<script>` block: `imports`,
 * lines for the top of the module, `value`, the document's AST, `props`, the `MarkdownRenderer` props over `value` (with `raw`,
 * the core's `trustedHTML`, when config `markdown.html` is on, and `components`, the files of `source.components` imported by name), and `head`, the input of the page's `useHead` (`title`, else the
 * first `h1`, and `description`), `undefined` when the page sets neither.
 */
export function markdownPageCode(source: MarkdownSource): {
  imports: string
  value: string
  props: string
  head: string | undefined
} {
  const head = markdownPageHead(source.document)
  const assets = markdownAssetCode(source.assets ?? {}, source.imageModule)
  const ast = jsonForScript(source.document.ast)
  const components = Object.entries(source.components)
  return {
    imports: `${assets?.imports ?? ""}${source.html ? `import { trustedHTML } from ${JSON.stringify(TRUSTED)};\n` : ""}${components.map(([, file], index) => `import MarkdownComponent${index} from ${JSON.stringify(file)};\n`).join("")}`,
    value: assets ? assets.fill(ast) : ast,
    props: `{ value${source.html ? ", raw: trustedHTML" : ""}${components.length ? `, components: { ${components.map(([name], index) => `${JSON.stringify(name)}: MarkdownComponent${index}`).join(", ")} }` : ""} }`,
    head: head && jsonForScript(head),
  }
}
