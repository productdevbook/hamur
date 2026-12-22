import { shownPath } from "../config/errors.ts"
import { splitFrontmatter } from "../markdown/frontmatter.ts"
import {
  holdsList,
  mdxWithoutEntries,
  sourceHoldsList,
  sourceWithoutEntries,
  withoutEntries,
} from "../scan/entries-export.ts"
import { isMdxPage } from "../scan/markdown-pages.ts"
import { entriesError, entriesReadError, pageEntriesOf } from "../scan/page-entries.ts"
import type { HamurContext } from "./context.ts"
import { pageLists } from "./page-entries.ts"
import { scriptLoader, type ChainStep, type StepContext } from "./transform-chain.ts"

const SCRIPT = /\.[cm]?[jt]sx?$/
const MDX = /\.mdx$/
const LEFT = /\.(?:[cm]?[jt]sx?|mdx)$/
const NAMES = /\bentries\b/
const FIX = "Write it as one statement of its own: export const entries = [ … ]"

const scriptOf = (loader: Bun.Loader) =>
  loader === "js" || loader === "jsx" || loader === "ts" || loader === "tsx" ? loader : undefined

/** The text of the page file as written; empty for one that cannot be read. */
const writtenOf = async ({ source, path }: StepContext): Promise<string> =>
  source ??
  (await Bun.file(path)
    .text()
    .catch(() => ""))

const languageOf = (path: string) => scriptOf(scriptLoader(path) ?? "text")

/** Whether `code` is still the text of an `.mdx` file, which a transform of the app may compile in place of `hamur:mdx`. */
const uncompiled = (code: string, { path, source, loader }: StepContext) =>
  isMdxPage(path) && (code === source || !scriptOf(loader))

/** Whether the page file as written holds `list` in some other place than its `entries`: the author's own, which the browser may read. */
function writtenElsewhere(written: string, path: string, list: readonly unknown[]): boolean {
  const left = sourceOf(written, path)
  if (!isMdxPage(path)) return sourceHoldsList(left, languageOf(path), list)
  const { frontmatter } = splitFrontmatter("app", written, (text) => Bun.YAML.parse(text))
  return sourceHoldsList(`${left}\n${JSON.stringify(frontmatter)}`, undefined, list)
}

const sourceOf = (text: string, path: string): string =>
  isMdxPage(path) ? mdxWithoutEntries(text) : sourceWithoutEntries(text, languageOf(path))

const refusal = ({ rootDir, path }: StepContext, found: string) => entriesError(shownPath(rootDir, path), found, FIX)

/** The page module without its `entries` export; an error where the export cannot be taken out whole, or where the scan reads none in the file it came from. */
async function strip(code: string, ctx: StepContext): Promise<{ code: string; parsed: boolean }> {
  if (!NAMES.test(code)) return { code, parsed: true }
  const loader = scriptOf(ctx.loader)
  let found
  try {
    found = loader && withoutEntries(code, loader)
  } catch {
    // Bun's bundler has the same parser: it fails on this module with the line, unless a later step writes code it can read.
    return { code, parsed: false }
  }
  if (!found) throw refusal(ctx, "cannot be taken out of the code of the page")
  if (found.code !== code) {
    const shown = shownPath(ctx.rootDir, ctx.path)
    if (!pageEntriesOf(ctx.path, await writtenOf(ctx), shown))
      throw entriesError(
        shown,
        "is in the module of the page, and the build finds none in the text of its file",
        "Write it in the page file itself: export const entries = [ … ]",
      )
    if (found.read && isMdxPage(ctx.path)) throw entriesReadError(shown)
  }
  return { code: found.code, parsed: true }
}

const changed = (code: string, left: string) => (left === code ? undefined : left)

/**
 * The `entries` of a page are for the build alone, so its module has none on either side. `first` takes them out before any other
 * step sees the page, `mdx` out of the code MDX wrote for an `.mdx` page; `last` again after every step, as a compiler may read
 * the file itself, and there the list may not be left in any other place. None takes a page it cannot read for one without `entries`.
 */
export function entriesSteps(hamur: HamurContext): { first: ChainStep; mdx: ChainStep; last: ChainStep } {
  const seen = (path: string, namespace: string) => namespace === "file" && pageLists(hamur).has(path)
  const step: ChainStep = {
    name: "hamur:entries",
    files: SCRIPT,
    sees: (path, namespace, loaded) => (loaded || SCRIPT.test(path)) && !isMdxPage(path) && seen(path, namespace),
    transform: async (code, ctx) => changed(code, (await strip(code, ctx)).code),
    source: (text, { path }) => sourceOf(text, path),
  }
  const mdx: ChainStep = {
    ...step,
    files: MDX,
    sees: (path, namespace) => isMdxPage(path) && seen(path, namespace),
    transform: (code, ctx) => (uncompiled(code, ctx) ? undefined : step.transform(code, ctx)),
  }
  return {
    first: step,
    mdx,
    last: {
      ...step,
      name: "hamur:entries-left",
      files: LEFT,
      sees: (path, namespace, loaded) => step.sees(path, namespace, loaded) || mdx.sees(path, namespace, loaded),
      async transform(code, ctx) {
        if (uncompiled(code, ctx)) {
          const text = mdxWithoutEntries(code)
          if (!text && code) throw refusal(ctx, "cannot be taken out of the code of the page")
          return changed(code, text)
        }
        const left = await strip(code, ctx)
        const list = pageLists(hamur).get(ctx.path)
        const loader = scriptOf(ctx.loader)
        if (list && loader && left.parsed && holdsList(left.code, loader, list)) {
          if (!writtenElsewhere(await writtenOf(ctx), ctx.path, list))
            throw refusal(ctx, "is still in the code of the page once its export is taken out")
        }
        return changed(code, left.code)
      },
    },
  }
}
