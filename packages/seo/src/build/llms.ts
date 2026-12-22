import { existsSync } from "node:fs"
import { join } from "node:path"
import { addTemplate, createRouteRules, runtimeName, type HamurContext } from "hamur/kit"
import { absoluteUrl, accessRuleOf } from "hamur/server/internal"
import { htmlToMarkdown } from "../runtime/markdown.ts"
import { checkOwner, resolveLlms, type ResolvedLlms } from "../llms/options.ts"
import { markdownPath } from "../llms/paths.ts"
import { optionsOf } from "./modules.ts"
import { yieldToApp } from "./own.ts"

const PATH = "/llms.txt"
const FULL = "/llms-full.txt"

/** `seo.llms` as it resolved, `undefined` while it is off; fails when `content.llms` serves the same files. */
export function readLlms(input: unknown, hamur: HamurContext): ResolvedLlms | undefined {
  const llms = resolveLlms(input)
  if (llms) checkOwner(optionsOf(hamur.options, "content")?.llms)
  return llms
}

/** `/llms.txt`, `/llms-full.txt` and the agent Markdown of every page; the app's `public/llms.txt` or own route wins. */
export function setupLlms(llms: ResolvedLlms | undefined, hamur: HamurContext): void {
  const { baseURL, trailingSlash, rootId, caseSensitive } = hamur.options.app
  const own = yieldToApp(hamur, PATH, llms !== undefined, [FULL])
  if (!llms) {
    addTemplate({
      filename: "seo/llms",
      getContents: () =>
        'export const enabled = false;\nexport const title = null;\nexport const description = null;\nexport const exclude = [];\nexport const baseURL = "/";\nexport const trailingSlash = "ignore";\nexport const rootId = "";\nexport const caseSensitive = true;\n',
    })
    return
  }
  addTemplate({
    filename: "seo/llms",
    getContents: () =>
      `${Object.entries({
        enabled: true,
        title: llms.title ?? null,
        description: llms.description ?? null,
        exclude: llms.exclude,
        baseURL,
        trailingSlash,
        rootId,
        caseSensitive,
      })
        .map(([name, value]) => `export const ${name} = ${JSON.stringify(value)};\n`)
        .join("")}`,
  })

  const excluded = llms.exclude.length
    ? createRouteRules(Object.fromEntries(llms.exclude.map((pattern) => [pattern, {}])), caseSensitive)
    : undefined
  hamur.hooks.hook("prerender:routes", (routes) => {
    if (runtimeName(hamur.options.preset) !== "static" || !own.served()) return
    routes.add(PATH)
    routes.add(FULL)
  })
  const converted = new Map<string, string>()
  hamur.hooks.hook("prerender:page", (page) => {
    if (
      page.status !== 200 ||
      !(page.headers.get("content-type") ?? "").toLowerCase().startsWith("text/html") ||
      typeof page.body !== "string"
    )
      return
    if (excluded?.match(page.path).matches.length) return
    if (accessRuleOf(hamur.routeRules, caseSensitive)(page.path, markdownPath(page.path))) return
    const origin = hamur.options.site.url ?? process.env.HAMUR_SITE_URL ?? "http://localhost"
    const text = htmlToMarkdown(page.body, { base: absoluteUrl(origin, baseURL, page.path), rootId })
    if (text !== "") converted.set(markdownPath(page.path), text)
  })
  hamur.hooks.hook("prerender:done", async () => {
    const publicDirs = [hamur.options.publicDir, ...hamur.options.layers.map((layer) => layer.publicDir)]
    const out = join(hamur.options.outputDir, "public")
    for (const [path, text] of converted) {
      const name = path.slice(1)
      if ([out, ...publicDirs].some((dir) => existsSync(join(dir, name)))) continue
      await Bun.write(join(out, name), text)
    }
    converted.clear()
  })
}
