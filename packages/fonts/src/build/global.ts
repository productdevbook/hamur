import { addAppPlugin, addTemplate, createResolver } from "hamur/kit"
import { quote } from "../inject.ts"
import type { ResolvedFontsOptions } from "../options.ts"

/** `fonts/global.css` names each `global` family once, so the `fonts:css` transform writes its faces; an app plugin imports it, which makes it global CSS. */
export function setupGlobal(options: ResolvedFontsOptions): void {
  const names = options.families.filter((family) => family.global).map((family) => family.name)
  if (names.length === 0) return
  addTemplate({
    filename: "fonts/global.css",
    getContents: () => `${names.map((name) => `.hamur-fonts-global { font-family: ${quote(name)} }`).join("\n")}\n`,
  })
  addAppPlugin({ src: createResolver(import.meta.url).resolve("../runtime/global.ts"), mode: "all" })
}
