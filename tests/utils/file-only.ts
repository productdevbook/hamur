import { join } from "node:path"

/** Prerendered pages under a layout with a not-found component; `/docs/:slug` lists only `b` under `dynamicParams = false`. */
export const NOT_FOUND_DOCS = {
  "app/pages/index.ts": `export default () => "home";`,
  "app/pages/docs.ts": `export default () => "<main>docs-layout-text</main>";`,
  "app/pages/docs/index.ts": `export default () => "<h1>docs-index-page-text</h1>";`,
  "app/pages/docs/a.ts": `export default () => "<h1>docs-a-page-text</h1>";`,
  "app/pages/docs/[slug].ts": `export default ({ slug }) => "<h1>docs-slug-page-text " + slug + "</h1>";`,
  "app/pages/docs/[slug].load.ts": `export const entries = () => [{ slug: "b" }];\nexport const dynamicParams = false;\nexport const load = () => ({});\n`,
  "app/pages/docs/_not-found.ts": `export default () => "<p>docs-not-found-text</p>";`,
}

export const notFoundDocsConfig = (preset: string, mode: "root" | "fuzzy") =>
  `export default { framework: "fake", preset: "${preset}", app: { notFoundMode: "${mode}" }, routeRules: { "/docs": { prerender: true }, "/docs/a": { prerender: true } } };`

/** Text only the page modules of `NOT_FOUND_DOCS` hold, the text of its layout and not-found component, and the two as a 404 renders them. */
export const NOT_FOUND_TEXTS = {
  pages: ["docs-index-page-text", "docs-a-page-text", "docs-slug-page-text"],
  kept: ["docs-layout-text", "docs-not-found-text"],
  missing: "<main>docs-layout-text</main><p>docs-not-found-text</p>",
}

/** Each prerendered URL of `NOT_FOUND_DOCS` with its file under `.output/public`. */
export const NOT_FOUND_FILES = [
  ["/docs", "docs/index.html"],
  ["/docs/a", "docs/a/index.html"],
  ["/docs/b", "docs/b/index.html"],
] as const

/** The code of every module of the server build under `root`, its `node_modules` left out. */
export async function serverCode(root: string): Promise<string> {
  const dir = join(root, ".output/server")
  const texts: string[] = []
  for await (const file of new Bun.Glob("**/*.mjs").scan({ cwd: dir }))
    if (!file.startsWith("node_modules/")) texts.push(await Bun.file(join(dir, file)).text())
  return texts.join("\n")
}
