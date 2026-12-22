import { shownPath } from "../config/errors.ts"
import { holdsList, sourceHoldsList, sourceWithoutEntries, withoutEntries } from "../scan/entries-export.ts"
import { entriesError, pageEntriesOf } from "../scan/page-entries.ts"
import type { HamurContext } from "./context.ts"
import { pageLists } from "./page-entries.ts"
import { scriptLoader, type ChainStep, type StepContext } from "./transform-chain.ts"

const SCRIPT = /\.[cm]?[jt]sx?$/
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
  }
  return { code: found.code, parsed: true }
}

const changed = (code: string, left: string) => (left === code ? undefined : left)

/**
 * The `entries` of a page are for the build alone, so its module has none on either side. `first` takes them out before any other
 * step sees the page; `last` again after every step, as a compiler may read the file itself, and there the list may not be left in
 * any other place. Neither takes a page it cannot read for one without `entries`.
 */
export function entriesSteps(hamur: HamurContext): { first: ChainStep; last: ChainStep } {
  const step: ChainStep = {
    name: "hamur:entries",
    files: SCRIPT,
    sees: (path, namespace, loaded) =>
      namespace === "file" && (loaded || SCRIPT.test(path)) && pageLists(hamur).has(path),
    transform: async (code, ctx) => changed(code, (await strip(code, ctx)).code),
    source: (text, { path }) => sourceWithoutEntries(text, scriptOf(scriptLoader(path) ?? "text")),
  }
  return {
    first: step,
    last: {
      ...step,
      name: "hamur:entries-left",
      async transform(code, ctx) {
        const left = await strip(code, ctx)
        const list = pageLists(hamur).get(ctx.path)
        const loader = scriptOf(ctx.loader)
        if (list && loader && left.parsed && holdsList(left.code, loader, list)) {
          if (
            !sourceHoldsList(step.source!(await writtenOf(ctx), ctx), scriptOf(scriptLoader(ctx.path) ?? "text"), list)
          )
            throw refusal(ctx, "is still in the code of the page once its export is taken out")
        }
        return changed(code, left.code)
      },
    },
  }
}
