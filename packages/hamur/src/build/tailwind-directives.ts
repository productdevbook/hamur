import { existsSync } from "node:fs"
import { join, relative } from "node:path"
import type { HamurContext } from "./context.ts"
import { metafilePath, realPath } from "./paths.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { slashPath } from "../shared/slash-path.ts"

/** The at-rules only Tailwind reads, as Bun writes them: a stylesheet a plugin compiled has none left. */
const DIRECTIVE = /(?<![^\s{};])@(tailwind|apply|theme)\s/
const COMMENT = /\/\*[\s\S]*?\*\//g

const directiveOf = (css: string): string | undefined => DIRECTIVE.exec(css.replace(COMMENT, ""))?.[1]

/** The warning for stylesheets of the client output that still hold a Tailwind directive, by the source files that have one. */
export async function tailwindWarning(
  hamur: HamurContext,
  clientDir: string,
  metafile: Bun.BuildMetafile,
): Promise<string | undefined> {
  const { rootDir } = hamur.options
  let left: { file: string; directive: string } | undefined
  for await (const file of new Bun.Glob("**/*.css").scan({ cwd: clientDir })) {
    const directive = directiveOf(await Bun.file(join(clientDir, file)).text())
    if (directive !== undefined) left ??= { file: join(clientDir, file), directive }
  }
  if (!left) return undefined
  const found = new Map<string, string>()
  for (const [input, { format }] of Object.entries(metafile.inputs)) {
    if (format !== "css") continue
    const file = metafilePath(input)
    const text = existsSync(file) ? await Bun.file(file).text() : ""
    const directive = /@import\s+(?:url\()?["']?tailwindcss\b/.test(text) ? 'import "tailwindcss"' : directiveOf(text)
    if (directive !== undefined && !slashPath(file).includes("/node_modules/")) found.set(file, directive)
  }
  const [[file, directive]] = found.size ? [...found] : [[left.file, left.directive]]
  return diagnostic("HAMUR_W1508", {
    file: slashPath(relative(realPath(rootDir), realPath(file!))),
    directive: directive!,
    more: found.size > 1 ? `, as do ${found.size - 1} more` : "",
  })
}
