import { appGlobal } from "./app-id.ts"
import { escapeHtml } from "./escape.ts"

export const spaLoaderId = (appId?: string): string => appGlobal("_loader", appId)

export type SpaLoaderLocation = "body" | "within"

/** The loader element of the SPA shells, or `""` for an empty template; the template is the app's own HTML. */
export function spaLoaderElement(template: string, tag: string, attrs: Record<string, string>, appId?: string): string {
  if (!template) return ""
  const written = Object.entries(attrs)
    .map(([name, value]) => ` ${name}="${escapeHtml(value)}"`)
    .join("")
  return `<${tag} id="${spaLoaderId(appId)}"${written}>${template}</${tag}>`
}
