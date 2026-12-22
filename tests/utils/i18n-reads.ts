import { join } from "node:path"

const change = async (root: string, file: string, from: string, to: string): Promise<void> => {
  const path = join(root, file)
  const source = await Bun.file(path).text()
  if (!source.includes(from)) throw new Error(`${path} has no ${from}`)
  await Bun.write(
    path,
    source.replace(from, () => to),
  )
}

const PAGES = 'pages: { about: { fr: "/a-propos" } },'

/** `i18n-reads` under another `strategy`; `no_prefix` has one path per page. */
export const useStrategy = (root: string, strategy: string): Promise<void> =>
  change(
    root,
    "hamur.config.ts",
    PAGES,
    strategy === "no_prefix" ? 'strategy: "no_prefix",' : `${PAGES}\n      strategy: "${strategy}",`,
  )

/** `i18n-reads` with a host per locale. */
export const useDomains = (root: string): Promise<void> =>
  change(
    root,
    "hamur.config.ts",
    'locales: ["en", { code: "fr", language: "fr-FR" }],',
    'locales: [{ code: "en", domain: "https://example.com" }, { code: "fr", language: "fr-FR", domain: "https://example.fr" }],',
  )

/** Takes `param("locale")` out of the reads of the page, and of the layout too: no URL holds the locale. */
export async function withoutLocaleParam(
  root: string,
  files: Array<"page" | "layout"> = ["page", "layout"],
): Promise<void> {
  if (files.includes("page"))
    for (const page of ["app/pages/posts/[id].ts", "app/pages/posts/[id]/@side/index.ts"])
      await change(root, page, ', locale: param("locale")', "")
  if (files.includes("layout")) await change(root, "app/layouts/default.ts", 'locale: param("locale")', "")
}

/** Config `app` settings. */
export const useApp = (root: string, app: string): Promise<void> =>
  change(root, "hamur.config.ts", 'framework: "html",', `framework: "html",\n  app: ${app},`)
