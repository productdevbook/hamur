import { stat } from "node:fs/promises"
import { join } from "node:path"
import { shownPath } from "../config/errors.ts"
import { redirectEntries, redirectsFile } from "../config/redirects.ts"
import { staticCandidates } from "../shared/static.ts"
import type { HamurContext } from "./context.ts"
import type { PrerenderedPage } from "./prerender.ts"

/**
 * A `from` of the redirects file that is also a file of `.output/public/` (a `public/` file or a prerendered page) fails the
 * build, since the file answers first on every preset; a redirect page the prerender wrote for it is the fallback, not a clash.
 */
export async function checkRedirectFiles(hamur: HamurContext, pages: PrerenderedPage[]): Promise<void> {
  const file = redirectsFile(hamur.options)
  const entries = redirectEntries(hamur.options)
  if (file === undefined || !entries.length) return
  const shown = shownPath(hamur.options.rootDir, file)
  const redirectPages = new Set(pages.filter(({ status }) => status >= 300 && status < 400).map((page) => page.file))
  const publicDir = join(hamur.options.outputDir, "public")
  const problems: string[] = []
  for (const { from } of entries) {
    for (const candidate of staticCandidates(from)) {
      if (redirectPages.has(candidate)) continue
      if (
        !(await stat(join(publicDir, candidate)).then(
          (info) => info.isFile(),
          () => false,
        ))
      )
        continue
      problems.push(
        `${shown}: ${JSON.stringify(from)} is also the file public/${candidate}, which answers before a redirect`,
      )
      break
    }
  }
  if (problems.length) throw new Error(problems.join("\n"))
}
