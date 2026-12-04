import { addAppPlugin, addTemplate, createResolver, updateTemplates, useLogger, type HamurContext } from "hamur/kit"
import type { ResolvedIconOptions } from "../options.ts"
import { iconNodes, iconRule, iconStyle, resolveIcon } from "../render.ts"
import type { IconifyJSON } from "../types.ts"
import { findSources, scanClassSources, SCAN_EXTENSIONS } from "./scan.ts"
import { scanRoots } from "./client.ts"

/** The rule of each class the collections know; a class that names no icon is `warn`ed and has none. */
export function createClassesCss(
  classes: Map<string, { name: string; file: string }>,
  collections: Record<string, IconifyJSON>,
  options: Pick<ResolvedIconOptions, "cssLayer" | "cssWherePseudo">,
  warn: (message: string) => void,
): string {
  const rules: string[] = []
  for (const [className, { name, file }] of [...classes].sort(([a], [b]) => a.localeCompare(b))) {
    const at = name.indexOf(":")
    const prefix = name.slice(0, at)
    const collection = Object.hasOwn(collections, prefix) ? collections[prefix] : undefined
    const data = collection && resolveIcon(collection, name.slice(at + 1))
    if (!data) {
      warn(`[icon] "${name}" (${file}) is not in the ${prefix} collection`)
      continue
    }
    rules.push(iconRule(className, data, iconNodes(data.body), options.cssWherePseudo))
  }
  return rules.length === 0 ? "" : `${iconStyle(rules, options.cssLayer)}\n`
}

/** `#hamur/icon/classes.css`, one rule per class the scan finds, imported by an app plugin so it is global CSS. */
export function setupCss(
  options: ResolvedIconOptions,
  hamur: HamurContext,
  collections: Record<string, IconifyJSON>,
  warn: (message: string) => void,
): void {
  if (!options.cssClasses) return
  const { clientBundle } = options
  let css = ""

  function build(): void {
    const rules = typeof clientBundle.scan === "object" ? clientBundle.scan : { include: [], exclude: [] }
    const sources = findSources(scanRoots(hamur), hamur.options.rootDir, rules)
    css = createClassesCss(
      scanClassSources(sources, Object.keys(collections), options.cssSelectorPrefix),
      collections,
      options,
      warn,
    )
  }

  addTemplate({ filename: "icon/classes.css", getContents: () => css })
  addAppPlugin({ src: createResolver(import.meta.url).resolve("../runtime/classes.ts"), mode: "all" })
  hamur.hooks.hook("modules:done", build)
  if (!hamur.options.dev) return
  hamur.hooks.hook("dev:change", async ({ relative }) => {
    if (!SCAN_EXTENSIONS.test(relative)) return
    const before = css
    try {
      build()
    } catch (error) {
      useLogger("icon").error(error instanceof Error ? error.message : String(error))
      return
    }
    if (css !== before) await updateTemplates({ filter: ({ filename }) => filename === "icon/classes.css" })
  })
}
