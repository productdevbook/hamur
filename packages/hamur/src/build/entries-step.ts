import { shownPath } from "../config/errors.ts"
import { holdsList, sourceHoldsList, sourceWithoutEntries, withoutEntries } from "../scan/entries-export.ts"
import { entriesError } from "../scan/page-entries.ts"
import type { HamurContext } from "./context.ts"
import { pageLists } from "./page-entries.ts"
import { scriptLoader, type ChainStep, type StepContext } from "./transform-chain.ts"

const SCRIPT = /\.[cm]?[jt]sx?$/
const NAMES = /\bentries\b/
const FIX = "Write it as one statement of its own: export const entries = [ … ]"

const scriptOf = (loader: Bun.Loader) =>
  loader === "js" || loader === "jsx" || loader === "ts" || loader === "tsx" ? loader : undefined

const refusal = ({ rootDir, path }: StepContext, found: string) => entriesError(shownPath(rootDir, path), found, FIX)

/** The page module without its `entries` export; an error where the export cannot be taken out whole. */
function strip(code: string, ctx: StepContext): { code: string; parsed: boolean } {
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
    transform: (code, ctx) => changed(code, strip(code, ctx).code),
    source: (text, { path }) => sourceWithoutEntries(text, scriptOf(scriptLoader(path) ?? "text")),
  }
  return {
    first: step,
    last: {
      ...step,
      name: "hamur:entries-left",
      async transform(code, ctx) {
        const left = strip(code, ctx)
        const list = pageLists(hamur).get(ctx.path)
        const loader = scriptOf(ctx.loader)
        if (list && loader && left.parsed && holdsList(left.code, loader, list)) {
          const written = ctx.source ?? (await Bun.file(ctx.path).text())
          if (!sourceHoldsList(step.source!(written, ctx), scriptOf(scriptLoader(ctx.path) ?? "text"), list))
            throw refusal(ctx, "is still in the code of the page once its export is taken out")
        }
        return changed(code, left.code)
      },
    },
  }
}
