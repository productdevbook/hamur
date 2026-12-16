import { join } from "node:path"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../packages/hamur/src/config/use.ts"))

/** Prerendered pages under a layout with a not-found component; `/docs/:slug` lists only `b` under `dynamicParams = false`, and its load file's `headers` keeps it in the server bundle. */
export const NOT_FOUND_DOCS = {
  "app/pages/index.ts": `export default () => "home";`,
  "app/pages/docs.ts": `export default () => "<main>docs-layout-text</main>";`,
  "app/pages/docs/index.ts": `export default () => "<h1>docs-index-page-text</h1>";`,
  "app/pages/docs/a.ts": `export default () => "<h1>docs-a-page-text</h1>";`,
  "app/pages/docs/[slug].ts": `export default ({ slug }) => "<h1>docs-slug-page-text " + slug + "</h1>";`,
  "app/pages/docs/[slug].load.ts": `export const entries = () => [{ slug: "b" }];\nexport const dynamicParams = false;\nexport const load = () => ({});\nexport const headers = () => ({ "x-docs": "1" });\n`,
  "app/pages/docs/_not-found.ts": `export default () => "<p>docs-not-found-text</p>";`,
}

export const notFoundDocsConfig = (preset: string, mode: "root" | "fuzzy") =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", app: { notFoundMode: "${mode}" }, routeRules: { "/docs": { prerender: true }, "/docs/a": { prerender: true } } }));`

/** Text only the file-only page modules of `NOT_FOUND_DOCS` hold, the text of the modules that stay (the page whose unlisted param the not-found component catches among them), and the 404 as it renders. */
export const NOT_FOUND_TEXTS = {
  pages: ["docs-index-page-text", "docs-a-page-text"],
  kept: ["docs-slug-page-text", "docs-layout-text", "docs-not-found-text"],
  missing: "<main>docs-layout-text</main><p>docs-not-found-text</p>",
}

/** Each URL of a file-only page of `NOT_FOUND_DOCS` with its file under `.output/public`. */
export const NOT_FOUND_FILES = [
  ["/docs", "docs/index.html"],
  ["/docs/a", "docs/a/index.html"],
] as const

/** The code of every module of the server build under `root`, its `node_modules` left out. */
export async function serverCode(root: string): Promise<string> {
  const dir = join(root, ".output/server")
  const texts: string[] = []
  for await (const file of new Bun.Glob("**/*.mjs").scan({ cwd: dir }))
    if (!file.startsWith("node_modules/")) texts.push(await Bun.file(join(dir, file)).text())
  return texts.join("\n")
}
