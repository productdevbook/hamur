import { readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"

const PAGES = 'pages: { about: { fr: "/a-propos", ar: "/hawl" } },'

/** K54's `no_prefix` variant: the `i18n-<library>` config with one path per page (`i18n.pages` needs a prefix strategy). */
export async function useNoPrefix(root: string): Promise<void> {
  const file = join(root, "hamur.config.ts")
  const source = await readFile(file, "utf8")
  if (!source.includes(PAGES)) throw new Error(`${file} has no ${PAGES}`)
  await writeFile(file, source.replace(PAGES, 'strategy: "no_prefix",'))
}
